import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createSubscriptions,createMailer,digestJobs,digestPayload,frequencies} from '../src/subscriptions.mjs';
import {createServer} from '../server.mjs';
const profile={confirmed:true,roles:'Data Analyst',reviewedText:'I used SQL for analysis and built Python data pipelines. 2 years of analytics experience.',yearsExperience:2,educationLevel:'bachelor'};
const job={id:'one',title:'Data Analyst',company:'Example',status:'open',description:'Requirements\nSQL proficiency.\n2 years of analytics experience.\nBachelor degree required.',applicationUrl:'https://example.com/careers/one'};
const input={email:'synthetic@example.com',frequency:'daily',minScore:70,consent:true,profile};
async function fixture(options={}){const directory=await mkdtemp(join(tmpdir(),'scout-subscription-'));let now=1000000000;const calls=[];const snapshot={jobs:[job],sources:[]};const service=createSubscriptions({file:join(directory,'subscription.json'),catalog:{get:async()=>snapshot,refresh:async()=>snapshot},now:()=>now,mailer:{configured:true,send:async(...args)=>{calls.push(args);return {id:'receipt'};}},...options});return {service,calls,file:join(directory,'subscription.json'),advance:ms=>now+=ms};}
test('digest uses global relevance, inclusive threshold, status and sent-ID filters, and original job URLs',()=>{
  const s={...input,sentIds:[]};assert.equal(digestJobs([job],s).length,1);
  assert.equal(digestJobs([{...job,status:'unverified'}],s).length,0);
  assert.equal(digestJobs([job],{...s,sentIds:['one']}).length,0);
  assert.equal(digestJobs([job],{...s,minScore:100}).length,1);
  assert.equal(digestJobs([{...job,description:'About us\nWe build products.'}],s).length,0);
  const payload=digestPayload(s,digestJobs([job],s));assert.match(payload.text,/https:\/\/example.com\/careers\/one/);assert.ok(!payload.text.includes(profile.reviewedText));
});
test('schedule persists across restart, sends once when due and skips empty digests',async()=>{
  const f=await fixture();await f.service.configure(input);assert.equal((await f.service.run()).state,'not_due');
  f.advance(frequencies.daily);assert.equal((await f.service.run()).state,'accepted');assert.equal(f.calls.length,1);
  assert.equal((await f.service.run()).state,'not_due');
  f.advance(frequencies.daily);assert.equal((await f.service.run()).state,'no_new_matches');assert.equal(f.calls.length,1);
  const state=await f.service.status();assert.equal(state.subscription.sentCount,1);assert.equal(state.subscription.lastReceiptId,'receipt');assert.ok(!JSON.stringify(state).includes(profile.reviewedText));
  const restarted=createSubscriptions({file:f.file,mailer:{configured:false}});assert.equal((await restarted.status()).subscription.sentCount,1);
  await f.service.pause();assert.equal((await f.service.run(true)).state,'inactive');
  await f.service.remove();assert.equal(await readFile(f.file,'utf8'),'null');
});
test('failed delivery preserves exact idempotency key and payload across restart, never marks jobs sent',async()=>{
  const attempts=[];const mailer={configured:true,send:async(payload,key)=>{attempts.push({payload,key});if(attempts.length===1)throw new Error('private provider error');return {id:'retry-receipt'};}};
  const f=await fixture({mailer});await f.service.configure(input);await assert.rejects(f.service.run(true));
  assert.equal((await f.service.status()).subscription.sentCount,0);assert.equal((await f.service.status()).subscription.pendingDelivery,true);
  const restarted=createSubscriptions({file:f.file,mailer,now:()=>1000000000+3600000,catalog:{refresh:()=>{throw new Error('pending payload must be reused');}}});
  assert.equal((await restarted.run(true)).state,'accepted');assert.deepEqual(attempts[0],attempts[1]);assert.equal((await restarted.status()).subscription.sentCount,1);
});
test('unconfigured mail cannot claim delivery; invalid settings and missing consent are rejected',async()=>{
  const f=await fixture({mailer:{configured:false}});
  for(const change of [{consent:false},{email:'x\r\n@example.com'},{frequency:'hourly'},{minScore:101},{profile:{confirmed:false}}])await assert.rejects(f.service.configure({...input,...change}));
  await f.service.configure(input);await assert.rejects(f.service.run(true),/not configured/);assert.equal((await f.service.status()).subscription.sentCount,0);
});
test('uncertain sends older than the provider idempotency window are blocked instead of duplicated',async()=>{
  let calls=0;const f=await fixture({mailer:{configured:true,send:async()=>{calls++;throw new Error('timeout');}}});
  await f.service.configure({...input,frequency:'weekly'});await assert.rejects(f.service.run(true));
  f.advance(24*3600000);await assert.rejects(f.service.run(true),/unconfirmed delivery/);assert.equal(calls,1);
  await assert.rejects(f.service.configure(input),/unconfirmed delivery/);
});
test('mailer sends only digest fields, uses a stable idempotency header and sanitizes failures',async()=>{
  let sent;
  const mailer=createMailer({key:'test-secret',from:'sender@example.com',fetchImpl:async(url,options)=>{sent={url,options};return Response.json({id:'receipt'});}});
  assert.equal((await mailer.send({to:['synthetic@example.com'],subject:'Test',text:'Synthetic digest'},'send-key')).id,'receipt');
  assert.equal(sent.options.headers['Idempotency-Key'],'send-key');assert.equal(JSON.parse(sent.options.body).from,'sender@example.com');
  const failed=createMailer({key:'test-secret',from:'sender@example.com',fetchImpl:async()=>new Response('private account information',{status:403})});
  await assert.rejects(failed.send({},'key'),error=>error.message.includes('403')&&!error.message.includes('private account'));
});
test('subscription HTTP mutations require same-origin JSON and are visible without leaking resume',async t=>{
  const f=await fixture();const server=createServer({}, {status:()=>({configured:false})},f.service);await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
  const base=`http://127.0.0.1:${server.address().port}`;
  const post=(data,headers={})=>fetch(base+'/api/subscription',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(data)});
  assert.equal((await post(input,{Origin:'https://other.example'})).status,403);assert.equal((await post(input,{'Content-Type':'text/plain'})).status,415);
  assert.equal((await post({...input,consent:false})).status,400);assert.equal((await post(input)).status,200);
  const state=await (await fetch(base+'/api/subscription')).json();assert.equal(state.subscription.email,input.email);assert.ok(!JSON.stringify(state).includes(profile.reviewedText));
});
