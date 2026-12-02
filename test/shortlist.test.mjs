import test from 'node:test';
import assert from 'node:assert/strict';
import {rankJobs} from '../src/matching.mjs';
import {createShortlistRanker} from '../src/shortlist.mjs';
import {createAIService} from '../src/ai.mjs';
import {createServer} from '../server.mjs';
const make=(id,title,description='Requirements: Excel proficiency.')=>({id,title,description,company:'Example',sponsorship:'unknown',location:'New York'});
const jobs=[make('finance','Financial Analyst'),make('software','Software Engineer','Works with financial analyst teams. Requirements: Excel proficiency.'),make('adjacent','Associate, Finance & Strategy'),make('variant','Senior Finance Analyst'),make('fpa','FP&A Analyst')];
const profile={roles:'financial analyst',skills:'Excel',reviewedText:'Built monthly financial forecasts and reports using Excel.',confirmed:true};
test('desired role retrieves relevant titles, supports finance variants and optional adjacent roles',()=>{
  const ranked=rankJobs(jobs,profile);
  assert.equal(ranked.length,4);assert.ok(!ranked.some(j=>j.id==='software'));
  assert.deepEqual(new Set(rankJobs(jobs,{...profile,includeAdjacent:false}).map(j=>j.id)),new Set(['finance','variant','fpa']));
  assert.equal(rankJobs(jobs,{...profile,roles:'astronaut'}).length,0);
  assert.equal(rankJobs(jobs,{...profile,roles:''}).length,5);
  assert.equal(rankJobs(jobs,{...profile,roles:'software engineer, financial analyst'}).length,5);
  assert.equal(rankJobs([jobs[1]],profile,{filterRoles:false}).length,1);
});
test('reviewed junior experience ranks relevant entry roles ahead of senior finance roles',()=>{
  const senior=make('senior','Senior Financial Analyst','Requirements: 7 years of corporate finance experience. Excel proficiency.'),junior=make('junior','Financial Analyst','Requirements: 1 year of corporate finance experience.');
  assert.equal(rankJobs([senior,junior],{...profile,yearsExperience:1})[0].id,'junior');
  const related=make('related','Associate, Finance & Strategy','Requirements: 1 year of corporate finance experience.');
  assert.equal(rankJobs([senior,related],{...profile,yearsExperience:1})[0].id,'related');
});
test('shortlist cache reuses unchanged inputs and invalidates changed profile or posting',async()=>{
  let calls=0;const ai={rerank:async candidates=>{calls++;return {rankings:candidates.toReversed().map(j=>({id:j.id,reason:'Example'})),model:'mock',createdAt:'now'};}};
  const rerank=createShortlistRanker(ai),many=Array.from({length:12},(_,i)=>make(String(i),'Financial Analyst'));
  const result=await rerank(many,profile);assert.equal(result.jobs[0].id,'9');assert.equal(result.jobs[10].id,'10');assert.equal(result.ranking.reviewedCount,10);
  assert.equal((await rerank(many,profile)).ranking.cached,true);assert.equal(calls,1);
  await rerank(many,{...profile,skills:'SQL'});assert.equal(calls,2);
  await rerank(many.map((j,i)=>i?j:{...j,description:'Updated JD'}),profile);assert.equal(calls,3);
  await rerank([],profile);assert.equal(calls,3);
});
test('AI ranking rejects invented IDs, duplicate jobs and fabricated evidence',async()=>{
  const candidates=jobs.slice(0,2);
  const rows=candidates.map(j=>({id:j.id,reason:'Profile uses Excel.',jdEvidenceIndex:0,profileEvidenceIndex:0}));
  const service=data=>createAIService({key:'mock',fetchImpl:async()=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify({rankings:data})}}]}))});
  assert.equal((await service(rows).rerank(candidates,profile)).rankings.length,2);
  for(const invalid of [[rows[0],rows[0]],[rows[0],{...rows[1],id:'invented'}],[rows[0],{...rows[1],profileEvidenceIndex:999}],[rows[0]]])await assert.rejects(service(invalid).rerank(candidates,profile),/ranking/);
});
test('HTTP AI mode preserves hard filters and falls back with a visible reason',async t=>{
  let candidates;
  const ai={status:()=>({configured:true}),rerank:async list=>{candidates=list;throw new Error('private provider details');}};
  const snapshot={jobs:[...jobs, {...make('blocked','Financial Analyst'),sponsorship:'no'}],sources:[]};
  const server=createServer({get:async()=>snapshot,peek:async()=>snapshot},ai);await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
  const base=`http://127.0.0.1:${server.address().port}`;
  const result=await (await fetch(base+'/api/matches',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...profile,ranking:'ai',hideNoSponsorship:true})})).json();
  assert.equal(result.total,4);assert.equal(result.ranking.mode,'baseline');assert.match(result.ranking.message,/unavailable/);assert.ok(!result.ranking.message.includes('private'));assert.ok(candidates.every(j=>j.id!=='software'&&j.id!=='blocked'));
  const saved=await (await fetch(base+'/api/job-status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...profile,ids:['software']})})).json();assert.equal(saved.statuses[0].job.id,'software');
});
