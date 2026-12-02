import {createHash} from 'node:crypto';
// Preserve source bullets; never substitute responsibilities or preferred qualifications.
export function qualificationBullets(description){
  const rows=String(description||'').split(/\n+/).map(x=>x.replace(/^\s*[•*-]\s*/, '').trim()).filter(Boolean);
  const start=/^(?:basic qualifications|minimum qualifications|minimum requirements(?: for (?:the|this) role)?|required qualifications|required skills and experience|qualifications|requirements|what you bring|what you'll bring|what you bring to the team|what we require|to thrive in this role, you have|what we look for|what we're looking for|.*here's what we're looking for|you should have|what you need|what you'll need|who you are|about you|we're excited about you because|you have)[\s:.…]*$/i;
  const end=/^(?:preferred qualifications|preferred|nice to have|bonus|you will also likely have|an ideal candidate also has|relocation statement|in-office requirement statement|why [a-z]|commitment to|responsibilities|what you'll do|what you will do|about (?:us|the team|mongodb|datadog)|benefits|compensation|wage notice|annual base salary|the us base salary|salary|pay\b|what we offer|equal opportunity)/i;
  const bullets=[];let active=false;
  for(const row of rows){
    const heading=row.replace(/[’‘]/g,"'");
    if(start.test(heading)){active=true;continue;}
    if(active&&/^(hard skills|soft skills)[\s:]*$/i.test(heading))continue;
    const inline=row.match(/^(basic qualifications|minimum qualifications|required qualifications|qualifications|requirements)\s*:\s*(.+)$/i);
    if(inline){active=true;bullets.push(inline[2]);continue;}
    if(active&&row.length<160&&end.test(heading)){active=false;continue;}
    if(active)bullets.push(row);
  }
  if(bullets.length)return bullets;
  // Unusual headings: use explicit requirement sentences, excluding preferred sections.
  let preferred=false;const fallback=[];
  for(const row of rows){
    if(/^(preferred|nice to have|bonus|an ideal candidate also)/i.test(row)){preferred=true;continue;}
    if(preferred&&row.length<100&&/^(benefits|compensation|responsibilities|about|minimum|required|basic)/i.test(row))preferred=false;
    if(preferred||/\b(preferred|a plus|nice to have)\b/i.test(row))continue;
    for(const sentence of row.split(/(?<=[.!?])\s+/))if(/\b(?:bachelor|master|doctorate|degree|\d+\+?\s*(?:to|-)?\s*\d*\s*years?.{0,100}experience|experience (?:in|with|working)|must have|required (?:education|experience|qualification)|licensed|certification required)\b/i.test(sentence))fallback.push(sentence);
  }
  return [...new Set(fallback)].slice(0,40);
}
export function qualificationScore(checks){
  const hard=checks.filter(x=>x.status!=='not_hard');
  return {score:hard.length?Math.round(hard.reduce((sum,x)=>sum+(x.status==='supported'?1:x.status==='partial'?.5:0),0)/hard.length*100):null,total:hard.length,supported:hard.filter(x=>x.status==='supported').length,unknown:hard.filter(x=>x.status==='unknown').length,gaps:hard.filter(x=>x.status==='gap').length};
}
export function createQualificationChecker(ai){
  const cache=new Map();
  return async(jobs,profile)=>{
    const clean={confirmed:profile.confirmed,reviewedText:profile.reviewedText,workExperience:profile.workExperience,educationDetails:profile.educationDetails,educationLevel:profile.educationLevel,yearsExperience:profile.yearsExperience};
    const keys=new Map(jobs.map(j=>[j.id,createHash('sha256').update(JSON.stringify([j.id,j.description,clean])).digest('hex')]));
    for(const [key,item] of cache)if(Date.now()-item.time>3600000)cache.delete(key);
    const missing=jobs.filter(j=>!cache.has(keys.get(j.id))),fresh=missing.length?await ai.qualifications(missing,clean):[];
    for(const item of fresh){if(!['complete','no_section'].includes(item.state)&&item.state!==undefined)continue;if(cache.size>=150)cache.delete(cache.keys().next().value);cache.set(keys.get(item.jobId),{time:Date.now(),value:item});}
    return jobs.map(j=>cache.get(keys.get(j.id))?.value||fresh.find(item=>item.jobId===j.id));
  };
}
