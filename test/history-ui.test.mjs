import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {postingBlocks,sponsorshipLabel} from '../public/posting-format.js';
import {extractExperience} from '../src/job-evidence.mjs';
import {createH1bDataClient,parseHistoryTable} from '../src/h1bdata-client.mjs';
test('JD headings and paragraphs are not converted to bullet lists',()=>{
  const blocks=postingBlocks('About the Team\n\nDashPass is a subscription product.\n\nRequirements\n\n\u2022 SQL\n\u2022 Excel');
  assert.deepEqual(blocks.map(b=>b.type),['heading','paragraph','heading','list']);assert.deepEqual(blocks[3].items,['SQL','Excel']);
  assert.equal(postingBlocks('An ordinary line without punctuation')[0].type,'paragraph');
});
test('badge only claims history when matched and never overrides an explicit refusal',()=>{
  assert.equal(sponsorshipLabel({sponsorship:'unknown'}),'H-1B history not checked');
  assert.equal(sponsorshipLabel({sponsorship:'unknown',h1bHistory:{status:'related_history'}}),'Similar-role LCA filings found');
  assert.equal(sponsorshipLabel({sponsorship:'no',h1bHistory:{status:'related_history'}}),'No sponsorship stated in JD');
});
test('experience parser recognizes the finance requirement from the reported JD',()=>{
  const req=extractExperience('1-3+ years of strategic finance, corporate finance, or investment banking experience in a high-growth technology sector');
  assert.equal(req[0].min,1);assert.equal(req[0].max,3);assert.equal(req[0].label,'1 to 3+ years');
});
const table=`<table id="myTable"><thead><tr><th>EMPLOYER</th><th>JOB TITLE</th><th>BASE SALARY</th><th>LOCATION</th><th>SUBMIT DATE</th><th>START DATE</th></tr></thead><tbody><tr><td>Example Inc</td><td>Finance &amp; Strategy Associate</td><td><a href="details.php?id=I-200-12345-12345">100,000</a></td><td>NEW YORK, NY</td><td>04/01/2025</td><td>10/01/2025</td></tr></tbody></table>`;
test('public index parser preserves case identifiers and dates, rejecting blocked pages',()=>{
  const rows=parseHistoryTable(table);assert.equal(rows[0].caseId,'I-200-12345-12345');assert.equal(rows[0].title,'Finance & Strategy Associate');assert.equal(rows[0].submitDate,'04/01/2025');assert.throws(()=>parseHistoryTable('<h1>Forbidden</h1>'));
});
test('lookup caches per employer and deduplicates cases across search names',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'scout-index-test-'));let calls=0;
  const client=createH1bDataClient({directory:pathToFileURL(folder+'/'),fetcher:async()=>{calls++;return {ok:true,text:async()=>table};}});
  const data=await client.lookup('Example');assert.equal(data.records[0].count,1);assert.equal(data.records[0].status,'Not supplied by h1bdata.info');assert.equal(calls,3);
  await client.lookup('Example');assert.equal(calls,3);
});
