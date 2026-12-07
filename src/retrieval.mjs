import {rankJobs,roleRelevance,roleFunctionCompatible} from './matching.mjs';

// Retrieval is deliberately separate from qualification scoring. Missing evidence
// must not bury a job before the evidence reviewer has even seen it.
const families=[
  ['finance', /\b(finance|financial|fp\s*&\s*a|fpa)\b/i, /\b(finance|financial|fp\s*&\s*a|fpa)\b/i, ['financial planning','financial modeling','financial analysis','budgeting','forecasting','capital allocation']],
  ['strategy', /\b(strategy|strategic|corporate development)\b/i, /\b(strategy|strategic planning|corporate development)\b/i, ['strategic planning','business strategy','market analysis','strategic initiatives']],
  ['data', /\b(data analyst|data analytics|business intelligence)\b/i, /\b(data analyst|data analytics|business intelligence|analytics analyst)\b/i, ['data analysis','data visualization','business intelligence','sql queries']],
  ['ai', /\b(ai|artificial intelligence|machine learning|data scien\w*|ml)\b/i, /\b(ai|artificial intelligence|machine learning|data scien\w*|ml)\b/i, ['machine learning','model training','model evaluation','neural networks']],
  ['software', /\b(software|developer|backend|frontend|full stack)\b/i, /\b(software|developer|backend|frontend|full.stack)\b/i, ['software development','software engineering','distributed systems','application development']],
  ['product', /\bproduct manag\w*/i, /\bproduct (manager|management|lead)\b/i, ['product roadmap','product strategy','product discovery','product requirements']],
  ['marketing', /\bmarketing\b/i, /\bmarketing\b/i, ['marketing campaigns','marketing strategy','brand positioning','campaign performance']],
  ['sales', /\b(sales|account executive|business development)\b/i, /\b(sales|account executive|business development)\b/i, ['sales pipeline','sales quota','prospecting','closing deals']]
];
const split=value=>String(value||'').split(/[,;\n]+/).map(x=>x.trim()).filter(Boolean);
const responsibilities=text=>String(text||'').split(/[\n.!?]+/).filter(s=>/\b(build|develop|own|lead|manage|analyze|analyse|design|drive|create|maintain|responsib\w*)\b/i.test(s)&&! /\b(candidate|applicant|experience|qualifications|preferred|required)\b/i.test(s)).join(' ').toLowerCase();
function functionFit(job,roles){
  if(!roles.length)return 1;
  let best=0;
  for(const role of roles){
    if(!roleFunctionCompatible(job.title,role))continue;
    if(roleRelevance(job.title,[role]).level)best=Math.max(best,3);
    for(const [,intent,title,phrases] of families){
      if(!intent.test(role))continue;
      if(title.test(job.title))best=Math.max(best,3);
      else if(phrases.filter(p=>responsibilities(job.description).includes(p)).length>=2)best=Math.max(best,2);
    }
  }
  return best;
}
export function compareRetrieval(a,b){
  return b.retrieval.functionFit-a.retrieval.functionFit||b.retrieval.levelFit-a.retrieval.levelFit||b.retrieval.backgroundFit-a.retrieval.backgroundFit||String(a.title).localeCompare(String(b.title))||String(a.id).localeCompare(String(b.id));
}
export function retrieveJobs(jobs,profile){
  const roles=split(profile.roles), years=profile.yearsExperience;
  const background=String(profile.reviewedText||'')+' '+String(profile.workExperience||'');
  const backgroundTerms=[...new Set(background.toLowerCase().match(/\b[a-z][a-z+#]{3,}\b/g)||[])].filter(t=>!new Set(['with','that','this','from','have','work','years','experience','team','company','university']).has(t));
  const related=jobs.map(job=>({...job,functionFit:functionFit(job,roles)})).filter(j=>j.functionFit>0);
  return rankJobs(related,profile,{filterRoles:false}).map(job=>{
    const senior=/\b(senior|sr\.?|lead|principal|director|head|vp|vice president)\b/i.test(job.title);
    const junior=/\b(intern|internship|graduate|entry.level)\b/i.test(job.title);
    const levelFit=typeof years==='number'?(years<4&&senior?-1:years>=4&&junior?-1:0):0;
    const text=(job.title+' '+responsibilities(job.description)).toLowerCase();
    const words=new Set(text.match(/\b[a-z][a-z+#]{3,}\b/g)||[]);
    const backgroundFit=backgroundTerms.filter(t=>words.has(t)).length;
    return {...job,retrieval:{functionFit:job.functionFit,levelFit,backgroundFit}};
  }).sort(compareRetrieval);
}
