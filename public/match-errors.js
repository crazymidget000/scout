export function matchFailure(error=''){
  const message=typeof error==='string'?error:error.message||'';
  if(error.code==='local_budget'||/local hourly AI request budget/i.test(message))return {title:'Hourly AI budget reached',pause:true};
  if(error.code==='ai_busy'||/Two AI requests are already running/i.test(message))return {title:'AI checks are busy',pause:true};
  if(/credits|spending limit/i.test(message))return {title:'OpenRouter credits or spending limit reached',pause:true};
  if(/request limit|rate limit/i.test(message))return {title:'AI request limit reached',pause:true};
  if(/key|permissions|denied|configured model/i.test(message))return {title:'AI connection needs attention',pause:true};
  if(/timed out|unable to reach|unavailable \(HTTP/i.test(message))return {title:'AI connection failed or timed out',pause:true};
  if(/incomplete|skipped|evidence could not be verified|invalid format|could not finish|no readable/i.test(message))return {title:'AI returned an incomplete or invalid result',pause:false};
  if(/no longer in the current catalog|Job not found/i.test(message))return {title:'Posting is no longer available for AI checks',pause:false};
  return {title:'Qualification check failed',pause:true};
}
export function failedCheck(error,state='error',now=Date.now()){
  return {state,score:null,message:error.message||String(error),code:error.code||'ai_error',retryAt:Number.isFinite(error.retryAfterSeconds)&&error.retryAfterSeconds>0?now+error.retryAfterSeconds*1000:null};
}
export function scoreLabel(result,{configured=false,open=true}={}){
  if(result?.score!=null)return result.score+'%';
  if(result?.state==='paused')return 'Paused';
  if(result?.state==='error')return 'Retry';
  if(result)return 'Unscored';
  return configured&&open?'Checking':'Unscored';
}
