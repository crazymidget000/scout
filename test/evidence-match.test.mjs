import test from 'node:test';
import assert from 'node:assert/strict';
import {validateEvidenceMatch,createEvidenceMatcher} from '../src/evidence-match.mjs';
import {createAIService} from '../src/ai.mjs';
import {createServer} from '../server.mjs';
const profile={confirmed:true,roles:'Finance & Strategy',reviewedText:'Three years of investment banking experience. Built financial models using Excel.',yearsExperience:3,educationLevel:'master'};
const job={id:'dashpass',title:'Associate, Finance & Strategy - DashPass',status:'open',description:'We will be excited if\n1-3+ years of strategic finance, corporate finance, or investment banking experience.\nProficiency in Excel is required.\nSQL or willingness to learn.'};
const evidence=[{text:'Three years of investment banking experience.'},{text:'Built financial models using Excel.'}];
const row={id:job.id,complete:true,checks:[
  {category:'experience',requirement:'At least one year of relevant finance experience',jdQuote:'1-3+ years of strategic finance, corporate finance, or investment banking experience.',importance:'required',status:'supported',profileEvidenceIndices:[0],minimumYears:1,relevantYears:3,explanation:'Three relevant years.'},
  {category:'industry',requirement:'Strategic finance, corporate finance, or investment banking',jdQuote:'strategic finance, corporate finance, or investment banking experience',importance:'required',status:'supported',profileEvidenceIndices:[0],explanation:'Investment banking is an accepted alternative.'},
  {category:'skills',requirement:'Excel proficiency',jdQuote:'Proficiency in Excel is required.',importance:'required',status:'supported',profileEvidenceIndices:[1],explanation:'Built models using Excel.'},
  {category:'skills',requirement:'SQL or willingness to learn',jdQuote:'SQL or willingness to learn.',importance:'preferred',status:'unknown',profileEvidenceIndices:[],explanation:'No SQL evidence.'}
]};
const result=(r=row,p=profile,e=evidence)=>validateEvidenceMatch(r,job,e,p);
test('AI evidence plus deterministic weighting credits three years of banking for DashPass without a keyword rule score',()=>{
  assert.equal(result().score,100);assert.equal(result().checks[0].credit,1);
  assert.equal(result().components.find(c=>c.category==='education').count,0);
  const partial=structuredClone(row);partial.checks[2].status='partial';assert.equal(result(partial).score,94);
});
test('invalid references and incomplete reviews cannot produce a score',()=>{
  for(const change of [{jdQuote:'Invented mandatory PhD'},{profileEvidenceIndices:[99]},{category:'invented'}]){const r=structuredClone(row);Object.assign(r.checks[0],change);assert.throws(()=>result(r));}
  assert.throws(()=>result({...row,complete:false}));
  const r=structuredClone(row);r.checks[0].profileEvidenceIndices=[];assert.equal(result(r).checks[0].status,'unknown');
});
test('explicit optional and generic soft criteria cannot gain weight through model misclassification',()=>{
  const r=structuredClone(row);r.checks[3].importance='required';r.checks[3].status='partial';r.checks[3].profileEvidenceIndices=[1];
  assert.equal(result(r).score,100);assert.equal(result(r).checks[3].importance,'preferred');
});
test('code enforces experience zero rule and refuses total-only or invented relevant duration',()=>{
  const r=structuredClone(row);r.checks[0].relevantYears=30;assert.equal(result(r).checks[0].status,'unknown');
  const total=[{text:'Reviewed total work experience: 3 years'},evidence[1]];assert.equal(result(row,profile,total).checks[0].status,'unknown');
  const longer={...job,description:job.description.replace('1-3+ years','8 years')};const gap=structuredClone(row);gap.checks[0].jdQuote=longer.description.split('\n')[1];gap.checks[0].minimumYears=8;
  const checked=validateEvidenceMatch(gap,longer,evidence,profile);assert.equal(checked.checks[0].credit,0);assert.equal(checked.checks[0].status,'gap');
});
test('semantic matching sends full posting and validates response before computing scores',async()=>{
  const payloads=[];const ai=createAIService({key:'mock',fetchImpl:async(url,options)=>{const payload=JSON.parse(options.body);payloads.push(payload);const extraction=payload.messages[0].content.includes('Extract ALL applicant');const checks=extraction?row.checks.map((c,index)=>({...c,jdEvidenceIndices:[index<2?1:index===2?2:3]})):row.checks.map((c,index)=>({...c,index}));return Response.json({choices:[{message:{content:JSON.stringify({jobs:[{...row,checks}]})}}]});}});
  const [matched]=await ai.matchRequirements([job],profile);assert.equal(matched.score,100);
  const first=JSON.parse(payloads[0].messages[1].content);
  assert.equal(first.jobs[0].jdEvidence.map(x=>x.text).join('\n'),job.description);
  assert.equal(first.profileEvidence,undefined,'JD extraction must never see a resume');
  assert.match(payloads[1].messages[0].content,/Do NOT return a score/);
  await ai.matchRequirements([job],profile);assert.equal(payloads.length,3,'cached JD extraction leaves only profile review on the next request');
});
test('matching cache reuses evidence and invalidates changed resume and posting',async()=>{
  let calls=0;const matcher=createEvidenceMatcher({matchRequirements:async()=>{calls++;return [result()];}});
  await Promise.all([matcher.check([job],profile),matcher.check([job],profile)]);assert.equal(calls,1);
  assert.equal(matcher.peek(job,profile).score,100);assert.equal(matcher.peek(job,{...profile,reviewedText:'Changed'}),null);
  assert.equal(matcher.peek({...job,description:job.description+' Changed'},profile),null);
});
test('HTTP evidence mode stays unscored before review, then returns the same score and checks globally',async t=>{
  const second={...job,id:'second',title:'Finance & Strategy Analyst'};const snapshot={jobs:[job,second],sources:[]};
  const ai={status:()=>({configured:true}),matchRequirements:async jobs=>jobs.map(j=>j.id===job.id?result():{...result(),jobId:j.id,score:50})};
  const server=createServer({get:async()=>snapshot},ai);await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
  const post=async(path,data)=>(await (await fetch(`http://127.0.0.1:${server.address().port}${path}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})).json());
  const search={...profile,scoreMode:'evidence'};
  const first=await post('/api/matches',search);assert.ok(first.jobs.every(j=>j.relevance.score===null));assert.equal(first.reviewJobs.length,2);
  await post('/api/ai/match',{ids:['second'],profile});await post('/api/ai/match',{ids:[job.id],profile});
  const next=await post('/api/matches',search);assert.deepEqual(next.jobs.map(j=>j.relevance.score),[100,50]);assert.equal(next.jobs[0].match.checks[0].credit,1);
  const filtered=await post('/api/matches',{...search,minRelevance:80});assert.deepEqual(filtered.jobs.map(j=>j.id),[job.id]);
});
