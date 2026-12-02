import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {decodeEntities} from './job-evidence.mjs';
import {employerKey} from './h1b-history.mjs';
export function searchURL(employer){const url=new URL('https://h1bdata.info/index.php');url.searchParams.set('em',employer);url.searchParams.set('year','All Years');return url.href;}
const cellText=s=>decodeEntities(s.replace(/<[^>]*>/g,' ')).replace(/\s+/g,' ').trim();
export function parseHistoryTable(html){
  const table=html.match(/<table\b[^>]*id=["']myTable["'][^>]*>([\s\S]*?)<\/table>/i)?.[1];
  if(!table){if(/\b0 records? (?:was|were) found/i.test(html))return [];throw new Error('History source returned an unrecognized page.');}
  const headers=[...table.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map(x=>cellText(x[1]).toUpperCase());
  for(const field of ['EMPLOYER','JOB TITLE','BASE SALARY','LOCATION','SUBMIT DATE','START DATE'])if(!headers.includes(field))throw new Error('History table columns changed.');
  const rows=[];
  for(const match of table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)){
    const cells=[...match[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(x=>cellText(x[1]));if(cells.length!==headers.length)continue;
    const get=key=>cells[headers.indexOf(key)];
    const caseId=match[1].match(/details\.php\?id=(I-[\d-]+)/i)?.[1];
    if(!caseId)continue;
    rows.push({employer:get('EMPLOYER'),title:get('JOB TITLE'),caseId,location:get('LOCATION'),submitDate:get('SUBMIT DATE'),startDate:get('START DATE'),baseSalary:get('BASE SALARY'),detailUrl:`https://h1bdata.info/details.php?id=${caseId}`});
  }
  return rows;
}
export function createH1bDataClient({directory=new URL('../.data/h1bdata/',import.meta.url),fetcher=fetch}={}){
  const memory=new Map(),pending=new Map();let active=0;
  const filename=company=>new URL(createHash('sha256').update(employerKey(company)).digest('hex')+'.json',directory);
  async function cached(company){const key=employerKey(company);if(memory.has(key))return memory.get(key);try{const data=JSON.parse(await readFile(filename(company),'utf8'));memory.set(key,data);return data;}catch{return null;}}
  async function lookup(company){
    const key=employerKey(company);if(!key||company.length>100)throw new Error('Invalid employer.');
    const previous=await cached(company);if(previous&&Date.now()-Date.parse(previous.importedAt)<86400000)return previous;
    if(pending.has(key))return pending.get(key);
    if(active>=2)throw new Error('Two history checks are running. Please try again shortly.');
    active++;
    const request=(async()=>{
      const candidates=[company];if(!/\b(?:inc|llc|corporation|corp|ltd)\.?$/i.test(company))candidates.push(company+' Inc',company+' LLC');
      const found=new Map(),sourceUrls=[];
      for(const employer of candidates){
        const url=searchURL(employer);const response=await fetcher(url,{signal:AbortSignal.timeout(20000),headers:{Accept:'text/html'}});
        if(!response.ok)throw new Error(`History source returned HTTP ${response.status}.`);
        const html=await response.text();if(html.length>10000000)throw new Error('History response is too large; narrow the employer search.');
        for(const row of parseHistoryTable(html))if(employerKey(row.employer)===key)found.set(row.caseId,{...row,sourceUrl:url});sourceUrls.push(url);
      }
      const groups=new Map();for(const row of found.values()){
        const id=JSON.stringify([row.employer,row.title]);const group=groups.get(id)||{employer:row.employer,title:row.title,status:'Not supplied by h1bdata.info',soc:'Not supplied',count:0,exampleCases:[],examples:[]};group.count++;if(group.examples.length<3){group.exampleCases.push(row.caseId);group.examples.push(row);}groups.set(id,group);
      }
      const data={period:'All years indexed by h1bdata.info (coverage varies)',sourceName:'h1bdata.info (DOL LCA index)',sourceUrl:sourceUrls[0],sourceUrls,importedAt:new Date().toISOString(),records:[...groups.values()]};
      await mkdir(directory,{recursive:true});const path=filename(company);await writeFile(new URL(path.href+'.tmp'),JSON.stringify(data));await rename(new URL(path.href+'.tmp'),path);memory.set(key,data);return data;
    })();pending.set(key,request);
    try{return await request;}finally{pending.delete(key);active--;}
  }
  return {cached,lookup};
}
