export function matchFailure(message=''){
  if(/credits|spending limit/i.test(message))return {title:'OpenRouter credits or spending limit reached',pause:true};
  if(/request limit|rate limit/i.test(message))return {title:'AI request limit reached',pause:true};
  if(/key|permissions|denied|configured model/i.test(message))return {title:'AI connection needs attention',pause:true};
  if(/timed out|unable to reach|unavailable \(HTTP/i.test(message))return {title:'AI connection failed or timed out',pause:true};
  if(/incomplete|skipped|evidence could not be verified|invalid format|could not finish|no readable/i.test(message))return {title:'AI returned an incomplete or invalid result',pause:false};
  return {title:'Qualification check failed',pause:true};
}
