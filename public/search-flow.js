// Show local retrieval before waiting for optional model reranking.
export async function progressiveMatches(post,request,onResult,isCurrent=()=>true){
  const baseline=await post('/api/matches',{...request,ranking:'baseline'});
  if(!isCurrent())return;
  await onResult(baseline,request.ranking==='ai'?'preview':'complete');
  if(request.ranking!=='ai'||!isCurrent())return;
  try{
    const result=await post('/api/matches',request);
    if(isCurrent())await onResult(result,'complete');
  }catch(error){
    if(isCurrent())await onResult({...baseline,ranking:{mode:'baseline',message:'AI ordering could not finish: '+error.message+'. Local results remain available.'}},'complete');
  }
}

export async function checkEmployerQueue(employers,check,onResult,isCurrent=()=>true){
  const queue=[...employers];let completed=0,failed=0;
  async function worker(){
    while(queue.length&&isCurrent()){
      const job=queue.shift();
      try{const result=await check(job);completed++;await onResult(job,result,{completed,failed});}
      catch(error){failed++;await onResult(job,null,{completed,failed,error});}
    }
  }
  await Promise.all([worker(),worker()]);
  return {completed,failed};
}
