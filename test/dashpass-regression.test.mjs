import test from 'node:test';
import assert from 'node:assert/strict';
import {rankJobs} from '../src/matching.mjs';
import {extractExperience} from '../src/job-evidence.mjs';
import {qualificationBullets} from '../src/qualifications.mjs';
// Public requirement excerpt from cached greenhouse:doordashusa:8278668.
const job={id:'dashpass-regression',title:'Associate, Finance & Strategy - DashPass',description:`Requirements
1-3+ years of strategic finance, corporate finance, or investment banking experience in a high-growth technology sector or well-established company
Experience managing cross-functional relationships is a plusProficiency in Excel, including financial modeling and analysis, is required
Proficiency in SQL (or strong willingness to learn)Proven ability to build financial models that improve strategic decision-making
Strong communication skills and a collaborative mindset`};
test('DashPass retains required Excel and modeling separately from adjacent preferred requirements',()=>{
  const bullets=qualificationBullets(job.description);
  assert.ok(bullets.includes('Proficiency in Excel, including financial modeling and analysis, is required'));
  assert.ok(bullets.includes('Proven ability to build financial models that improve strategic decision-making'));
  assert.ok(!bullets.some(x=>x.includes('plusProficiency')||x.includes('learn)Proven')));
});
test('written tenure preserves source wording and compares the stated minimum',()=>{
  const text='Two years of corporate finance experience building forecasts.';
  assert.equal(extractExperience(text)[0].min,2);assert.equal(extractExperience(text)[0].text,text);
  assert.equal(extractExperience('One to three years of finance experience.')[0].max,3);
  assert.equal(extractExperience(job.description)[0].min,1);
});
test('DashPass credits explicit strategic finance evidence without requiring SQL or a new degree',()=>{
  const profile={roles:'Finance & Strategy',reviewedText:'Two years of strategic finance experience. Built financial models in Excel for planning.',yearsExperience:2,educationLevel:'unknown'};
  const result=rankJobs([job],profile)[0].relevance;
  assert.equal(result.components.find(c=>c.key==='industry').fraction,1);
  assert.equal(result.components.find(c=>c.key==='experience').fraction,1);
  assert.equal(result.components.find(c=>c.key==='education').applicable,false);
  assert.ok(result.checks.filter(c=>c.category==='skills').every(c=>!c.requirement.includes('willingness')));
  assert.ok(result.score>80);
  const unrelated=rankJobs([job],{...profile,reviewedText:'Two years of retail experience managing stock.',yearsExperience:2})[0].relevance;
  assert.equal(unrelated.components.find(c=>c.key==='experience').fraction,0,'total tenure must not become finance tenure');
});
