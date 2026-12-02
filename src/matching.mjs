import {extractExperience,experienceComparison} from './job-evidence.mjs';
import {assessProfile} from './profile-fit.mjs';
const normalizeRole=value=>String(value||'').toLowerCase().replace(/fp\s*&\s*a/g,'financial planning analysis').replace(/\bfinance\b/g,'financial').replace(/[^a-z0-9]+/g,' ').trim();
export function roleRelevance(title,roles,includeAdjacent=true){
  if(!roles.length)return {level:0,label:'No role preference'};
  const normalized=normalizeRole(title),words=new Set(normalized.split(' '));
  for(const role of roles){const tokens=normalizeRole(role).split(' ').filter(Boolean);if(tokens.length&&tokens.every(t=>words.has(t)))return {level:2,label:'Desired role: '+role};}
  const financeWanted=roles.some(r=>/\b(financial|finance|fp\s*&\s*a)\b/i.test(r));
  if(includeAdjacent&&financeWanted&&/\b(financial|treasury|investment|accounting|controller)\b/.test(normalized)&&!/\b(engineer|developer|recruiter|recruiting)\b/.test(normalized))return {level:1,label:'Adjacent finance role'};
  return {level:0,label:'Outside desired roles'};
}
export function rankJobs(jobs, profile, {filterRoles=true}={}) {
  const terms = value => [...new Set(String(value || '').toLowerCase().split(/[,;\n]+/).map(x => x.trim()).filter(Boolean))];
  const roles = terms(profile.roles);
  const skills = terms(profile.skills);
  const location = String(profile.location || '').trim().toLowerCase();
  return jobs.filter(job => {
    if(filterRoles&&roles.length&&!roleRelevance(job.title,roles,profile.includeAdjacent!==false).level)return false;
    if (profile.hideNoSponsorship && job.sponsorship === 'no') return false;
    return !(profile.locationStrict && location && job.location && !job.location.toLowerCase().includes(location));
  }).map(job => {
    const text = `${job.title} ${job.description}`.toLowerCase();
    const roleHits = roles.filter(x => text.includes(x));
    const skillHits = skills.filter(x => text.includes(x));
    const assessment=assessProfile(job,profile);
    const score=assessment.score;
    const experienceRequirements=job.experienceRequirements||extractExperience(job.description);
    const years=profile.yearsExperience===null||profile.yearsExperience===undefined||profile.yearsExperience===''?null:Number(profile.yearsExperience);
    const minima=experienceRequirements.filter(x=>!x.preferred).map(x=>x.min);
    const shortfall=years===null||!minima.length?0:Math.max(0,Math.min(...minima)-years);
    const resumeText=[profile.reviewedText,profile.workExperience].filter(Boolean).join(' ').toLowerCase();
    const domains=['investment banking','corporate finance','strategic finance','financial planning','fp&a','accounting','audit','treasury','valuation','forecasting','budgeting','private equity','financial modeling','risk management'];
    const domainMatches=domains.filter(term=>resumeText.includes(term)&&text.includes(term));
    const seniorMismatch=years!==null&&years<3&&/\b(senior|sr\.?|director|head|lead|principal|vice president|vp|manager)\b/i.test(job.title)?35:0;
    const relevance=roleRelevance(job.title,roles,profile.includeAdjacent!==false);
    const retrievalScore=relevance.level*20+Math.min(25,domainMatches.length*5)+(score||0)*.15-Math.min(80,shortfall*15)-seniorMismatch;
    return { ...job, score, retrievalScore,assessment,roleRelevance:relevance,roleHits, skillHits,experienceRequirements,experienceComparison:experienceComparison(experienceRequirements,profile.yearsExperience) };
  }).sort((a,b) => b.retrievalScore-a.retrievalScore || a.title.localeCompare(b.title));
}
