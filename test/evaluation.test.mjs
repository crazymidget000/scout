import test from 'node:test';
import assert from 'node:assert/strict';
import {metrics} from '../evaluation/metrics.mjs';
test('evaluation refuses to turn missing relevance judgments into zero scores',()=>{
  assert.equal(metrics(['a'],{a:null},['a']).state,'pending_human_labels');
  assert.equal(metrics(['a'],{a:3,b:null},['a','b']).precisionAt10,null);
});
test('reordering the same top ten changes nDCG but not Precision@10',()=>{
  const ids=Array.from({length:10},(_,i)=>String(i)),labels=Object.fromEntries(ids.map((id,i)=>[id,i<3?3:0]));
  const good=metrics(ids,labels,ids),bad=metrics(ids.toReversed(),labels,ids);
  assert.equal(good.precisionAt10,.3);assert.equal(bad.precisionAt10,.3);assert.equal(good.ndcgAt10,1);assert.ok(bad.ndcgAt10<1);
});
