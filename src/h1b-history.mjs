import {readFile} from 'node:fs/promises';
export const historySource='https://www.dol.gov/agencies/eta/foreign-labor/performance';
export function employerKey(value){return String(value||'').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9 ]/g,' ').replace(/\b(?:incorporated|inc|llc|ltd|limited|corporation|corp|company|co)\b/g,' ').replace(/\s+/g,' ').trim();}
const words=value=>String(value).toLowerCase().match(/[a-z]+/g)?.filter(w=>!['senior','sr','junior','jr','ii','iii','iv','of','the','and'].includes(w))||[];
export function relatedTitle(a,b){const one=words(a),two=words(b);if(!one.length||!two.length)return false;const common=[...new Set(one)].filter(w=>two.includes(w));return one.join(' ')===two.join(' ') || common.length>=2&&common.length/Math.max(new Set(one).size,new Set(two).size)>=0.6;}
export function historyForJob(job,data){
  const current=job.sponsorship==='no'?'The JD explicitly rules out sponsorship. Historical filings do not override that restriction.':job.sponsorship==='yes'?'The JD states sponsorship is available; confirm its conditions with the employer.':'The JD does not confirm sponsorship for this opening.';
  const base={sourceUrl:data?.sourceUrl||historySource,sourceName:data?.sourceName||'DOL disclosure data',notice:current+' Historical LCA filings do not establish that an H-1B petition was filed or approved.'};
  if(!data?.records)return {...base,status:'unavailable',text:'Filing history has not been checked for this employer. You can check the public h1bdata.info index below.'};
  const matches=data.records.filter(r=>employerKey(r.employer)===employerKey(job.company));
  const similar=matches.filter(r=>relatedTitle(r.title,job.title));
  const common={...base,period:data.period,importedAt:data.importedAt,employerNames:[...new Set(matches.map(r=>r.employer))],employerRecords:matches.reduce((n,r)=>n+r.count,0)};
  if(!matches.length)return {...common,status:'no_employer_match',text:`No exact employer-name match in ${data.period}. Subsidiaries and alternate legal names may be missing; this is not evidence of no sponsorship.`};
  if(!similar.length)return {...common,status:'employer_only',text:`Employer filing history found in ${data.period}, but no similar-title match in the loaded data.`};
  return {...common,sourceUrl:similar[0]?.examples?.[0]?.sourceUrl||common.sourceUrl,status:'related_history',text:`Historical LCA records found for similar titles. ${job.sponsorship==='no'?'The explicit no-sponsorship restriction still applies.':job.sponsorship==='yes'?'Refer to the JD for current sponsorship terms.':'Current sponsorship remains unknown.'} This is a title-based match, not a verified match to the same team or opening.`,records:similar.slice(0,5),matchingRecords:similar.reduce((n,r)=>n+r.count,0)};
}
export function createHistoryReader(path=new URL('../.data/h1b-history.json',import.meta.url)){
  let data=null,lastCheck=0;
  return async function(){if(Date.now()-lastCheck>60000){try{data=JSON.parse(await readFile(path,'utf8'));}catch{data=null;}lastCheck=Date.now();}return data;};
}
