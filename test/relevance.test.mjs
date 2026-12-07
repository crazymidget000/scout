import test from 'node:test';
import assert from 'node:assert/strict';
import {rankJobs} from '../src/matching.mjs';
import {createServer} from '../server.mjs';
import {qualificationBullets} from '../src/qualifications.mjs';
import {experienceCredit,datedExperience} from '../src/relevance.mjs';
const profile={roles:'Data Analyst',reviewedText:'Used SQL and Python to analyze customer data. 2 years of analytics experience.',yearsExperience:2,educationLevel:'bachelor',confirmed:true};
const make=(id,description)=>({id,title:'Data Analyst',company:'Example',status:'open',description,applicationUrl:'https://example.com/jobs/'+id});
test('tenure threshold uses the agreed boundaries and never penalizes excess experience',()=>{
  assert.equal(experienceCredit(3,2),2/3);
  assert.equal(experienceCredit(5,2),0);
  assert.equal(experienceCredit(8,5),0);
  assert.equal(experienceCredit(4,2),.5);
  assert.equal(experienceCredit(3,7),1);
  assert.equal(experienceCredit(3,null),0);
});
test('related dated roles use union of intervals, without double counting concurrent work',()=>{
  const now=new Date('2026-12-06T00:00:00Z');
  assert.equal(datedExperience(['Analytics Jan 2022 - Jan 2024','Analytics Jan 2023 - Jan 2025'],now),3);
  assert.equal(datedExperience(['Analytics 2022-01 to 2025-01'],now),3);
  assert.equal(datedExperience(['Analytics 2022 to 2025'],now),null,'year-only dates do not invent months');
});
test('total tenure cannot satisfy specialized tenure and titles never add or subtract points',()=>{
  const job=make('specialized','Requirements\n5 years of banking experience.');
  const unrelated=rankJobs([job],{...profile,yearsExperience:10,reviewedText:'10 years of retail experience.'})[0];
  assert.equal(unrelated.relevance.score,0);
  const related={...profile,reviewedText:'2 years of banking experience.',yearsExperience:2};
  const junior=rankJobs([job],related)[0],senior=rankJobs([{...job,title:'Senior Data Analyst'}],related)[0];
  assert.equal(junior.relevance.components.find(c=>c.key==='experience').fraction,0);
  assert.equal(junior.relevance.score,senior.relevance.score);
});
test('degree fields and industry alternatives use stated evidence, not desired roles',()=>{
  const education=make('degree','Requirements\nBachelor degree in finance required.');
  assert.equal(rankJobs([education],{...profile,educationDetails:'Completed Bachelor degree in finance.'})[0].relevance.score,100);
  assert.equal(rankJobs([education],{...profile,educationDetails:'Completed Bachelor degree in history.'})[0].relevance.score,50);
  const industry=make('industry','Requirements\nExperience in banking or consulting.');
  assert.equal(rankJobs([industry],{...profile,reviewedText:'Worked in consulting on client engagements.'})[0].relevance.score,100);
  assert.equal(rankJobs([industry],{...profile,reviewedText:'Seeking a career in banking and consulting.'})[0].relevance.score,0);
});
test('conversational and misspelled minimum headings retain evidence but stop before perks and preferred sections',()=>{
  for(const heading of ["We'll be excited if",'We’ll be excited if:',"We're excited about you because",'Minimun qualifications:','Minimum:',"We'd love to hear from you if:",'Your expertise']){
    assert.deepEqual(qualificationBullets(heading+'\nSQL proficiency.\n2 years of analytics experience.\nNice to have\nPython.\nBenefits\nPaid leave.'),['SQL proficiency.','2 years of analytics experience.'],heading);
  }
  assert.deepEqual(qualificationBullets("We'll be excited if you have SQL proficiency.\nPerks\nFree lunch."),["We'll be excited if you have SQL proficiency."]);
  assert.deepEqual(qualificationBullets('Minimum: SQL proficiency.\nPerks\nFree lunch.'),['SQL proficiency.']);
  assert.deepEqual(qualificationBullets('Benefits\nFree lunches and a great office.'),[]);
});
test('relevance exposes fixed weights, preserves unknowns and recognizes conversational technical requirements',()=>{
  const [job]=rankJobs([make('full',"We'll be excited if\nSQL proficiency.\nPython proficiency.\n2 years of analytics experience.\nBachelor degree required.")],profile);
  assert.equal(job.relevance.score,100);
  assert.deepEqual(job.relevance.components.map(x=>x.weight),[40,30,20,10]);
  assert.equal(rankJobs([make('unknown','About us\nWe build products.')],profile)[0].relevance.score,null);
  assert.equal(rankJobs([make('no-sql','Requirements\nSQL proficiency.')],{...profile,reviewedText:'I have no SQL experience.'})[0].relevance.components.find(c=>c.key==='skills').points,0);
  const optional=rankJobs([make('optional','Requirements\nSQL proficiency.\nNice to have\nPython proficiency.\n5 years of analytics experience.\nBachelor degree.')],profile)[0];
  assert.equal(optional.relevance.score,100,'preferred skills, tenure and degrees do not award required-component points');
});
test('global relevance order holds across pages and optional AI cannot move a lower score above a higher score',async t=>{
  const jobs=Array.from({length:60},(_,i)=>make('j'+i,i%3===0?'Requirements\nSQL proficiency.\n2 years of analytics experience.\nBachelor degree required.':i%3===1?'Requirements\nJava proficiency.':'About us\nWe build products.'));
  const snapshot={jobs,sources:[]};
  const ai={status:()=>({configured:true}),rerank:async list=>({rankings:list.toReversed().map(j=>({id:j.id})),model:'mock'})};
  const server=createServer({get:async()=>snapshot},ai);await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
  const request=async(page,ranking,minRelevance=0)=>(await (await fetch(`http://127.0.0.1:${server.address().port}/api/matches`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...profile,page,ranking,minRelevance})})).json());
  for(const mode of ['baseline','ai']){const pages=await Promise.all([1,2,3].map(p=>request(p,mode)));const all=pages.flatMap(p=>p.jobs);assert.equal(new Set(all.map(j=>j.id)).size,60);for(let i=1;i<all.length;i++)assert.ok((all[i-1].relevance.score??-1)>=(all[i].relevance.score??-1));}
  const filtered=await request(1,'baseline',90);assert.equal(filtered.total,20);assert.ok(filtered.jobs.every(j=>j.relevance.score>=90));
});
