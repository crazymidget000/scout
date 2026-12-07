import {skillVocabulary} from '../public/resume.js';
import {extractExperience,repairRequirementBoundaries} from './job-evidence.mjs';
import {qualificationBullets} from './qualifications.mjs';
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const patterns=new Map();
const contains=(text,term)=>{
  if(!patterns.has(term))patterns.set(term,new RegExp(`(?:^|[^a-z0-9])${escape(term)}(?=$|[^a-z0-9])`,'i'));
  return patterns.get(term).test(text);
};
const aliases={Excel:['excel','microsoft excel'],SQL:['sql'],Python:['python'],'Power BI':['power bi','powerbi'],'financial modeling':['financial modeling','financial modelling','financial model','financial models'],'data analysis':['data analysis','data analytics']};
const lines=text=>String(text||'').split(/\n+|(?<=[.!?])\s+/).map(s=>s.trim()).filter(Boolean);
const requirementHeading=/^(?:requirements|qualifications|minim(?:um|un)(?: qualifications| requirements)?|preferred(?: qualifications)?|nice to have|bonus(?: points)?|what you bring|what we look for|what you.ll bring|you have|we.re excited about you|your expertise|about you)/i;
const otherHeading=/^(?:about (?:the|our)|benefits|compensation|salary|pay range|our commitment|what we offer|why join|equal opportunity|responsibilities)/i;
export function assessProfile(job,profile){
  const statements=lines(repairRequirementBoundaries(job.description)),resume=lines([profile.reviewedText,profile.workExperience,profile.educationDetails].filter(Boolean).join('\n')),declared=String(profile.skills||'').split(/[,;\n]/).map(s=>s.trim()).filter(Boolean);
  const candidates=[];let inRequirements=false,preferredSection=false;
  for(const line of statements){
    if(line.length<120&&requirementHeading.test(line)&&!line.includes(': ')){inRequirements=true;preferredSection=/preferred|nice to have|bonus/i.test(line);continue;}
    if(line.length<120&&otherHeading.test(line)){inRequirements=false;preferredSection=false;}
    if(inRequirements||/\b(?:experience|proficiency|proficient|knowledge|familiarity|ability|skills|required|must have)\b/i.test(line))candidates.push({text:line,preferred:preferredSection||/preferred|nice to have|a plus|ideally/i.test(line)});
  }
  const checks=[];
  for(const text of qualificationBullets(job.description))if(!candidates.some(x=>x.text===text))candidates.push({text,preferred:/preferred|nice to have|a plus|ideally/i.test(text)});
  for(const skill of skillVocabulary){
    const terms=aliases[skill]||[skill];
    const matching=candidates.filter(x=>terms.some(t=>contains(x.text,t))&&!/not required|no .{0,35}experience (?:is )?(?:needed|required)/i.test(x.text));
    const requirement=matching.find(x=>!x.preferred)||matching[0];if(!requirement)continue;
    const evidence=resume.find(line=>terms.some(t=>contains(line,t))&&!/\b(?:no|without|lack|learning|beginner|aspiring|seeking|interested)\b/i.test(line));
    const declaration=declared.find(s=>terms.some(t=>s.toLowerCase()===t.toLowerCase()));
    checks.push({kind:'skill',label:skill,preferred:requirement.preferred,status:evidence||declaration?'supported':'unknown',requirement:requirement.text,evidence:evidence|| (declaration?`Reviewed skills: ${declaration}`:null),explanation:evidence||declaration?'Mentioned in your reviewed profile; depth and recency still need review.':'No supporting evidence found in your reviewed profile. This does not prove you lack this skill.'});
  }
  const experience=job.experienceRequirements||extractExperience(job.description);
  for(const req of experience){
    const years=profile.yearsExperience===null||profile.yearsExperience===undefined||profile.yearsExperience===''?null:Number(profile.yearsExperience);
    const below=years!==null&&years<req.min;
    checks.push({kind:'experience',label:req.label,preferred:req.preferred,status:below?'gap':'unknown',requirement:req.text,evidence:years===null?null:`Reviewed total work experience: ${years} years`,explanation:years===null?'Add your reviewed years of experience.':below?`Your total is below this stated figure. Check any alternative qualification paths.`:'Your total reaches the stated lower figure, but this does not establish the required relevant experience.'});
  }
  const degreeCandidates=candidates.filter(x=>/bachelor|master|MBA|Ph\.?D|doctorate/i.test(x.text));
  const degreeLine=degreeCandidates.find(x=>!x.preferred)||degreeCandidates[0];
  if(degreeLine){
    const level=/bachelor/i.test(degreeLine.text)?3:/master|MBA/i.test(degreeLine.text)?4:5;
    const levels={unknown:0,highschool:1,associate:2,bachelor:3,master:4,doctorate:5};
    const actual=levels[profile.educationLevel]||0;
    const alternatives=/equivalent|or experience|or .*experience/i.test(degreeLine.text);
    checks.push({kind:'education',label:'Education requirement',preferred:degreeLine.preferred,status:actual&&actual<level&&!alternatives?'gap':'unknown',requirement:degreeLine.text,evidence:actual?`Reviewed completed degree level: ${profile.educationLevel}`:null,explanation:actual>=level?'Degree level is sufficient; field of study and alternatives still need review.':alternatives?'The JD allows alternatives. Review the full requirement against your education and experience.':'Review completed degree level and field of study; in-progress degrees are not assumed completed.'});
  }
  const required=checks.filter(x=>!x.preferred),supported=checks.filter(x=>x.status==='supported').length;
  const gaps=checks.filter(x=>x.status==='gap').length,unknown=checks.filter(x=>x.status==='unknown').length;
  const weight=checks.reduce((n,x)=>n+(x.preferred?1:2),0);
  const score=weight?Math.round(checks.reduce((n,x)=>n+(x.status==='supported'?(x.preferred?1:2):0),0)/weight*100):null;
  return {method:'Rule-based profile evidence review',checks,supported,total:checks.length,gaps,unknown,score,requiredCount:required.length,summary:checks.length?`${supported} of ${checks.length} detected checks have profile evidence; ${gaps} potential gaps; ${unknown} need review.`:'Not enough explicit requirements were recognized to assess this role.',limitation:'Checks cover recognized skills, numeric experience and education only. They do not measure overall suitability or hiring probability. This baseline does not use AI; request a separate AI review on the card.'};
}
