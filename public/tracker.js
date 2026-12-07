export const applicationStatuses = ['Saved','Applied','Interviewing','Offer','Rejected'];
export const isExternalJob = job => job?.sourceType === 'external';
export const catalogJobIds = records => [...records.values()].filter(row=>!isExternalJob(row.job)).map(row=>row.job.id);

export function createExternalRecord(input, records = new Map()) {
  const title=String(input.title||'').trim(),company=String(input.company||'').trim();
  if(!title||title.length>200||!company||company.length>100)throw new Error('Enter a job title (up to 200 characters) and company (up to 100).');
  let url;
  try{url=new URL(String(input.url||'').trim());}catch{throw new Error('Enter a complete HTTPS job link.');}
  if(url.protocol!=='https:'||url.username||url.password||url.href.length>2000)throw new Error('Use an HTTPS job link without embedded credentials (up to 2,000 characters).');
  url.hash='';
  if([...records.values()].some(row=>row.job.applicationUrl?.split('#')[0]===url.href))throw new Error('This link is already in your tracker. Edit the existing entry instead.');
  const status=input.status||'Saved',notes=String(input.notes||'').trim();
  if(!applicationStatuses.includes(status)||notes.length>3000)throw new Error('Choose a valid status and keep notes within 3,000 characters.');
  return {job:{id:'external:'+crypto.randomUUID(),title,company,applicationUrl:url.href,sourceType:'external',status:'unverified',addedAt:new Date().toISOString()},status,notes};
}
