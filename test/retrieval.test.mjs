import test from 'node:test';
import assert from 'node:assert/strict';
import {retrieveJobs} from '../src/retrieval.mjs';
import {createServer} from '../server.mjs';
const profile={roles:'Finance & Strategy',yearsExperience:3,reviewedText:'Investment banking analyst. Built financial models and financial analysis.',confirmed:true};
const job=(id,title,description='Build financial models and own financial planning and financial analysis.')=>({id,title,description,status:'open',company:'Example',location:'New York',sponsorship:'unknown'});
test('retrieval accepts same-function titles and responsibility evidence, excluding incidental sales keywords',()=>{
  const rows=retrieveJobs([job('fp','FP&A Analyst'),job('sf','Strategic Finance Associate'),job('body','Business Associate'),job('sales','Account Executive, Financial Products'),job('noise','Office Administrator','Our company provides financial planning and financial analysis tools.')],profile);
  assert.deepEqual(new Set(rows.map(j=>j.id)),new Set(['fp','sf','body']));
  assert.equal(rows.at(-1).id,'body');
});
test('career level precedes background overlap, and missing rule evidence does not exclude jobs',()=>{
  const rows=retrieveJobs([job('senior','Director, Finance & Strategy'),job('junior','FP&A Analyst','Own forecasts and budgets.')],profile);
  assert.equal(rows[0].id,'junior');
  assert.equal(rows[0].retrieval.functionFit,3);
});
test('unknown role uses exact-title fallback and filters still apply',()=>{
  assert.equal(retrieveJobs([job('a','Landscape Architect'),job('b','Financial Analyst')],{...profile,roles:'Landscape Architect'}).length,1);
  assert.equal(retrieveJobs([{...job('a','FP&A Analyst'),sponsorship:'no'}],{...profile,hideNoSponsorship:true}).length,0);
  assert.equal(retrieveJobs([job('a','AI Account Executive'),job('b','Machine Learning Engineer')],{...profile,roles:'AI'}).map(j=>j.id).join(), 'b');
});
test('HTTP selects the next 25 unreviewed relevant jobs and keeps remaining candidates',async t=>{
  const jobs=Array.from({length:30},(_,i)=>job('job'+String(i).padStart(2,'0'),'FP&A Analyst '+String(i).padStart(2,'0')));
  jobs.push(job('sales','Account Executive, Finance'));
  const ai={status:()=>({configured:true}),matchRequirements:async rows=>rows.map(j=>({jobId:j.id,method:'ai-evidence-v1',state:'complete',score:80,checks:[]}))};
  const server=createServer({get:async()=>({jobs,sources:[]})},ai);await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
  const post=async(path,data)=>{const res=await fetch(`http://127.0.0.1:${server.address().port}${path}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});assert.equal(res.status,200);return res.json();};
  const search={...profile,scoreMode:'evidence'};
  const first=await post('/api/matches',search);assert.equal(first.total,30);assert.equal(first.reviewJobs.length,25);
  assert.deepEqual(first.jobs.map(j=>j.id),first.reviewJobs.map(j=>j.id));
  for(let i=0;i<25;i+=5)await post('/api/ai/match',{ids:first.reviewJobs.slice(i,i+5).map(j=>j.id),profile});
  const next=await post('/api/matches',search);assert.equal(next.reviewJobs.length,5);assert.ok(next.reviewJobs.every(j=>!first.reviewJobs.some(old=>old.id===j.id)));assert.equal(next.ranking.reviewedCount,25);
});
