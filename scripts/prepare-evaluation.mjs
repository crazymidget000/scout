import {readFile,mkdir,writeFile,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const out=new URL('../evaluation/',import.meta.url);
try{await access(new URL('dataset.json',out));throw new Error('evaluation/dataset.json already exists. Keep this frozen snapshot; archive it intentionally before preparing a different dataset.');}catch(error){if(error.code!=='ENOENT')throw error;}
const cache=JSON.parse(await readFile(new URL('../.data/catalog.json',import.meta.url),'utf8'));
const all=[...new Map(Object.values(cache.boards||{}).flat().filter(j=>j.description&&j.id).map(j=>[j.id,j])).values()];
const hash=id=>createHash('sha256').update('scout-evaluation-v1:'+id).digest('hex');
all.sort((a,b)=>hash(a.id).localeCompare(hash(b.id)));
const groups=[['finance',/\b(finance|financial|treasury)\b/i],['ai',/\b(ai|machine learning|research engineer|applied scientist)\b/i],['data',/\b(data analyst|business intelligence|analytics)\b/i],['product',/\b(product manager|product analyst)\b/i],['marketing',/\b(marketing|content strategist|growth)\b/i]];
const chosen=new Map(),counts={};
for(const [group,pattern] of groups){const rows=all.filter(j=>pattern.test(j.title)&&!chosen.has(j.id)).slice(0,30);counts[group]=rows.length;for(const job of rows)chosen.set(job.id,{...job,sampleGroup:group});}
if(chosen.size<100)throw new Error('Not enough cached postings for a 100–300 posting evaluation. Refresh job sources before preparing.');
const fields=['id','sourceId','sourceType','company','title','description','descriptionTruncated','location','applicationUrl','sourceUrl','postedAt','checkedAt','status','sponsorship','sponsorshipEvidence','sampleGroup'];
const jobs=[...chosen.values()].map(job=>Object.fromEntries(fields.filter(key=>job[key]!==undefined).map(key=>[key,job[key]])));
const dataset={version:1,createdAt:new Date().toISOString(),sourceCacheRefreshedAt:cache.refreshedAt,selection:'Deterministic SHA-256 ordering, up to 30 distinct cached postings per title-based group. Bounded convenience sample, not representative of the market. Status is historical; no sources were refreshed.',counts,jobs};
const profiles=JSON.parse(await readFile(new URL('profiles.json',out),'utf8'));
const annotations={rubric:'Judge each profile/job pair: 0 irrelevant, 1 plausible but weak/uncertain, 2 relevant, 3 strongly relevant. Use stated role preferences and evidenced qualifications; missing evidence is uncertainty, not a proven gap. Do not infer protected traits. null means unjudged, not zero.',judgments:profiles.flatMap(profile=>jobs.map(job=>({profileId:profile.id,jobId:job.id,relevance:null,reason:''})))};
await mkdir(out,{recursive:true});
await writeFile(new URL('dataset.json',out),JSON.stringify(dataset,null,2)+'\n',{flag:'wx'});
await writeFile(new URL('annotations.json',out),JSON.stringify(annotations,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({postings:jobs.length,profiles:profiles.length,counts,judgments:annotations.judgments.length}));
