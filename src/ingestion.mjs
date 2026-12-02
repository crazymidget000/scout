import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { defaultSources, validateSource, sourceURL } from './sources.mjs';
import { postingText, extractSalary, extractExperience } from './job-evidence.mjs';

const DAY = 86400000;
export function plainText(value = '') {
  return postingText(value).replace(/\s+/g,' ').trim();
}
export function safeURL(value) {
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : null; } catch { return null; }
}
export function sponsorshipEvidence(text) {
  // Conservative patterns. Ambiguous or conditional language remains unknown.
  const negative = text.match(/[^.!?]{0,180}(?:not (?:able|eligible) to (?:provide|offer|support) (?:\w+\s){0,3}sponsorship|(?:do(?:es)? not|cannot|will not|unable to) (?:provide|offer|support) (?:\w+\s){0,3}sponsorship|no (?:visa |immigration )?sponsorship|without (?:current or future |the need for )?(?:visa )?sponsorship)[^.!?]{0,100}/i);
  if (negative && !/with or without|may (?:provide|offer)|except|unless/i.test(negative[0])) return {sponsorship:'no',sponsorshipEvidence:negative[0].trim()};
  // Positive statements are often qualified; keep them unknown in this baseline.
  return {sponsorship:'unknown',sponsorshipEvidence:null};
}
export function normalizeJobs(source, payload, checkedAt) {
  let list = ['greenhouse','ashby'].includes(source.type) ? payload.jobs : payload;
  if (!Array.isArray(list)) throw new Error('Unexpected source response');
  if(source.type==='ashby')list=list.filter(x=>x.isListed!==false).map(x=>({...x,id:x.id||(safeURL(x.jobUrl)?new URL(x.jobUrl).pathname.split('/').filter(Boolean).pop():null),description:x.descriptionHtml||x.descriptionPlain,hostedUrl:x.jobUrl,categories:{location:[x.location,...(x.secondaryLocations||[]).map(l=>l.location)].filter(Boolean).join('; ')}}));
  const result = [];
  for (const raw of list) {
    if (!raw.id || !(raw.title || raw.text)) continue;
    const description = postingText(source.type === 'greenhouse' ? raw.content : [raw.description || raw.descriptionPlain, ...(raw.lists || []).map(x=>`<h3>${x.text}</h3>${x.content}`), raw.additional || raw.additionalPlain].filter(Boolean).join('\n\n'));
    const applicationUrl = safeURL(raw.applyUrl || raw.absolute_url || raw.hostedUrl);
    if (!applicationUrl) continue;
    result.push({id:`${source.id}:${raw.id}`,sourceId:source.id,sourceType:source.type,company:source.company,title:plainText(raw.title || raw.text),description:description.slice(0,60000),descriptionTruncated:description.length>60000,experienceRequirements:extractExperience(description),location:plainText(raw.location?.name || raw.categories?.location || '') || null,...extractSalary(description,raw.salaryRange),applicationUrl,sourceUrl:safeURL(raw.hostedUrl || raw.absolute_url) || applicationUrl,postedAt:null,updatedAt:raw.updated_at || null,checkedAt,status:'open',...sponsorshipEvidence(description)});
  }
  return result;
}
export function deduplicateJobs(jobs) {
  const unique = new Map();
  for (const job of jobs) {
    const url = new URL(job.applicationUrl); url.hash='';
    for(const key of [...url.searchParams.keys()])if(/^utm_|^(?:gh_src|lever-source|source|ref)$/i.test(key))url.searchParams.delete(key);
    url.searchParams.sort();
    const key = `${job.company.toLowerCase()}|${url.href}`;
    if (!unique.has(key)) unique.set(key,{...job,sources:[{sourceId:job.sourceId,url:job.sourceUrl}]});
    else unique.get(key).sources.push({sourceId:job.sourceId,url:job.sourceUrl});
  }
  return [...unique.values()];
}

