import test from 'node:test';
import assert from 'node:assert/strict';
import { rankJobs } from '../src/matching.mjs';
import { jobs } from '../src/jobs.mjs';
import { createServer } from '../server.mjs';

test('sponsorship is visible by default; filter excludes only explicit no', () => {
  assert.equal(rankJobs(jobs, {}).length, 4);
  const filtered = rankJobs(jobs, {hideNoSponsorship:true});
  assert.equal(filtered.length, 3);
  assert.equal(filtered.filter(j => j.sponsorship === 'unknown').length, 2);
});
test('must-have location retains unknown and excludes confirmed mismatch', () => {
  assert.deepEqual(rankJobs(jobs, {location:'New York',locationStrict:true}).map(j => j.id), ['demo-1','demo-4']);
});
test('desired direction alone is not evidence of requirements fit', () => {
  const ranked = rankJobs(jobs,{roles:'product manager',skills:'Excel, financial modeling'});
  const product=ranked.find(j=>j.id==='demo-2');
  assert.deepEqual(product.roleHits,['product manager']);
  assert.notEqual(product.score,100);
  assert.equal(rankJobs(jobs, {})[0].score,null);
});
test('HTTP server serves demo, rejects invalid data and never serves secret paths', async t => {
  const snapshot={jobs,sources:[],total:jobs.length,refreshedAt:new Date().toISOString()};
  const server=createServer({get:async()=>snapshot,peek:async()=>snapshot});
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  t.after(() => new Promise(resolve => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;
  assert.equal((await fetch(base)).status,200);
  assert.equal((await fetch(`${base}/.env`)).status,404);
  assert.equal((await fetch(`${base}/src/jobs.mjs`)).status,404);
  assert.equal((await fetch(`${base}/api/matches`,{method:'POST',headers:{'Content-Type':'application/json'},body:'bad'})).status,400);
  assert.equal((await fetch(`${base}/api/matches`,{method:'POST',headers:{origin:'https://untrusted.example'},body:'{}'})).status,403);
  const response = await fetch(`${base}/api/matches`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  const results=(await response.json()).jobs;
  assert.equal(results.length,4);
  assert.ok(results.every(job=>job.h1bHistory && job.assessment));
  assert.ok(results.some(job=>job.sponsorship==='no' && job.h1bHistory));
  assert.ok(results.some(job=>job.sponsorship==='yes' && job.h1bHistory));
  assert.equal((await fetch(`${base}/api/matches`,{method:'POST',body:'{}'})).status,415);
  assert.equal((await fetch(`${base}/vendor/pdf.mjs`)).status,200);
  assert.equal((await fetch(`${base}/api/matches`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({roles:42})})).status,400);
});
