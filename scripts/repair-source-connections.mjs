import {readFile,writeFile,rename,copyFile} from 'node:fs/promises';
import {defaultSources,sourceURL} from '../src/sources.mjs';
import {normalizeJobs} from '../src/ingestion.mjs';
const file=new URL('../.data/catalog.json',import.meta.url),state=JSON.parse(await readFile(file,'utf8'));
for(const source of defaultSources.filter(s=>['hubspotjobs','ro','plaid','notion'].includes(s.slug))){
  try{const checkedAt=new Date().toISOString();const response=await fetch(sourceURL(source),{signal:AbortSignal.timeout(30000)});if(!response.ok)throw new Error('HTTP '+response.status);const jobs=normalizeJobs(source,await response.json(),checkedAt);state.boards[source.id]=jobs;state.sources=state.sources.filter(s=>s.id!==source.id);state.sources.push({id:source.id,status:'ok',count:jobs.length,checkedAt,attemptedAt:checkedAt,error:null});console.log(JSON.stringify({company:source.company,count:jobs.length,status:'connected'}));}catch(error){console.log(JSON.stringify({company:source.company,error:error.message}));process.exitCode=1;}
}
const temp=new URL('../.data/catalog-repair.tmp',import.meta.url);await writeFile(temp,JSON.stringify(state));await rename(temp,file);
try{await copyFile(new URL('../.data/logos/hubspot.img',import.meta.url),new URL('../.data/logos/hubspotjobs.img',import.meta.url));}catch{}
