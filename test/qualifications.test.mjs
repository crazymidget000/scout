import test from 'node:test';
import assert from 'node:assert/strict';
import {qualificationBullets,qualificationScore,createQualificationChecker} from '../src/qualifications.mjs';
import {createAIService} from '../src/ai.mjs';
import {createServer} from '../server.mjs';
const job={id:'qualification-test',title:'Financial Analyst',description:'About us\nWe build products.\nBasic Qualifications:\n• Bachelor degree in finance or equivalent experience.\n• Three years in the banking industry.\n• Excellent communication.\nPreferred Qualifications\n• Python preferred.\nBenefits\nPaid leave.'};
const profile={confirmed:true,reviewedText:'Bachelor of Finance completed 2024. Two years of work experience at a bank.'};
const checks=[{bulletIndex:0,status:'supported',profileEvidenceIndices:[0],explanation:'Completed finance degree.'},{bulletIndex:1,status:'gap',profileEvidenceIndices:[1],explanation:'Two stated years is below three required.'},{bulletIndex:2,status:'not_hard',profileEvidenceIndices:[],explanation:'General soft skill.'}];
const mock=data=>createAIService({key:'mock',fetchImpl:async()=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(data)}}]}))});
test('qualification sections retain bullets and exclude preferred qualifications and benefits',()=>{
  assert.equal(qualificationBullets(job.description).length,3);
  assert.equal(qualificationBullets('Responsibilities\nAnalyze budgets.').length,0);
  assert.deepEqual(qualificationBullets('Requirements: Bachelor degree required.'),['Bachelor degree required.']);
  for(const heading of ['Minimum requirements','Required Skills and Experience:','What You’ll Need:','Who You Are:','Minimum requirements for the role:','You Should Have:'])assert.deepEqual(qualificationBullets(heading+'\n• Three years in banking.\nBonus Points:\n• Python.'),['Three years in banking.']);
});
test('unfamiliar headings fall back to explicit requirements without including preferred sections',()=>{
  const text='Your background matters\nBachelor degree in finance required.\nThree projects to deliver this year.\n2 years of industry experience.\nPreferred qualifications\nMaster degree in economics.';
  assert.deepEqual(qualificationBullets(text),['Bachelor degree in finance required.','2 years of industry experience.']);
});
test('hard-criterion score excludes soft skills and exposes unknown rather than invented eligibility',()=>{
  assert.deepEqual(qualificationScore([{status:'supported'},{status:'partial'},{status:'unknown'},{status:'not_hard'}]),{score:50,total:3,supported:1,unknown:1,gaps:0});
  assert.equal(qualificationScore([{status:'not_hard'}]).score,null);
});
test('AI checks every bullet using actual profile sentences and does not award unsupported credit',async()=>{
  const result=(await mock({jobs:[{id:job.id,checks}]}).qualifications([job],profile))[0];
  assert.equal(result.score,50);assert.equal(result.total,2);assert.equal(result.checks[1].quotes[0],'Two years of work experience at a bank.');
  const absent=checks.map(x=>({...x,profileEvidenceIndices:[]}));
  const unknown=(await mock({jobs:[{id:job.id,checks:absent}]}).qualifications([job],profile))[0];assert.equal(unknown.unknown,2);assert.equal(unknown.gaps,0);assert.equal(unknown.score,0);
});
test('missing bullets, invalid indices and duplicate bullets cannot produce a score',async()=>{
  for(const rows of [checks.slice(0,2),[checks[0],checks[0],checks[2]],[{...checks[0],profileEvidenceIndices:[999]},...checks.slice(1)]]){const [result]=await mock({jobs:[{id:job.id,checks:rows}]}).qualifications([job],profile);assert.equal(result.score,null);assert.equal(result.state,'paused');}
  await assert.rejects(mock({}).qualifications([job],{...profile,confirmed:false}),/Confirm/);
});
test('partial batch retains valid jobs and retries only missing jobs once',async()=>{
  const other={...job,id:'other'};const sent=[];
  const service=createAIService({key:'mock',fetchImpl:async(url,options)=>{
    sent.push(JSON.parse(JSON.parse(options.body).messages[1].content).jobs.map(j=>j.id));
    return new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({jobs:[{id:sent.length===1?job.id:other.id,checks}]})}}]}));
  }});
  const result=await service.qualifications([job,other],profile);
  assert.deepEqual(sent,[[job.id,other.id],[other.id]]);assert.deepEqual(result.map(x=>x.score),[50,50]);
});
test('failed retry preserves valid results and does not cache an incomplete job',async()=>{
  let calls=0;const other={...job,id:'other'};
  const service=createAIService({key:'mock',fetchImpl:async()=>{calls++;return calls%2?new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({jobs:[{id:job.id,checks}]})}}]})):new Response('{}',{status:429});}});
  const checker=createQualificationChecker(service);
  const result=await checker([job,other],profile);assert.equal(result[0].score,50);assert.equal(result[1].score,null);assert.equal(result[1].state,'paused');assert.equal(calls,2);
  await checker([job],profile);assert.equal(calls,2);
  await checker([other],profile);assert.equal(calls,4);
});
test('no recognized qualification section makes no paid request and never yields 100 percent',async()=>{
  const ai=createAIService({key:'mock',fetchImpl:()=>{throw new Error('must not call');}});
  const result=(await ai.qualifications([{...job,description:'About us\nWe build products.'}],profile))[0];assert.equal(result.score,null);assert.equal(result.state,'no_section');
});
test('qualification cache invalidates on changed evidence and reuses identical jobs',async()=>{
  let calls=0;const checker=createQualificationChecker({qualifications:async jobs=>{calls++;return jobs.map(j=>({jobId:j.id,score:50}));}});
  await checker([job],profile);await checker([job],profile);assert.equal(calls,1);
  await checker([job],{...profile,reviewedText:'Changed reviewed experience.'});assert.equal(calls,2);
  await checker([{...job,description:job.description+' More criteria.'}],profile);assert.equal(calls,3);
});

