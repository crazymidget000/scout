import test from 'node:test';
import assert from 'node:assert/strict';
import {createExternalRecord,catalogJobIds} from '../public/tracker.js';
import {roleSuggestions,toggleSuggestedRole} from '../public/role-suggestions.js';
import {rankJobs} from '../src/matching.mjs';
import {createServer} from '../server.mjs';

const input={title:'Financial Analyst',company:'Example',url:'https://example.org/job?id=2',status:'Applied',notes:'Follow up next week'};
test('external jobs persist through serialization and never join catalog status requests',()=>{
  const row=createExternalRecord(input),saved=new Map([[row.job.id,row],['catalog',{job:{id:'catalog',sourceType:'lever'}}]]);
  const restored=new Map(JSON.parse(JSON.stringify([...saved])));
  assert.equal(restored.get(row.job.id).status,'Applied');assert.equal(restored.get(row.job.id).notes,input.notes);
  assert.equal(restored.get(row.job.id).job.status,'unverified');assert.deepEqual(catalogJobIds(restored),['catalog']);
  assert.throws(()=>createExternalRecord({...input,url:input.url+'#apply'},restored),/already/);
  assert.notEqual(createExternalRecord({...input,url:'https://example.org/job?id=3'},restored).job.id,row.job.id);
});
test('external job validation blocks executable links, credentials, missing fields and invalid statuses',()=>{
  for(const url of ['javascript:alert(1)','data:text/html,hi','http://example.org','https://user:pass@example.org','bad'])assert.throws(()=>createExternalRecord({...input,url}));
  for(const override of [{title:' '},{company:''},{status:'Invented'},{notes:'x'.repeat(3001)}])assert.throws(()=>createExternalRecord({...input,...override}));
});
test('individual role approval changes retrieval and removal restores the original scope',()=>{
  const roles='financial analyst',jobs=[{id:'direct',title:'Financial Analyst',description:''},{id:'adjacent',title:'Treasury Analyst',description:''}];
  assert.ok(roleSuggestions(roles).some(x=>x.role==='Treasury Analyst'&&x.reason));
  assert.ok(roleSuggestions('software engineer').some(x=>x.role==='Backend Engineer'));
  assert.deepEqual(rankJobs(jobs,{roles,includeAdjacent:true}).map(x=>x.id),['direct']);
  const accepted=toggleSuggestedRole(roles,'Treasury Analyst',true);
  assert.equal(rankJobs(jobs,{roles:accepted}).length,2);
  assert.equal(toggleSuggestedRole(accepted,'Treasury Analyst',false),roles);
  assert.equal(toggleSuggestedRole(accepted,'Treasury Analyst',true),accepted);
});
test('browser modules are served and explicit role choices survive the matching HTTP route',async t=>{
  const job={id:'lever:example:1',sourceId:'lever:example',sourceType:'lever',title:'Treasury Analyst',description:'Requirements: Excel.',company:'Example',location:'',status:'open',sponsorship:'unknown'};
  const snapshot={jobs:[job],sources:[],total:1};
  const server=createServer({get:async()=>snapshot,peek:async()=>snapshot},{status:()=>({configured:false})});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
  const base=`http://127.0.0.1:${server.address().port}`;
  for(const path of ['/tracker.js','/role-suggestions.js'])assert.equal((await fetch(base+path)).status,200);
  for(const [roles,total] of [['financial analyst',0],['financial analyst, Treasury Analyst',1]]){
    const response=await fetch(base+'/api/matches',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({roles,includeAdjacent:true})});
    assert.equal(response.status,200);assert.equal((await response.json()).total,total);
  }
});
