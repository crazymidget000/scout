export function keywordRank(jobs,profile){
  const terms=profile.keywords.map(x=>x.toLowerCase());
  return jobs.map(job=>({id:job.id,score:terms.reduce((sum,term)=>sum+(String(job.title+' '+job.description).toLowerCase().includes(term)?1:0),0)})).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).map(x=>x.id);
}
// Relevance: 0 irrelevant, 1 plausible but weak/uncertain, 2 relevant, 3 strongly relevant.
// Require the whole pool to be judged so the ideal DCG is not estimated from a biased subset.
export function metrics(order,labels,poolIds,k=10){
  if(poolIds.some(id=>!Number.isInteger(labels[id])||labels[id]<0||labels[id]>3))return {state:'pending_human_labels',precisionAt10:null,ndcgAt10:null};
  const top=order.slice(0,k),dcg=grades=>grades.reduce((sum,g,i)=>sum+(2**g-1)/Math.log2(i+2),0);
  const ideal=dcg(poolIds.map(id=>labels[id]).sort((a,b)=>b-a).slice(0,k));
  return {state:'complete',precisionAt10:top.filter(id=>labels[id]>=2).length/k,ndcgAt10:ideal?dcg(top.map(id=>labels[id]))/ideal:null,returned:top.length};
}
