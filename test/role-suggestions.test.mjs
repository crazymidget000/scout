import test from 'node:test';
import assert from 'node:assert/strict';
import {roleSuggestions,toggleSuggestedRole} from '../public/role-suggestions.js';
test('related directions cover AI and multiple non-finance disciplines without substring false positives',()=>{
  for(const [query,role] of [['AI','Machine Learning Engineer'],['人工智能','AI Engineer'],['data','Data Scientist'],['software','Backend Engineer'],['product','Product Manager'],['marketing','Content Strategist'],['UX','UX Researcher'],['HR','Recruiter'],['healthcare','Clinical Research Coordinator'],['cloud','Cloud Engineer'],['sales','Account Executive'],['logistics','Supply Chain Analyst']]){
    assert.ok(roleSuggestions(query).some(row=>row.role===role&&row.reason),query);
  }
  assert.deepEqual(roleSuggestions('retail email paid'),[]);
  const suggestions=roleSuggestions('AI, machine learning, finance');assert.equal(suggestions.length,new Set(suggestions.map(x=>x.role)).size);
  assert.equal(toggleSuggestedRole('AI','Machine Learning Engineer',false),'AI');
});
