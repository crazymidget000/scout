import test from 'node:test';
import assert from 'node:assert/strict';
import {matchFailure,failedCheck,scoreLabel} from '../public/match-errors.js';
test('invalid AI batches do not prevent unrelated batches being checked',()=>{
  for(const error of ['AI returned incomplete qualification checks. No score is shown.','AI skipped qualification bullets. No score is shown.','AI qualification evidence could not be verified. No score is shown.','AI could not finish the response. Your profile is unchanged.'])assert.equal(matchFailure(error).pause,false);
});

test('paused jobs retain the actual cause and cooldown without implying a score',()=>{
  const result=failedCheck({message:'Scout reached its local hourly AI request budget.',code:'local_budget',retryAfterSeconds:120},'paused',1000);
  assert.equal(result.retryAt,121000);assert.match(result.message,/hourly/);
  assert.equal(matchFailure(result).title,'Hourly AI budget reached');
  assert.equal(scoreLabel(result),'Paused');assert.equal(scoreLabel({score:0}),'0%');
  assert.equal(scoreLabel({state:'no_section',score:null}),'Unscored');
  assert.equal(matchFailure('A posting is no longer in the current catalog.').pause,false);
});
test('provider-wide failures pause unchecked jobs and display a specific reason',()=>{
  assert.equal(matchFailure('OpenRouter has insufficient credits or a key spending limit.').title,'OpenRouter credits or spending limit reached');
  assert.equal(matchFailure('AI request limit reached.').pause,true);
  assert.equal(matchFailure('Unable to reach OpenRouter or the request timed out.').title,'AI connection failed or timed out');
});
