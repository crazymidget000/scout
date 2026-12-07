import test from 'node:test';
import assert from 'node:assert/strict';
import {progressiveMatches,checkEmployerQueue} from '../public/search-flow.js';
test('local results appear before the delayed AI order and survive AI failure',async()=>{
  const stages=[],calls=[];let release;
  const waiting=new Promise(r=>release=r);
  const run=progressiveMatches(async(path,body)=>{calls.push(body.ranking);if(body.ranking==='ai'){await waiting;throw new Error('Provider timed out');}return {jobs:[{id:'local'}]};},{ranking:'ai'},async(result,stage)=>stages.push({result,stage}));
  await new Promise(r=>setImmediate(r));assert.equal(stages[0].stage,'preview');assert.equal(stages[0].result.jobs[0].id,'local');release();await run;
  assert.deepEqual(calls,['baseline','ai']);assert.equal(stages[1].result.jobs[0].id,'local');assert.match(stages[1].result.ranking.message,/timed out/);
});
test('superseded searches do not publish late AI results',async()=>{
  let current=true,calls=0;const stages=[];
  await progressiveMatches(async()=>{calls++;return {jobs:[]};},{ranking:'ai'},async(result,stage)=>{stages.push(stage);current=false;},()=>current);
  assert.equal(calls,1);assert.deepEqual(stages,['preview']);
});
test('H1B employer queue allows two checks, reports partial progress and isolates failures',async()=>{
  let active=0,maxActive=0;const seen=[];
  const result=await checkEmployerQueue([1,2,3,4],async job=>{active++;maxActive=Math.max(maxActive,active);await new Promise(r=>setImmediate(r));active--;if(job===2)throw new Error('Source unavailable');return {job};},async(job,response)=>seen.push([job,Boolean(response)]));
  assert.equal(maxActive,2);assert.deepEqual(result,{completed:3,failed:1});assert.equal(seen.length,4);
});
