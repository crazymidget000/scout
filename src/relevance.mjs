import {qualificationBullets} from './qualifications.mjs';
import {extractExperience} from './job-evidence.mjs';
export const relevanceWeights={experience:40,industry:30,education:20,skills:10};
const fields=[['strategic finance','finance and strategy','finance & strategy'],['investment banking'],['banking','bank'],['financial analysis','financial analyst'],['corporate finance'],['financial planning','fp&a'],['accounting'],['insurance'],['healthcare','health care'],['biotechnology','biotech'],['pharmaceutical','pharma'],['real estate'],['retail'],['e-commerce','ecommerce'],['manufacturing'],['consulting'],['saas'],['fintech'],['data analysis','data analytics','analytics'],['machine learning'],['software engineering','software development'],['product management'],['marketing'],['sales'],['cybersecurity','information security'],['supply chain']];
const normalize=s=>String(s||'').toLowerCase();
const has=(text,term)=>new RegExp('(?:^|[^a-z0-9])'+term.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=$|[^a-z0-9])','i').test(text);
const evidenceLines=profile=>[profile.reviewedText,profile.workExperience,profile.educationDetails].filter(Boolean).join('\n').split(/\n+|(?<=[.!?])\s+/).filter(x=>x.trim()&&!/\b(?:no|without|lack|aspiring|learning|seeking|interested)\b|looking to|would like to/i.test(x));
const dateRange=/(?:\d{4}[-/]\d{1,2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4})\s*(?:to|[-–—])\s*(?:\d{4}[-/]\d{1,2}|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+\d{4}|present|current)/i;
// For each matching line without its own date range, borrow the nearest date range within two lines
// (next line first, then previous), so one entry's dates are not attributed to a distant entry.
export function withEntryDates(lines,matches){
  const out=[];
  for(const line of matches){
    if(!out.includes(line))out.push(line);
    if(dateRange.test(line))continue;
    const i=lines.indexOf(line);if(i<0)continue;
    const near=[i+1,i-1,i+2,i-2].map(j=>lines[j]).find(l=>l&&dateRange.test(l));
    if(near&&!out.includes(near))out.push(near);
  }
  return out;
}
export function datedExperience(lines,now=new Date()){
  const months='jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
  const part=`(?:\\d{4}[-/]\\d{1,2}|(?:${months})\\.?\\s+\\d{4})`;
  const range=new RegExp(`(${part})\\s*(?:to|[-–—])\\s*(${part}|present|current)`,'ig');
  const monthIndex=value=>{
    if(/present|current/i.test(value))return now.getUTCFullYear()*12+now.getUTCMonth();
    const numeric=value.match(/^(\d{4})[-/](\d{1,2})$/);
    if(numeric)return +numeric[2]>=1&&+numeric[2]<=12?+numeric[1]*12+ +numeric[2]-1:NaN;
    const names=['jan','feb','mar','apr','may','jun','jul','aug','sep','oct','nov','dec'];
    return Number(value.match(/\d{4}/)?.[0])*12+names.indexOf(value.slice(0,3).toLowerCase());
  };
  const intervals=[];
  for(const line of lines){for(const match of line.matchAll(range)){
    const start=monthIndex(match[1]),end=Math.min(monthIndex(match[2]),now.getUTCFullYear()*12+now.getUTCMonth());
    if(Number.isFinite(start)&&Number.isFinite(end)&&start<=end)intervals.push([start,end]);
  }}
  if(!intervals.length)return null;
  intervals.sort((a,b)=>a[0]-b[0]);const merged=[];
  for(const interval of intervals){const last=merged.at(-1);if(last&&interval[0]<=last[1])last[1]=Math.max(last[1],interval[1]);else merged.push([...interval]);}
  return merged.reduce((n,[start,end])=>n+end-start,0)/12;
}
export function experienceCredit(required,candidate){
  if(!Number.isFinite(candidate)||candidate<0)return 0;
  if(candidate>=required)return 1;
  if(required-candidate>2||candidate<required/2)return 0;
  return candidate/required;
}
export function relevanceFor(job,profile,assessment){
  const bullets=[...new Set(qualificationBullets(job.description))].filter(x=>!/\b(?:preferred|nice to have|a plus|ideally)\b/i.test(x));
  const source=bullets.join('\n'),lines=evidenceLines(profile),checks=[];
  const add=(category,requirement,value,evidence,detail)=>checks.push({category,requirement,value,status:value===1?'supported':value>0?'partial':evidence?'gap':'unknown',evidence:evidence||null,detail});
  for(const requirement of bullets.filter(b=>/experience|background|industry|sector|worked|working|knowledge/i.test(b))){
    const domains=fields.filter(aliases=>aliases.some(term=>has(requirement,term)));
    if(!domains.length&&!/industry|sector|domain/i.test(requirement))continue;
    const evidence=domains.map(aliases=>lines.find(l=>aliases.some(term=>has(l,term))));
    const values=evidence.map(line=>!line?0:/experience|worked|built|led|managed|analyst|engineer|consultant|associate|\b20\d{2}\b/i.test(line)?1:.5);
    const fraction=domains.length?(/\bor\b/i.test(requirement)?Math.max(...values):values.reduce((n,x)=>n+x,0)/domains.length):0;
    add('industry',requirement,fraction,evidence.filter(Boolean).join(' | '),fraction?'Related domain is mentioned; depth and transferability need qualification review.':'Required industry/domain is not evidenced or not recognized; qualification review is needed.');
  }
  const total=profile.yearsExperience==null||profile.yearsExperience===''?null:Number(profile.yearsExperience);
  for(const req of extractExperience(source)){
    const domains=fields.filter(aliases=>aliases.some(term=>has(req.text,term)));
    const specialized=domains.length>0||/relevant|related|industry|sector|\b(?:in|with)\b/i.test(req.text);
    const candidates=lines.filter(line=>!specialized||domains.length&&domains.some(aliases=>aliases.some(term=>has(line,term))));
    const explicit=candidates.flatMap(line=>extractExperience(line).map(x=>({years:x.min,line})));
    // Never add separate durations: periods may overlap. Use the largest explicit relevant duration.
    const best=explicit.sort((a,b)=>b.years-a.years)[0];
    // Resumes often put dates on a line next to the title, not on the line naming the domain.
    const datedLines=specialized?withEntryDates(lines,candidates):candidates;
    const dated=datedExperience(datedLines);
    let years=best?.years??dated??(!specialized?total:null),evidence=best?.line||(dated!==null?datedLines.join(' | '):!specialized&&total!==null?'Reviewed total experience: '+total+' years':null);
    // Total tenure is an upper bound, not proof of specialized tenure.
    if(years!==null&&total!==null)years=Math.min(years,total);
    if(years===null&&total!==null&&experienceCredit(req.min,total)===0){years=total;evidence='Reviewed total experience: '+total+' years (upper bound only)';}
    add('experience',req.text,experienceCredit(req.min,years),evidence,years===null?'Relevant duration is not explicit; total tenure is not substituted.':experienceCredit(req.min,years)===0?'No tenure points: shortfall exceeds two years or relevant tenure is below half the requirement.':'Relevant tenure compared with the JD minimum; excess years are not penalized.');
  }
  const levels={highschool:1,associate:2,bachelor:3,master:4,doctorate:5};
  for(const requirement of bullets.filter(b=>/bachelor|master|MBA|Ph\.?D|doctorate|associate degree/i.test(b))){
    const required=/bachelor/i.test(requirement)?3:/master|MBA/i.test(requirement)?4:/associate degree/i.test(requirement)?2:5;
    const actual=levels[profile.educationLevel]||0;
    const degreeEvidence=String(profile.educationDetails||'')||lines.filter(l=>/degree|bachelor|master|MBA|Ph\.?D|doctorate/i.test(l)).join(' ');
    const subject=requirement.match(/(?:degree|bachelor[^,.]*?|master[^,.]*?)\s+in\s+([^.;]+)/i)?.[1];
    const terms=subject?subject.split(/,|\bor\b|\band\b/i).map(x=>x.replace(/\b(?:is required|required|is necessary|must|with)\b.*$/i,'').replace(/\b(?:a|an|the|related|field|equivalent|discipline)\b/gi,'').trim()).filter(x=>x.length>2):[];
    const fieldSupported=!subject||terms.some(term=>normalize(degreeEvidence).includes(normalize(term)));
    const alternate=/equivalent|or .*experience/i.test(requirement);
    const value=actual>=required?(fieldSupported?1:.5):0;
    add('education',requirement,value,actual?'Reviewed completed level: '+profile.educationLevel+(degreeEvidence?' | '+degreeEvidence:''):null,alternate?'Alternative experience path must be checked; the rule score does not assume it is met.':fieldSupported?'Completed degree level compared with JD requirement.':'Degree level has evidence; requested field needs confirmation.');
    if(alternate&&value===0)checks.at(-1).status='unknown';
  }
  const skills=assessment.checks.filter(c=>c.kind==='skill'&&!c.preferred&&!/\bor\b[^)]{0,45}willingness to learn/i.test(c.requirement)&&!['leadership','communication','strategy'].includes(c.label));
  // Each JD requirement counts once: skills named in the same bullet are averaged into one check.
  const bySkillRequirement=new Map();
  for(const c of skills){
    const concrete=c.evidence&&/\b(?:built|used|developed|implemented|analy[sz]ed|created|led|managed|designed|delivered|automated|maintained|worked)\b/i.test(c.evidence);
    const requirement=String(c.requirement).replace(/^\s*[•●▪◦*-]\s*/,'').trim(),key=normalize(requirement);
    if(!bySkillRequirement.has(key))bySkillRequirement.set(key,{requirement,items:[]});
    bySkillRequirement.get(key).items.push({label:c.label,value:c.status==='supported'?(concrete?1:.5):0,evidence:c.evidence,detail:c.status==='supported'?(concrete?'Use of the skill appears in reviewed evidence.':'Skill is listed without a concrete usage example.'):c.explanation});
  }
  for(const {requirement,items} of bySkillRequirement.values()){
    const value=items.reduce((n,x)=>n+x.value,0)/items.length;
    const detail=items.length===1?items[0].detail:items.map(x=>x.label+': '+(x.value===1?'used':x.value>0?'listed only':'not evidenced')).join('; ');
    add('skills',requirement,value,[...new Set(items.map(x=>x.evidence).filter(Boolean))].join(' | '),detail);
  }
  const components=Object.entries(relevanceWeights).map(([key,weight])=>{const rows=checks.filter(c=>c.category===key);return {key,weight,applicable:rows.length>0,fraction:rows.length?rows.reduce((n,c)=>n+c.value,0)/rows.length:0};});
  const denominator=components.reduce((n,c)=>n+(c.applicable?c.weight:0),0);
  for(const c of components)c.points=c.applicable?100*c.weight*c.fraction/denominator:0;
  return {score:denominator?Math.round(components.reduce((n,c)=>n+c.points,0)):null,components,checks,method:'requirements-v2',notice:'JD-based rule estimate: experience 40, industry/domain 30, education 20, skills 10. Only recognized required categories count; unknown evidence earns zero. AI checks below provide further review, not a second score. Not a hiring probability.'};
}
export function compareRelevance(a,b){return (b.relevance.score??-1)-(a.relevance.score??-1)||(a.aiRank?.position??Infinity)-(b.aiRank?.position??Infinity)||String(a.title).localeCompare(String(b.title))||String(a.id).localeCompare(String(b.id));}
