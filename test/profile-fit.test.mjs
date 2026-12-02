import test from 'node:test';
import assert from 'node:assert/strict';
import {assessProfile} from '../src/profile-fit.mjs';
import {historyForJob} from '../src/h1b-history.mjs';
const job={title:'Financial Analyst',description:'Requirements\nSQL and Excel proficiency required.\n3 years of financial analysis experience.\nPreferred qualifications\nPython experience is a plus.'};
test('assesses JD requirements against reviewed profile with quotations',()=>{
  const fit=assessProfile(job,{roles:'Financial Analyst',skills:'Excel',reviewedText:'Built financial reports using SQL.',yearsExperience:1});
  assert.equal(fit.checks.find(x=>x.label==='SQL').status,'supported');
  assert.match(fit.checks.find(x=>x.label==='SQL').evidence,/Built financial reports/);
  assert.equal(fit.checks.find(x=>x.label==='Python').status,'unknown');
  assert.equal(fit.checks.find(x=>x.label==='Python').preferred,true);
  assert.equal(fit.checks.find(x=>x.kind==='experience').status,'gap');
  assert.ok(fit.score<100);
});
test('role preferences and unrelated extra skills cannot inflate requirement evidence',()=>{
  const a=assessProfile(job,{roles:'Financial Analyst',skills:'Excel'});
  const b=assessProfile(job,{roles:'Other role',skills:'Excel, Figma, JavaScript'});
  assert.equal(a.score,b.score);
  assert.equal(assessProfile({title:'Financial Analyst',description:'Join our team.'},{roles:'Financial Analyst'}).score,null);
});
test('missing profile is unknown, not an asserted deficiency; total tenure does not prove domain experience',()=>{
  const empty=assessProfile(job,{});assert.equal(empty.gaps,0);assert.ok(empty.unknown>0);
  const experienced=assessProfile(job,{yearsExperience:10});assert.equal(experienced.checks.find(x=>x.kind==='experience').status,'unknown');
});
test('history remains available for explicit yes/no jobs with correct cautions',()=>{
  const data={period:'FY2025',records:[{employer:'Example',title:'Financial Analyst',count:1}]};
  for(const sponsorship of ['yes','no','unknown'])assert.equal(historyForJob({company:'Example',title:'Financial Analyst',sponsorship},data).status,'related_history');
  assert.match(historyForJob({company:'Example',title:'Financial Analyst',sponsorship:'no'},data).notice,/do not override/);
});