test('overlapping simultaneous qualification requests share in-flight job checks',async()=>{
  let calls=0,release;const waiting=new Promise(r=>release=r);
  const checker=createQualificationChecker({qualifications:async jobs=>{calls++;await waiting;return jobs.map(j=>({jobId:j.id,score:50,state:'complete'}));}});
  const first=checker([job],profile),second=checker([job],profile);release();
  const results=await Promise.all([first,second]);assert.equal(calls,1);assert.equal(results[1][0].score,50);
});

test('failed shared qualification requests can be explicitly retried',async()=>{
  let calls=0;const checker=createQualificationChecker({qualifications:async jobs=>{calls++;if(calls===1)throw new Error('temporary failure');return jobs.map(j=>({jobId:j.id,score:50,state:'complete'}));}});
  const results=await Promise.allSettled([checker([job],profile),checker([job],profile)]);
  assert.ok(results.every(x=>x.status==='rejected'));assert.equal(calls,1);
  assert.equal((await checker([job],profile))[0].score,50);assert.equal(calls,2);
});
test('automatic qualification endpoint uses catalog jobs and enforces batch and review boundaries',async t=>{
  let calls=0;const ai=mock({jobs:[{id:job.id,checks}]});const real=ai.qualifications;ai.qualifications=async(...args)=>{calls++;return real(...args);};
  const server=createServer({get:async()=>({jobs:[job],sources:[]})},ai);await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
  const post=body=>fetch(`http://127.0.0.1:${server.address().port}/api/ai/qualifications`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  assert.equal((await post({ids:[job.id],profile:{confirmed:false}})).status,400);
  assert.equal((await post({ids:Array(6).fill(job.id),profile})).status,400);
  assert.equal((await post({ids:['invented'],profile})).status,404);assert.equal(calls,0);
  assert.equal((await (await post({ids:[job.id],profile})).json()).results[0].score,50);
  await post({ids:[job.id],profile});assert.equal(calls,1);
});