export function createCatalog({directory=new URL('../.data/',import.meta.url),fetcher=fetch,sources=defaultSources}={}) {
  let boards=[...sources], state={sources:[],boards:{},refreshedAt:null}, pending=null,loaded=false;
  const file = name => new URL(name, directory);
  async function load() {
    if(loaded)return;
    try { state=JSON.parse(await readFile(file('catalog.json'),'utf8')); } catch {}
    try { const custom=JSON.parse(await readFile(file('sources.json'),'utf8')); boards=[...boards,...custom.map(validateSource).filter(s=>!boards.some(b=>b.id===s.id))]; } catch {}
    loaded=true;
  }
  async function save(name,value) {await mkdir(directory,{recursive:true});await writeFile(file(`${name}.tmp`),JSON.stringify(value));await rename(file(`${name}.tmp`),file(name));}
  function snapshot() {
    // Upgrade older cached evidence once, without claiming it was fetched again.
    for(const [id,records] of Object.entries(state.boards))state.boards[id]=records.map(j=>j.evidenceVersion===4?j:{...j,evidenceVersion:4,description:postingText(j.description),...((j.salary&&(!j.salaryEvidence||j.salaryEvidence[0]?.source==='Employer salary field'))?{salary:j.salary,salaryEvidence:j.salaryEvidence||[{label:j.salary,text:j.salary,source:'Employer salary field'}]}:extractSalary(j.description)),experienceRequirements:extractExperience(j.description)});
    const jobs=deduplicateJobs(Object.values(state.boards).flat());
    return {jobs,sources:boards.map(s=>({...s,...state.sources.find(x=>x.id===s.id),url:sourceURL(s)})),refreshedAt:state.refreshedAt,refreshing:Boolean(pending),total:jobs.length};
  }
  async function refresh() {
    await load(); if(pending)return pending;
    pending=(async()=>{
      const queue=[...boards], statuses=[], next={...state.boards};
      async function worker() {
        while(queue.length){const source=queue.shift();const attemptedAt=new Date().toISOString();
          try {
            const response=await fetcher(sourceURL(source),{signal:AbortSignal.timeout(25000),headers:{Accept:'application/json'}});
            if(!response.ok)throw new Error(`HTTP ${response.status}`);
            const raw=await response.text();if(raw.length>40000000)throw new Error('Response too large');
            const jobs=normalizeJobs(source,JSON.parse(raw),attemptedAt);
            next[source.id]=jobs;
            statuses.push({id:source.id,status:'ok',count:jobs.length,checkedAt:attemptedAt,attemptedAt,error:null});
          }catch(error){
            const old=(state.boards[source.id]||[]).filter(j=>Date.now()-Date.parse(j.checkedAt)<7*DAY).map(j=>({...j,status:'unverified'}));
            next[source.id]=old;
            statuses.push({id:source.id,status:'error',count:old.length,checkedAt:state.sources.find(s=>s.id===source.id)?.checkedAt||null,attemptedAt,error:error.name==='TimeoutError'?'Timed out':String(error.message).slice(0,120)});
          }
        }
      }
      await Promise.all(Array.from({length:4},worker));
      state={boards:next,sources:statuses,refreshedAt:new Date().toISOString()};
      await save('catalog.json',state);return snapshot();
    })();
    try{return await pending;}finally{pending=null;}
  }
  return {
    async get(){await load();if(!state.refreshedAt || Date.now()-Date.parse(state.refreshedAt)>DAY) await refresh();return snapshot();},
    async peek(){await load();return snapshot();},refresh,
    async add(value){await load();const source=validateSource(value);if(boards.some(s=>s.id===source.id))throw new Error('This board is already connected.');if(boards.length>=100)throw new Error('This local version supports up to 100 boards.');boards.push(source);await save('sources.json',boards.filter(s=>!sources.some(d=>d.id===s.id)));return source;}
  };
}
