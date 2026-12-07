import {mkdir,readFile,writeFile,rename} from 'node:fs/promises';
import {dirname} from 'node:path';
import {randomUUID} from 'node:crypto';
import {rankJobs} from './matching.mjs';

export const frequencies={daily:86400000,every3days:259200000,weekly:604800000};
export class SubscriptionError extends Error {constructor(message,status=400){super(message);this.status=status;}}
export function createMailer({key=process.env.RESEND_API_KEY,from=process.env.SCOUT_EMAIL_FROM,fetchImpl=fetch}={}){
  return {configured:Boolean(key&&from),async send(payload,idempotencyKey){
    if(!key||!from)throw new SubscriptionError('Email delivery is not configured. Set RESEND_API_KEY and SCOUT_EMAIL_FROM locally.',503);
    let response;
    try{response=await fetchImpl('https://api.resend.com/emails',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json','Idempotency-Key':idempotencyKey},body:JSON.stringify({from,...payload}),signal:AbortSignal.timeout(20000)});}catch{throw new SubscriptionError('Email provider could not be reached. Delivery is unconfirmed; the same send will be retried safely.',502);}
    if(!response.ok)throw new SubscriptionError(`Email provider rejected the request (HTTP ${response.status}). Check sender verification and mail configuration.`,502);
    const result=await response.json();if(!result.id)throw new SubscriptionError('Email provider returned no receipt. Delivery is unconfirmed.',502);
    return {id:result.id};
  }};
}
export function digestJobs(jobs,subscription){
  const sent=new Set(subscription.sentIds||[]);
  return rankJobs(jobs.filter(j=>j.status==='open'&&!sent.has(j.id)),subscription.profile)
    .filter(j=>j.relevance.score!==null&&j.relevance.score>=subscription.minScore).slice(0,10);
}
export function digestPayload(subscription,jobs){
  const entries=jobs.map(j=>`${j.title} — ${j.company}\nMatch: ${j.relevance.score} | ${j.location||'Location unknown'}\n${/^https:\/\//i.test(j.applicationUrl||'')?j.applicationUrl:'Open Scout to view the original posting.'}`);
  return {to:[subscription.email],subject:`Scout: ${jobs.length} new matches at ${subscription.minScore}+ relevance`,text:`Your Scout job digest\n\n${entries.join('\n\n')}\n\nMatch uses AI-reviewed requirements and deterministic weights, as in Discover. It is not hiring probability. Historical H-1B filings do not guarantee sponsorship.\nManage, pause or delete this subscription in your local Scout app under Email updates. Your computer and Scout server must be running for scheduled delivery.`};
}
export function createSubscriptions({catalog,mailer=createMailer(),selectJobs=digestJobs,file=new URL('../.data/subscription.json',import.meta.url),now=Date.now}={}){
  let busy=false;
  const load=async()=>{try{return JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}};
  const save=async value=>{const path=file instanceof URL?fileURL(file):file;await mkdir(dirname(path),{recursive:true});await writeFile(path+'.tmp',JSON.stringify(value),{mode:0o600});await rename(path+'.tmp',path);};
  async function exclusive(fn){if(busy)throw new SubscriptionError('A subscription operation is already running. Try again shortly.',409);busy=true;try{return await fn();}finally{busy=false;}}
  function publicState(s){if(!s)return {configured:mailer.configured,defaultEmail:process.env.SCOUT_EMAIL_TO||'',subscription:null};const {profile,sentIds,pending,...settings}=s;return {configured:mailer.configured,subscription:{...settings,profileRoles:profile.roles,pendingDelivery:Boolean(pending),sentCount:sentIds.length}};}
  async function run(force=false){return exclusive(async()=>{
    const s=await load();if(!s||!s.enabled)return {state:'inactive'};
    if(!force&&now()<Math.max(s.nextDueAt,s.retryAt||0))return {state:'not_due'};
    if(!mailer.configured)throw new SubscriptionError('Email delivery is not configured. Settings are saved, but no email can be sent.',503);
    if(force&&s.lastAttemptAt&&now()-s.lastAttemptAt<60000)throw new SubscriptionError('Wait one minute between send attempts.',429);
    try{
      if(s.pending&&now()-s.pending.createdAt>23*3600000)throw new SubscriptionError('An old send has unconfirmed delivery. Pause this subscription and check the provider receipt before creating a new subscription.',409);
      if(!s.pending){
        const snapshot=await catalog.refresh();const jobs=await selectJobs(snapshot.jobs,s);
        if(!jobs.length){s.nextDueAt=now()+frequencies[s.frequency];s.lastCheckedAt=now();s.error=null;await save(s);return {state:'no_new_matches',count:0};}
        s.pending={key:randomUUID(),createdAt:now(),ids:jobs.map(j=>j.id),payload:digestPayload(s,jobs)};
      }
      s.lastAttemptAt=now();await save(s);
      const receipt=await mailer.send(s.pending.payload,s.pending.key);
      s.sentIds=[...new Set([...s.sentIds,...s.pending.ids])];s.pending=null;s.lastAcceptedAt=now();s.lastReceiptId=receipt.id;s.nextDueAt=now()+frequencies[s.frequency];s.retryAt=null;s.error=null;
      await save(s);return {state:'accepted',receiptId:receipt.id};
    }catch(error){s.error=error instanceof SubscriptionError?error.message:'Could not prepare the digest. Please retry.';s.retryAt=now()+3600000;await save(s);throw error;}
  });}
  return {
    async status(){return publicState(await load());},
    async configure(input){return exclusive(async()=>{
      if(input.consent!==true)throw new SubscriptionError('Consent to local storage of your email and reviewed profile is required.');
      if(typeof input.email!=='string'||input.email.length>254||!/^\S+@[^\s@]+\.[^\s@]+$/.test(input.email)||/[\r\n]/.test(input.email))throw new SubscriptionError('Enter a valid email address.');
      if(!Object.hasOwn(frequencies,input.frequency))throw new SubscriptionError('Choose daily, every three days or weekly.');
      if(!Number.isInteger(input.minScore)||input.minScore<0||input.minScore>100)throw new SubscriptionError('Minimum relevance must be between 0 and 100.');
      if(!input.profile||input.profile.confirmed!==true||typeof input.profile.reviewedText!=='string'||input.profile.reviewedText.length<30)throw new SubscriptionError('Confirm a reviewed profile first.');
      const profile={};for(const key of ['roles','location','reviewedText','workExperience','educationDetails','skills']){const value=input.profile[key]||'';if(typeof value!=='string'||value.length>(['reviewedText','workExperience','educationDetails'].includes(key)?60000:2000))throw new SubscriptionError('Invalid profile field.');profile[key]=value;}
      profile.yearsExperience=input.profile.yearsExperience; if(profile.yearsExperience!=null&&(!Number.isFinite(profile.yearsExperience)||profile.yearsExperience<0||profile.yearsExperience>60))throw new SubscriptionError('Invalid years of experience.');
      profile.educationLevel=input.profile.educationLevel;profile.locationStrict=Boolean(input.profile.locationStrict);profile.hideNoSponsorship=Boolean(input.profile.hideNoSponsorship);
      const old=await load();if(old?.pending)throw new SubscriptionError('A send has unconfirmed delivery. Retry it or pause and inspect the provider before deleting and replacing this subscription.',409);
      const s={email:input.email.trim(),frequency:input.frequency,minScore:input.minScore,profile,enabled:true,createdAt:old?.createdAt||now(),updatedAt:now(),nextDueAt:now()+frequencies[input.frequency],sentIds:old?.email===input.email.trim()?old.sentIds:[],error:null};
      await save(s);return publicState(s);
    });},
    async pause(){return exclusive(async()=>{const s=await load();if(s){s.enabled=false;await save(s);}return publicState(s);});},
    async remove(){return exclusive(async()=>{await save(null);return publicState(null);});},
    async preview(){const s=await load();if(!s)throw new SubscriptionError('Save a subscription first.');const snapshot=await catalog.get();return {jobs:(await selectJobs(snapshot.jobs,s)).map(j=>({id:j.id,title:j.title,company:j.company,score:j.relevance.score})),snapshotOnly:true};},
    run,
    start(){const timer=setInterval(()=>run().catch(()=>{}),60000);timer.unref();run().catch(()=>{});return ()=>clearInterval(timer);}
  };
}
import {fileURLToPath as fileURL} from 'node:url';
