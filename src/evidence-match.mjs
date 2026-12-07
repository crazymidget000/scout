import {createHash} from 'node:crypto';
import {extractExperience} from './job-evidence.mjs';
import {datedExperience,experienceCredit} from './relevance.mjs';
export const MATCH_METHOD='ai-evidence-v1';
const weights={experience:40,industry:30,education:20,skills:10};
const compact=x=>String(x).replace(/\s+/g,' ').trim().toLowerCase();
export function scoreEvidenceChecks(checks){
  const components=Object.entries(weights).map(([category,weight])=>{
    const rows=checks.filter(c=>c.category===category&&c.importance==='required'&&c.status!=='not_hard');
    return {category,weight,count:rows.length,fraction:rows.length?rows.reduce((n,c)=>n+c.credit,0)/rows.length:0};
  });
  const denominator=components.reduce((n,c)=>n+(c.count?c.weight:0),0);
  return {score:denominator?Math.round(components.reduce((n,c)=>n+(c.count?c.weight*c.fraction:0),0)/denominator*100):null,components,total:checks.filter(c=>c.importance==='required').length};
}
export function validateEvidenceMatch(row,job,profileEvidence,profile){
  if(!row||row.complete!==true||!Array.isArray(row.checks)||row.checks.length>60)throw new Error('Incomplete requirement review');
  const checks=[],seen=new Set();
  for(const x of row.checks){
    if(!['experience','industry','education','skills','other'].includes(x.category)||!['required','preferred','other'].includes(x.importance)||!['supported','partial','gap','unknown','not_hard'].includes(x.status)||typeof x.requirement!=='string'||!x.requirement.trim()||x.requirement.length>1800||typeof x.jdQuote!=='string'||x.jdQuote.trim().length<3||!compact(job.description).includes(compact(x.jdQuote))||typeof x.explanation!=='string'||x.explanation.length>1500||!Array.isArray(x.profileEvidenceIndices)||x.profileEvidenceIndices.length>20||x.profileEvidenceIndices.some(i=>!Number.isInteger(i)||!profileEvidence[i]))throw new Error('Unverifiable requirement evidence');
    const key=x.category+':'+compact(x.requirement);if(seen.has(key))throw new Error('Duplicate requirement');seen.add(key);
    const quotes=[...new Set(x.profileEvidenceIndices)].map(i=>profileEvidence[i].text);
    // Product scoring policy is deterministic even if the model labels a soft or
    // explicitly optional criterion as required. Keep the review visible.
    const optional=/\ba plus\b|\bpreferred\b|\bnice to have\b|\bor\b.{0,45}willingness to learn/i.test(x.requirement);
    const soft=/^(?:(?:strong|excellent|effective|good)\s+)?communication skills\b|^collaborative mindset\b/i.test(x.requirement);
    const importance=soft?'other':optional?'preferred':x.importance;
    let status=quotes.length?x.status:['supported','partial','gap'].includes(x.status)?'unknown':x.status;
    let credit=status==='supported'?1:status==='partial'?.5:0,explanation=quotes.length?x.explanation:'No verified profile evidence for this requirement.';
    if(x.category==='experience'&&importance==='required'&&status!=='not_hard'){
      const minimums=extractExperience(x.jdQuote+' experience').map(r=>r.min);
      const tenureQuotes=quotes.filter(q=>!/^Reviewed total work experience:/i.test(q));
      const durations=extractExperience(tenureQuotes.join('\n')).map(r=>r.min);
      const dated=datedExperience(tenureQuotes);
      const ceiling=Math.max(-1,...durations,dated??-1);
      const total=profile.yearsExperience;
      const valid=Number.isFinite(x.minimumYears)&&x.minimumYears>=0&&minimums.includes(x.minimumYears)&&Number.isFinite(x.relevantYears)&&x.relevantYears>=0&&x.relevantYears<=ceiling+.01&&(!Number.isFinite(total)||x.relevantYears<=total+.01)&&quotes.length>0;
      if(!valid){credit=0;status='unknown';explanation='Relevant tenure or the JD minimum could not be verified from cited evidence. Review the dates and requirement.';}
      else{credit=experienceCredit(x.minimumYears,x.relevantYears);status=credit===1?'supported':credit>0?'partial':'gap';explanation=`Verified relevant tenure: ${x.relevantYears} years; JD minimum: ${x.minimumYears}. `+(credit===0?'Tenure credit is zero under the shortfall rule.':x.explanation);}
    }
    checks.push({...x,importance,status,credit,quotes,explanation,index:checks.length});
  }
  return {jobId:job.id,method:MATCH_METHOD,state:checks.length?'complete':'no_section',checks,...scoreEvidenceChecks(checks),message:'AI extracts and reviews evidence. Code calculates the weighted match score. Interpretations still need review.'};
}
export function createEvidenceMatcher(ai){
  const cache=new Map(),pending=new Map();
  const clean=p=>Object.fromEntries(['reviewedText','workExperience','educationDetails','educationLevel','yearsExperience'].map(k=>[k,p[k]]));
  const key=(j,p)=>createHash('sha256').update(JSON.stringify([MATCH_METHOD,j.id,j.description,clean(p)])).digest('hex');
  const peek=(j,p)=>{const row=cache.get(key(j,p));return row&&Date.now()-row.at<3600000?row.value:null;};
  const check=async(jobs,profile)=>{
    const fresh=jobs.filter(j=>!peek(j,profile)&&!pending.has(key(j,profile)));
    if(fresh.length){const task=ai.matchRequirements(fresh,{...clean(profile),confirmed:true});for(const job of fresh){const k=key(job,profile);pending.set(k,task.then(rows=>{const value=rows.find(r=>r.jobId===job.id);if(!value)throw new Error('Incomplete match response');if(['complete','no_section'].includes(value.state)){if(cache.size>=500)cache.delete(cache.keys().next().value);cache.set(k,{at:Date.now(),value});}return value;}).finally(()=>pending.delete(k)));}}
    return Promise.all(jobs.map(j=>peek(j,profile)||pending.get(key(j,profile))));
  };
  return {check,peek};
}
