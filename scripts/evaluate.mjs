import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {rankJobs} from '../src/matching.mjs';
import {keywordRank,metrics} from '../evaluation/metrics.mjs';
import {createAIService} from '../src/ai.mjs';
const base=new URL('../evaluation/',import.meta.url);
const read=async file=>JSON.parse(await readFile(new URL(file,base),'utf8'));
const [dataset,profiles,annotations]=await Promise.all([read('dataset.json'),read('profiles.json'),read('annotations.json')]);
const useAI=process.argv.includes('--ai');
if(useAI&&!process.env.OPENROUTER_API_KEY)throw new Error('--ai requires OPENROUTER_API_KEY and consumes credits. Offline comparison does not.');
if(profiles.some(p=>p.synthetic!==true))throw new Error('This evaluation runner accepts only explicitly synthetic profiles.');
const ai=useAI?createAIService({maxRequests:5}):null,results=[],evidence=[];
for(const profile of profiles){
  const labels=Object.fromEntries(annotations.judgments.filter(x=>x.profileId===profile.id).map(x=>[x.jobId,x.relevance]));
  const rule=rankJobs(dataset.jobs,profile),orders={keyword:keywordRank(dataset.jobs,profile),scout_rules:rule.map(x=>x.id)};
  let aiStatus='not_run';
  if(useAI){
    const candidates=rule.slice(0,10);
    if(candidates.length<2)aiStatus='insufficient_candidates';
    else try{const result=await ai.rerank(candidates,profile);orders.llm_shortlist=[...result.rankings.map(x=>x.id),...rule.slice(10).map(x=>x.id)];aiStatus='complete';evidence.push({profileId:profile.id,...result,humanGroundingReview:null});}
    catch(error){aiStatus='failed';evidence.push({profileId:profile.id,error:error.message});}
  }
  results.push({profileId:profile.id,aiStatus,methods:Object.fromEntries(Object.entries(orders).map(([method,order])=>[method,{top10:order.slice(0,10),metrics:metrics(order,labels,dataset.jobs.map(x=>x.id))}]))});
}
const report={createdAt:new Date().toISOString(),datasetSha256:createHash('sha256').update(JSON.stringify(dataset)).digest('hex'),postings:dataset.jobs.length,profiles:profiles.length,judgedPairs:annotations.judgments.filter(x=>Number.isInteger(x.relevance)).length,notes:['Keyword baseline searches all snapshot jobs; Scout rules additionally apply role-title retrieval. This is a system-level comparison, not an isolated LLM effect.','LLM condition only reorders the rule top 10: Precision@10 cannot change relative to that shortlist. nDCG@10 can reflect order changes.','The frontend per-page qualification-score ordering is not evaluated by this runner.','No quality claim is valid until human relevance labels and explanation-grounding reviews are completed.'],results,evidence};
await mkdir(new URL('runs/',base),{recursive:true});
const file='runs/'+new Date().toISOString().replace(/[:.]/g,'-')+(useAI?'-ai':'-offline')+'.json';
await writeFile(new URL(file,base),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({output:'evaluation/'+file,postings:report.postings,profiles:report.profiles,judgedPairs:report.judgedPairs,ai:useAI,qualityMetrics:report.judgedPairs===dataset.jobs.length*profiles.length?'calculated':'pending human labels'}));
