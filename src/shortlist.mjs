import {createHash} from 'node:crypto';
export function createShortlistRanker(ai){
  const cache=new Map(),pending=new Map();
  return async function rerank(jobs,profile){
    const candidates=jobs.slice(0,10);
    if(candidates.length<2)return {jobs,ranking:{mode:'baseline',reviewedCount:0,message:'Fewer than two related jobs; AI ordering is unnecessary.'}};
    const reviewed={confirmed:true};
    for(const key of ['reviewedText','skills','roles','workExperience','educationDetails','educationLevel','yearsExperience'])reviewed[key]=profile[key];
    const key=createHash('sha256').update(JSON.stringify({reviewed,candidates:candidates.map(j=>[j.id,j.title,j.description])})).digest('hex');
    for(const [id,entry] of cache)if(Date.now()-entry.time>3600000)cache.delete(id);
    let result=cache.get(key)?.result;const cached=Boolean(result);
    if(!result){
      if(!pending.has(key))pending.set(key,ai.rerank(candidates,reviewed));
      try{result=await pending.get(key);}finally{pending.delete(key);}
      if(cache.size>=20)cache.delete(cache.keys().next().value);cache.set(key,{result,time:Date.now()});
    }
    const byId=new Map(candidates.map(j=>[j.id,j]));
    const ranked=result.rankings.map((row,index)=>({...byId.get(row.id),aiRank:{...row,position:index+1,model:result.model,createdAt:result.createdAt}}));
    return {jobs:[...ranked,...jobs.slice(candidates.length)],ranking:{mode:'ai',reviewedCount:candidates.length,candidateTotal:jobs.length,cached,model:result.model,createdAt:result.createdAt,message:`AI ordered the first ${candidates.length} related candidates. Remaining results keep the baseline order. AI reads up to 9,000 characters per posting; this is not a full-catalog AI ranking.`}};
  };
}
