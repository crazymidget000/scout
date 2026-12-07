import test from 'node:test';
import assert from 'node:assert/strict';
import {createAIService,AIError,validateExtraction,validateAssessment,redactContact} from '../src/ai.mjs';
import {createServer} from '../server.mjs';
const resume='Built monthly budget models in Excel. Bachelor of Economics, completed 2025.';
const job={id:'test-ai',title:'Analyst',description:'Excel proficiency required. Two years of relevant experience required.'};
const answer={checks:[{requirement:'Excel',jdQuote:'Excel proficiency required.',profileQuote:'Built monthly budget models in Excel.',status:'supported',preferred:false,explanation:'The profile describes using Excel.'}],adjacentRoles:[]};
const response=data=>new Response(JSON.stringify({model:'test/model',choices:[{finish_reason:'stop',message:{content:JSON.stringify(data)}}]}),{status:200});
test('AI drops invented quotations and downgrades unsupported conclusions to unknown',()=>{
  assert.deepEqual(validateExtraction({skills:[{value:'Python',quote:'Expert in Python'}],experience:[],education:[]},resume).skills,[]);
  const result=validateAssessment({checks:[...answer.checks,{requirement:'Tenure',jdQuote:'Two years of relevant experience required.',profileQuote:'Ten years at Example',status:'gap',preferred:false,explanation:'Wrong'}],adjacentRoles:[{title:'Engineer',reason:'Invented',profileQuote:'Expert in Python'}]},job.description,resume);
  assert.equal(result.checks[1].status,'unknown');assert.equal(result.checks[1].profileQuote,null);assert.equal(result.score,50);assert.equal(result.adjacentRoles.length,0);
  assert.throws(()=>validateAssessment({checks:[{...answer.checks[0],jdQuote:'Invented JD requirement'}]},job.description,resume));
});

test('local budget and provider errors expose safe, distinct retry information',async()=>{
  const limited=createAIService({key:'test',maxRequests:1,fetchImpl:async()=>response({skills:[],experience:[],education:[]})});
  await limited.extract(resume);
  await assert.rejects(limited.extract(resume),e=>e.code==='local_budget'&&e.retryAfterSeconds>3500&&e.status===429);
  const provider=createAIService({key:'test',fetchImpl:async()=>new Response('private error',{status:429,headers:{'Retry-After':'30'}})});
  await assert.rejects(provider.extract(resume),e=>e.code==='provider_429'&&e.retryAfterSeconds===30&&!e.message.includes('private'));
});

test('HTTP preserves retry metadata without exposing provider payloads',async t=>{
  const server=createServer({}, {extract:async()=>{throw new AIError('Hourly budget reached',429,'local_budget',90);}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
  const result=await fetch(`http://127.0.0.1:${server.address().port}/api/ai/extract`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text:resume})});
  assert.equal(result.status,429);assert.deepEqual(await result.json(),{error:'Hourly budget reached',code:'local_budget',retryAfterSeconds:90});
});
test('AI requests are server-only, redact basic contacts and require a reviewed profile',async()=>{
  let sent;
  const service=createAIService({key:'test-secret',fetchImpl:async(url,init)=>{sent={url,init,body:JSON.parse(init.body)};return response(answer);}});
  await assert.rejects(service.assess(job,{reviewedText:resume}),/Confirm/);
  await service.assess(job,{confirmed:true,reviewedText:resume+' Email test@example.com, phone 212-555-0100. https://example.com'});
  assert.equal(sent.url,'https://openrouter.ai/api/v1/chat/completions');assert.equal(sent.init.headers.Authorization,'Bearer test-secret');
  assert.equal(sent.body.provider.zdr,true);assert.equal(sent.body.provider.data_collection,'deny');
  assert.ok(!sent.init.body.includes('test@example.com'));assert.ok(!sent.init.body.includes('212-555-0100'));
  assert.equal(service.status().configured,true);assert.ok(service.status().lastSuccess);assert.ok(!JSON.stringify(service.status()).includes('test-secret'));
  assert.match(redactContact('https://example.com'),/removed/);
});
test('AI fails safely on invalid JSON, provider errors, network failures and exhausted local limit',async()=>{
  const malformed=createAIService({key:'test',fetchImpl:async()=>new Response(JSON.stringify({choices:[{message:{content:'not json'}}]}))});
  await assert.rejects(malformed.extract(resume),/invalid format/);
  const failed=createAIService({key:'test',fetchImpl:async()=>new Response('SECRET RAW ERROR',{status:402})});
  await assert.rejects(failed.extract(resume),e=>e.message.includes('credits')&&!e.message.includes('SECRET'));
  const network=createAIService({key:'test',fetchImpl:async()=>{throw new Error('secret provider payload');}});
  await assert.rejects(network.extract(resume),/Unable to reach/);
  const limited=createAIService({key:'test',maxRequests:1,fetchImpl:async()=>response({skills:[],experience:[],education:[]})});
  await limited.extract(resume);await assert.rejects(limited.extract(resume),e=>e.status===429);
});
test('AI HTTP routes enforce origin, validation and catalog-controlled JD without exposing keys',async t=>{
  let calls=0;
  const ai=createAIService({key:'test-secret',fetchImpl:async()=>{calls++;return response(answer);}});
  const snapshot={jobs:[job],sources:[]};
  const server=createServer({get:async()=>snapshot,peek:async()=>snapshot},ai);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=(path,body,origin)=>fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(origin?{origin}:{})},body:JSON.stringify(body)});
  assert.equal((await post('/api/ai/extract',{text:resume},'https://evil.example')).status,403);
  assert.equal((await post('/api/ai/extract',{text:'short'})).status,400);
  assert.equal((await post('/api/ai/assess',{jobId:'missing',profile:{}})).status,404);
  assert.equal((await post('/api/ai/assess',{jobId:job.id,profile:{reviewedText:resume}})).status,400);assert.equal(calls,0);
  const result=await post('/api/ai/assess',{jobId:job.id,description:'Untrusted client override',profile:{confirmed:true,reviewedText:resume}});
  assert.equal(result.status,200);assert.equal((await result.json()).supported,1);assert.equal(calls,1);
  assert.ok(!(await (await fetch(base+'/api/health')).text()).includes('test-secret'));
});
