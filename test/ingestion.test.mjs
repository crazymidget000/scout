import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {normalizeJobs,plainText,sponsorshipEvidence,deduplicateJobs,createCatalog} from '../src/ingestion.mjs';
import {validateSource,defaultSources} from '../src/sources.mjs';
import {suggestSkills,extractResume} from '../public/resume.js';
const source={id:'greenhouse:example',type:'greenhouse',slug:'example',company:'Example'};
const raw={id:1,title:'Analyst',content:'&lt;p&gt;Use SQL. We do not offer visa sponsorship.&lt;/p&gt;',absolute_url:'https://example.org/jobs?gh_jid=1',location:{name:'New York'},updated_at:'2026-11-01'};
test('normalization removes HTML, preserves employer links and unknown posting dates',()=>{
  const [job]=normalizeJobs(source,{jobs:[raw]},'2026-11-30');
  assert.equal(job.description,'Use SQL. We do not offer visa sponsorship.');
  assert.equal(job.sponsorship,'no');assert.match(job.sponsorshipEvidence,/not offer/);
  assert.equal(job.applicationUrl,raw.absolute_url);assert.equal(job.postedAt,null);
  assert.equal(normalizeJobs(source,{jobs:[{...raw,absolute_url:'javascript:alert(1)'}]},'now').length,0);
  assert.equal(plainText('<script>bad()</script><p>Hi</p>'),'Hi');
});
test('Ashby adapter preserves source links and excludes unlisted postings',()=>{
  const board={id:'ashby:example',type:'ashby',slug:'example',company:'Example'};
  const item={title:'Financial Analyst',jobUrl:'https://jobs.ashbyhq.com/example/public-id',applyUrl:'https://jobs.ashbyhq.com/example/public-id/application',isListed:true,descriptionHtml:'<h3>Requirements</h3><ul><li>Bachelor degree required.</li></ul>',location:'New York',secondaryLocations:[{location:'San Francisco'}]};
  const normalized=normalizeJobs(board,{jobs:[item,{...item,jobUrl:'https://jobs.ashbyhq.com/example/private-id',isListed:false}]},'now');
  assert.equal(normalized.length,1);assert.equal(normalized[0].id,'ashby:example:public-id');assert.equal(normalized[0].applicationUrl,item.applyUrl);assert.match(normalized[0].location,/San Francisco/);assert.match(normalized[0].description,/Bachelor degree/);
});
test('ambiguous sponsorship remains unknown',()=>{
  for(const text of ['We welcome international applicants.','Visa sponsorship may be available.','Do you require sponsorship?','Applicants with or without sponsorship are welcome.']) assert.equal(sponsorshipEvidence(text).sponsorship,'unknown');
});
test('resume extraction reads a real synthetic PDF and suggests only present skills',async()=>{
  const text='BT /F1 12 Tf 72 720 Td (Alex Example - Excel SQL financial modeling) Tj ET';
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`
  ];
  let pdf='%PDF-1.4\n';const offsets=[0];
  for(let i=0;i<objects.length;i++){offsets.push(Buffer.byteLength(pdf));pdf+=`${i+1} 0 obj\n${objects[i]}\nendobj\n`;}
  const start=Buffer.byteLength(pdf);pdf+=`xref\n0 6\n0000000000 65535 f \n${offsets.slice(1).map(n=>`${String(n).padStart(10,'0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`;
  const data=new TextEncoder().encode(pdf);
  const module=await import('pdfjs-dist/legacy/build/pdf.mjs');
  const result=await extractResume({size:data.length,arrayBuffer:async()=>data.buffer},()=>{},async()=>({getDocument:module.getDocument,GlobalWorkerOptions:{}}));
  assert.match(result.text,/Alex Example/);assert.equal(result.pages,1);assert.match(result.skills,/Excel/);assert.equal(result.skills.includes('Python'),false);
});
test('deduplication preserves different requisition IDs in query strings',()=>{
  const a=normalizeJobs(source,{jobs:[raw,{...raw,id:2,absolute_url:'https://example.org/jobs?gh_jid=2'}]},'now');
  assert.equal(deduplicateJobs([...a,{...a[0],applicationUrl:a[0].applicationUrl+'&utm_source=test'}]).length,2);
});
test('source validation prevents arbitrary URLs and default IDs are unique',()=>{
  assert.throws(()=>validateSource({...source,slug:'https://localhost'}));
  assert.throws(()=>validateSource({...source,type:'custom'}));
  assert.equal(new Set(defaultSources.map(x=>x.id)).size,defaultSources.length);
});
test('refresh retains failed-board cache as unverified and removes confirmed absent jobs',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'scout-catalog-test-'));
  let state='ok';const catalog=createCatalog({directory:pathToFileURL(dir+'/'),sources:[source],fetcher:async()=>{
    if(state==='error')throw new Error('Unavailable');
    return {ok:true,text:async()=>JSON.stringify({jobs:state==='empty'?[]:[raw]})};
  }});
  assert.equal((await catalog.refresh()).jobs[0].status,'open');
  state='error';let current=await catalog.refresh();assert.equal(current.jobs[0].status,'unverified');assert.equal(current.sources[0].status,'error');
  state='empty';current=await catalog.refresh();assert.equal(current.total,0);assert.equal(current.sources[0].status,'ok');
});

test('stale cached jobs return while sources refresh; completed refresh replaces the snapshot',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'scout-background-test-'));
  const oldTime=new Date(Date.now()-2*86400000).toISOString();
  await writeFile(join(dir,'catalog.json'),JSON.stringify({boards:{[source.id]:normalizeJobs(source,{jobs:[raw]},oldTime)},sources:[{id:source.id,status:'ok',count:1}],refreshedAt:oldTime}));
  let release;const waiting=new Promise(r=>release=r);
  const catalog=createCatalog({directory:pathToFileURL(dir+'/'),sources:[source],fetcher:async()=>{await waiting;return {ok:true,text:async()=>JSON.stringify({jobs:[]})};}});
  const cached=await catalog.get();assert.equal(cached.total,1);assert.equal(cached.refreshing,true);
  const same=await catalog.peek();assert.equal(same.jobs,cached.jobs,'same immutable catalog snapshot is reused');
  release();await catalog.refresh();assert.equal((await catalog.peek()).total,0);
});
test('resume skill suggestions match words, not substrings, and invalid PDFs fail safely',async()=>{
  assert.deepEqual(suggestSkills('SQL, Excel and C++'),['Excel','SQL','C++']);
  assert.equal(suggestSkills('Research').includes('R'),false);
  await assert.rejects(()=>extractResume({size:4,arrayBuffer:async()=>new TextEncoder().encode('nope').buffer}),/not a valid PDF/);
  await assert.rejects(()=>extractResume({size:11*1024*1024}),/10 MB/);
});
