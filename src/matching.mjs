import {extractExperience,experienceComparison} from './job-evidence.mjs';
import {assessProfile} from './profile-fit.mjs';
import {relevanceFor,compareRelevance} from './relevance.mjs';
const normalizeRole=value=>String(value||'').toLowerCase().replace(/fp\s*&\s*a/g,'financial planning analysis').replace(/\bfinance\b/g,'financial').replace(/[^a-z0-9]+/g,' ').trim();
// Industry/product qualifiers do not change an occupation: selling AI or financial
// products is not an AI engineering or finance role. Check intent per selected role
// so an explicitly selected sales direction still works alongside other directions.
const commercialOccupation=/\b(?:account executive|account manager|account director|account representative|sales representative|sales executive|sales manager|sales director|sales development|business development representative|customer success manager|customer success executive|customer success director)\b/i;
const commercialIntent=/\b(?:sales|account executive|account manager|account director|account representative|business development|customer success|commercial|revenue|go to market|gtm)\b/i;
export function roleFunctionCompatible(title,role){
  return !commercialOccupation.test(normalizeRole(title))||commercialIntent.test(normalizeRole(role));
}
export function roleRelevance(title,roles){
  if(!roles.length)return {level:0,label:'No role preference'};
  const normalized=normalizeRole(title),words=new Set(normalized.split(' '));
  for(const role of roles){if(!roleFunctionCompatible(title,role))continue;const tokens=normalizeRole(role).split(' ').filter(Boolean);if(tokens.length&&tokens.every(t=>words.has(t)))return {level:2,label:'Desired role: '+role};}
  return {level:0,label:'Outside desired roles'};
}
export function rankJobs(jobs, profile, {filterRoles=true}={}) {
  const terms = value => [...new Set(String(value || '').toLowerCase().split(/[,;\n]+/).map(x => x.trim()).filter(Boolean))];
  const roles = terms(profile.roles);
  const skills = terms(profile.skills);
  const location = String(profile.location || '').trim().toLowerCase();
  return jobs.filter(job => {
    if(filterRoles&&roles.length&&!roleRelevance(job.title,roles).level)return false;
    if (profile.hideNoSponsorship && job.sponsorship === 'no') return false;
    return !(profile.locationStrict && location && job.location && !job.location.toLowerCase().includes(location));
  }).map(job => {
    const text = `${job.title} ${job.description}`.toLowerCase();
    const roleHits = roles.filter(x => text.includes(x));
    const skillHits = skills.filter(x => text.includes(x));
    const assessment=assessProfile(job,profile);
    const score=assessment.score;
    const experienceRequirements=job.experienceRequirements||extractExperience(job.description);
    const relevance=roleRelevance(job.title,roles);
    const recommendation=relevanceFor({...job,experienceRequirements},profile,assessment,relevance.level);
    return { ...job, score, retrievalScore:recommendation.score,relevance:recommendation,assessment,roleRelevance:relevance,roleHits, skillHits,experienceRequirements,experienceComparison:experienceComparison(experienceRequirements,profile.yearsExperience) };
  }).sort(compareRelevance);
}
