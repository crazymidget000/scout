import {createEvidenceMatcher} from './src/evidence-match.mjs';
import {createSubscriptions,SubscriptionError} from './src/subscriptions.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {compareRelevance} from './src/relevance.mjs';
import { rankJobs } from './src/matching.mjs';
import {retrieveJobs,compareRetrieval} from './src/retrieval.mjs';
import { createCatalog } from './src/ingestion.mjs';
import {createHistoryReader,historyForJob} from './src/h1b-history.mjs';
import {domains,iconType} from './src/employers.mjs';
import {createH1bDataClient} from './src/h1bdata-client.mjs';
import {createAIService,AIError} from './src/ai.mjs';
import {createShortlistRanker} from './src/shortlist.mjs';
import {createQualificationChecker} from './src/qualifications.mjs';
const readHistory=createHistoryReader();
const h1bClient=createH1bDataClient();

const assets = new Map([
  ['/', ['index.html', 'text/html']],
  ['/app.js', ['app.js', 'text/javascript']],
  ['/search-flow.js', ['search-flow.js', 'text/javascript']],
  ['/tracker.js', ['tracker.js', 'text/javascript']],
  ['/role-suggestions.js', ['role-suggestions.js', 'text/javascript']],
  ['/style.css', ['style.css', 'text/css']],
  ['/fonts/manrope-regular.ttf', ['fonts/manrope-regular.ttf', 'font/ttf']],
  ['/fonts/manrope-semibold.ttf', ['fonts/manrope-semibold.ttf', 'font/ttf']],
  ['/match-errors.js', ['match-errors.js', 'text/javascript']],
  ['/resume.js', ['resume.js', 'text/javascript']],
  ['/profile-store.js', ['profile-store.js', 'text/javascript']]
  ,['/posting-format.js', ['posting-format.js', 'text/javascript']]
]);
export function createServer(catalog=createCatalog(),ai=createAIService(),subscriptionService=null) { const rerank=createShortlistRanker(ai),checkQualifications=createQualificationChecker(ai),evidenceMatcher=createEvidenceMatcher(ai),subscriptions=subscriptionService||createSubscriptions({catalog,selectJobs:async(jobs,s)=>{const sent=new Set(s.sentIds||[]);const candidates=retrieveJobs(jobs.filter(j=>j.status==='open'&&!sent.has(j.id)),s.profile).slice(0,25);for(let i=0;i<candidates.length;i+=5){const rows=await evidenceMatcher.check(candidates.slice(i,i+5),s.profile);if(rows.some(r=>r.state==='paused'))throw new SubscriptionError('Some AI matches are incomplete. No digest was sent.',503);}return candidates.map(j=>({...j,relevance:{score:evidenceMatcher.peek(j,s.profile)?.score??null}})).filter(j=>j.relevance.score!==null&&j.relevance.score>=s.minScore).sort(compareRelevance).slice(0,10);}}); const app=http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self'; script-src 'self'; worker-src 'self'; connect-src 'self' blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'");
  const host=req.headers.host || '';
  if(!/^(?:127\.0\.0\.1|localhost)(?::\d+)?$/.test(host)){res.writeHead(403);return res.end('Local access only');}
  const url = new URL(req.url, 'http://localhost');
  const json = (status, value) => { res.writeHead(status, {'Content-Type':'application/json'}); res.end(JSON.stringify(value)); };
  try {
    if (req.method === 'GET' && url.pathname === '/api/health') return json(200, { status: 'ok', mode: 'live-boards', ai:ai.status() });
    if(req.method==='GET' && url.pathname==='/api/subscription')return json(200,await subscriptions.status());
    if(req.method==='GET' && url.pathname==='/api/sources') { const {jobs,...coverage}=await catalog.peek();return json(200,coverage); }
    if (req.method === 'POST' && ['/api/ai/match','/api/subscription','/api/subscription/preview','/api/subscription/send','/api/subscription/pause','/api/subscription/delete','/api/matches','/api/sources','/api/refresh','/api/job-status','/api/h1b-check','/api/ai/extract','/api/ai/assess','/api/ai/qualifications'].includes(url.pathname)) {
      if (req.headers.origin && req.headers.origin !== `http://${host}`) return json(403, {error:'Origin not allowed'});
      if(req.headers['sec-fetch-site']==='cross-site')return json(403,{error:'Origin not allowed'});
      if(!req.headers['content-type']?.startsWith('application/json'))return json(415,{error:'JSON required'});
      let body = '';
      for await (const chunk of req) { body += chunk; if (Buffer.byteLength(body) > 300000) return json(413, {error:'Profile too large'}); }
      let profile;
      try { profile = JSON.parse(body); } catch { return json(400, {error:'Invalid JSON'}); }
      if (!profile || typeof profile !== 'object' || Array.isArray(profile)) return json(400, {error:'Invalid profile'});
      if(url.pathname==='/api/subscription')return json(200,await subscriptions.configure(profile));
      if(url.pathname==='/api/subscription/preview')return json(200,await subscriptions.preview());
      if(url.pathname==='/api/subscription/send')return json(200,await subscriptions.run(true));
      if(url.pathname==='/api/subscription/pause')return json(200,await subscriptions.pause());
      if(url.pathname==='/api/subscription/delete')return json(200,await subscriptions.remove());
      if(url.pathname==='/api/ai/extract')return json(200,await ai.extract(profile.text));
      if(url.pathname==='/api/sources') {try{return json(201,await catalog.add(profile));}catch(e){return json(400,{error:e.message});}}
      if(url.pathname==='/api/refresh') {const current=await catalog.peek();if(current.refreshedAt && Date.now()-Date.parse(current.refreshedAt)<60000)return json(429,{error:'Please wait one minute between refreshes.'});const {jobs,...coverage}=await catalog.refresh();return json(200,coverage);}
      if(['/api/matches','/api/job-status'].includes(url.pathname)){
        for(const [field,max] of [['reviewedText',60000],['roles',2000],['skills',2000],['location',2000]])if(profile[field]!==undefined&&(typeof profile[field]!=='string'||profile[field].length>max))return json(400,{error:'Invalid profile field: '+field});
        if(profile.educationLevel!==undefined&&!['unknown','highschool','associate','bachelor','master','doctorate'].includes(profile.educationLevel))return json(400,{error:'Invalid education level'});
      }
      const snapshot=await catalog.get();
      if(['/api/ai/qualifications','/api/ai/match'].includes(url.pathname)){
        if(!Array.isArray(profile.ids)||!profile.ids.length||profile.ids.length>5||new Set(profile.ids).size!==profile.ids.length)return json(400,{error:'Supply one to five distinct job IDs.'});
        if(!profile.profile||profile.profile.confirmed!==true)return json(400,{error:'Confirm your reviewed profile first.'});
        const selected=profile.ids.map(id=>snapshot.jobs.find(j=>j.id===id));
        if(selected.some(j=>!j))return json(404,{error:'A posting is no longer in the current catalog.'});
        return json(200,{results:await (url.pathname==='/api/ai/match'?evidenceMatcher.check(selected,profile.profile):checkQualifications(selected,profile.profile))});
      }
      if(url.pathname==='/api/ai/assess'){
        const job=snapshot.jobs.find(j=>j.id===profile.jobId);
        if(!job)return json(404,{error:'Job not found in the current catalog.'});
        return json(200,await ai.assess(job,profile.profile));
      }
      if(url.pathname==='/api/h1b-check'){
        const job=snapshot.jobs.find(j=>j.id===profile.jobId);if(!job)return json(404,{error:'Job not found in the current catalog.'});
        try{const data=await h1bClient.lookup(job.company);const ids=Array.isArray(profile.relatedJobIds)?profile.relatedJobIds.slice(0,100):[];const related=snapshot.jobs.filter(candidate=>candidate.company===job.company&&ids.includes(candidate.id));return json(200,{jobId:job.id,history:historyForJob(job,data),related:related.map(candidate=>({jobId:candidate.id,history:historyForJob(candidate,data)}))});}catch(error){return json(502,{error:`History could not be checked: ${error.message}`});}
      }
      if(url.pathname==='/api/job-status') {
        const ids=Array.isArray(profile.ids)?profile.ids.slice(0,500):[];
        const history=await readHistory();
        return json(200,{statuses:await Promise.all(ids.map(async id=>{const job=snapshot.jobs.find(j=>j.id===id);if(job){const ranked=rankJobs([job],{roles:profile.roles,skills:profile.skills,location:profile.location,yearsExperience:profile.yearsExperience,reviewedText:profile.reviewedText,educationLevel:profile.educationLevel},{filterRoles:false})[0];return {id,status:job.status,job:{...ranked,h1bHistory:historyForJob(job,await h1bClient.cached(job.company)||history)}};}const sourceId=String(id).split(':').slice(0,2).join(':');return {id,status:snapshot.sources.find(s=>s.id===sourceId)?.status==='ok'?'closed':'unverified'};}))});
      }
      for(const field of ['roles','skills','location','search','sourceId'])if(profile[field]!==undefined && (typeof profile[field]!=='string'||profile[field].length>2000))return json(400,{error:`Invalid ${field}`});
      if(profile.yearsExperience!==undefined&&profile.yearsExperience!==null&&profile.yearsExperience!==''&&(!Number.isFinite(Number(profile.yearsExperience))||Number(profile.yearsExperience)<0||Number(profile.yearsExperience)>60))return json(400,{error:'Experience must be between 0 and 60 years.'});
      const search=(profile.search||'').trim().toLowerCase();
      const available=snapshot.jobs.filter(j=>(!profile.sourceId||j.sourceId===profile.sourceId)&&(!search||`${j.title} ${j.company} ${j.location||''} ${j.description}`.toLowerCase().includes(search)));
      let ranked=profile.scoreMode==='evidence'?retrieveJobs(available,profile):rankJobs(available,profile),ranking={mode:'baseline',reviewedCount:0,message:'Related roles ordered by role relevance, then profile evidence.'};
      if(profile.ranking==='ai'&&profile.scoreMode!=='evidence'){
        if(profile.confirmed!==true||typeof profile.reviewedText!=='string'||profile.reviewedText.trim().length<30)return json(400,{error:'Confirm your reviewed resume before AI ranking.'});
        try{const result=await rerank(ranked,profile);ranked=result.jobs;ranking=result.ranking;}catch(error){ranking={mode:'baseline',reviewedCount:0,message:error instanceof AIError?error.message:'AI ranking unavailable. Showing the baseline order.'};}
      }
      if(profile.minRelevance!==undefined&&(!Number.isInteger(profile.minRelevance)||profile.minRelevance<0||profile.minRelevance>100))return json(400,{error:'Minimum relevance must be between 0 and 100.'});
      let reviewJobs=[];
      if(profile.scoreMode==='evidence'){
        reviewJobs=ranked.filter(j=>j.status==='open'&&!evidenceMatcher.peek(j,profile)).slice(0,25);
        ranked=ranked.map(j=>{const match=evidenceMatcher.peek(j,profile);return {...j,match,relevance:{score:match?.score??null,method:'ai-evidence-v1'}};});
        ranking={mode:'evidence',reviewedCount:ranked.filter(j=>j.match).length,candidateTotal:ranked.length,message:'Related job functions and responsibilities are shortlisted first, then career level and resume overlap. Completed reviews sort by match score; unchecked jobs remain in shortlist order. Each search reviews up to 25 more candidates.'};
      }
      ranked=ranked.filter(j=>!profile.minRelevance||j.relevance.score!==null&&j.relevance.score>=profile.minRelevance);
      ranked.sort(profile.scoreMode==='evidence'?((a,b)=>(b.relevance.score??-1)-(a.relevance.score??-1)||compareRetrieval(a,b)):compareRelevance);
      if(profile.scoreMode!=='evidence')ranking.message=(ranking.mode==='baseline'?ranking.message+' ':'AI breaks relevance ties in the first ten candidates. ')+'All matching jobs are sorted by rule-based relevance before pagination. AI qualification coverage is a separate measure.';
      const page=Math.max(1,Math.min(10000,Math.trunc(Number(profile.page)||1))),pageSize=25;
      const {jobs,...coverage}=snapshot;
      const history=await readHistory();
      return json(200, {jobs:await Promise.all(ranked.slice((page-1)*pageSize,page*pageSize).map(async job=>({...job,h1bHistory:historyForJob(job,await h1bClient.cached(job.company)||history)}))),total:ranked.length,page,pageSize,coverage,ranking,reviewJobs:reviewJobs.map(j=>({...j,relevance:{score:null,method:'ai-evidence-v1'}})),source:'live-boards'});
    }
    const logo=url.pathname.match(/^\/logos\/([a-z0-9_-]+)\.img$/);
    if(req.method==='GET'&&logo&&domains[logo[1]]){try{const bytes=await readFile(new URL(`./.data/logos/${logo[1]}.img`,import.meta.url));const type=iconType(bytes);if(!type)return json(404,{error:'Logo unavailable'});res.writeHead(200,{'Content-Type':type,'Cache-Control':'public, max-age=86400'});return res.end(bytes);}catch{return json(404,{error:'Logo unavailable'});}}
    const vendor=new Map([['/vendor/pdf.mjs','pdf.mjs'],['/vendor/pdf.worker.mjs','pdf.worker.mjs']]);
    if(req.method==='GET' && vendor.has(url.pathname)){const data=await readFile(new URL(`./node_modules/pdfjs-dist/build/${vendor.get(url.pathname)}`,import.meta.url));res.writeHead(200,{'Content-Type':'text/javascript'});return res.end(data);}
    if (req.method !== 'GET' || !assets.has(url.pathname)) return json(404, {error:'Not found'});
    const [name, type] = assets.get(url.pathname);
    const body = await readFile(new URL(`./public/${name}`, import.meta.url));
    res.writeHead(200, {'Content-Type':type.startsWith('text/')?`${type}; charset=utf-8`:type}); res.end(body);
  } catch(error) { if (!res.headersSent) json(error instanceof AIError||error instanceof SubscriptionError?error.status:500, {error:error instanceof AIError||error instanceof SubscriptionError?error.message:'Unable to complete request',...(error instanceof AIError?{code:error.code,retryAfterSeconds:error.retryAfterSeconds}:{})}); else res.end(); }
}); app.startSubscriptions=()=>{const stop=subscriptions.start();app.once('close',stop);};return app; }
export const server=createServer();
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.startSubscriptions();
  server.listen(Number(process.env.PORT || 3000), '127.0.0.1', () => console.log(`Scout local workspace: http://127.0.0.1:${server.address().port}`));
}
