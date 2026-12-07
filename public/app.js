import {progressiveMatches,checkEmployerQueue} from './search-flow.js';
import {applicationStatuses,isExternalJob,catalogJobIds,createExternalRecord} from './tracker.js';
import {splitRoles,roleSuggestions,toggleSuggestedRole} from './role-suggestions.js';
import {matchFailure,failedCheck,scoreLabel} from './match-errors.js';
import {postingBlocks,sponsorshipLabel} from './posting-format.js';
﻿import {getRecord,setRecord,clearWorkspace} from './profile-store.js';
import {extractResume} from './resume.js';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
let profile=null,resumeRecord=null,pendingFile=null,pendingText='',jobs=[],reviewJobs=[],saved=new Map(),dismissed=new Set(),view='discover',page=1,total=0,lastDismissed,requestVersion=0;
const fmt=value=>value?new Date(value).toLocaleString(): 'Not checked yet';
const clean=value=>String(value||'').replace(/[\u2013\u2014]/g,' - ');
const aiReviews=new Map();
let aiConfigured=false;
function profileSignature(){return JSON.stringify(profile&&[profile.reviewedText,profile.workExperience,profile.educationDetails,profile.educationLevel,profile.yearsExperience]);}
async function loadAIStatus(){try{const response=await fetch('/api/health');const data=await response.json();aiConfigured=Boolean(data.ai?.configured);$('ai-status').textContent=aiConfigured?'AI matching is on':'AI is offline. Showing local matches.';$('ai-extract').disabled=!aiConfigured;}catch{$('ai-status').textContent='Could not check AI configuration.';}}
let qualificationEpoch=0;
function qualificationResult(job){const row=aiReviews.get(job.id);return row?.signature===profileSignature()&&row.description===job.description&&row.result.method==='ai-evidence-v1'?row.result:null;}
function aiReviewPanel(job){
  const panel=el('section',undefined,'ai-review'),result=qualificationResult(job);
  if(!result&&job.status!=='open'){panel.append(el('p','Automatic qualification checks are paused until this posting is verified open.','muted'));return panel;}
  if(!result){panel.append(el('p',aiConfigured?'Checking your qualifications...':'AI qualification review is offline.','muted'));return panel;}
  if(['error','paused','no_section'].includes(result.state)){
    panel.append(el('p',result.state==='no_section'?'No score: no recognized requirements':matchFailure(result).title,'muted'),el('p',result.message));
    if(result.state==='paused')panel.append(el('p','This job has no completed check. A pause is not a low match score.','muted'));
    if(result.retryAt)panel.append(el('p','Retry after '+fmt(result.retryAt),'muted'));
    if(result.state!=='no_section'){const retry=el('button','Retry unchecked jobs');retry.type='button';retry.onclick=()=>{if(result.retryAt>Date.now()){message('Please wait until '+fmt(result.retryAt)+' before retrying.');return;}retryUnchecked();};panel.append(retry);}
    return panel;
  }
  const hard=result.checks.filter(c=>c.importance==='required'&&c.status!=='not_hard');
  const priority={gap:0,unknown:1,partial:2,supported:3};
  const highlights=[...hard].sort((x,y)=>priority[x.status]-priority[y.status]).slice(0,2);
  const labels={supported:'Supported',partial:'Partial match',gap:'Potential gap',unknown:'Needs confirmation',not_hard:'Not scored'};
  for(const check of highlights){const line=el('p',undefined,'fit-highlight');line.append(el('span',labels[check.status],'fit-status '+check.status),el('span',clean(check.requirement).replace(/^\s*[\u2022*-]\s*/, '').slice(0,130)));panel.append(line);}
  const details=el('details',undefined,'fit-details');details.append(el('summary','View '+hard.length+' qualification checks'));
  for(const check of result.checks){const row=el('section',undefined,'requirement-row');row.append(el('p',clean(check.requirement),'qualification-text'),el('span',labels[check.status],'badge'),el('p',clean(check.explanation)));for(const quote of check.quotes)row.append(el('p',clean(quote),'quoted-evidence'));details.append(row);}
  details.append(el('p','These checks compare the JD with your reviewed evidence. Missing information is not proof of a gap.','muted'));panel.append(details);return panel;
}
function updateQualificationCards(){
  const current=view==='tracker'?[...saved.values()].map(x=>x.job):jobs;
  for(const card of $('jobs').querySelectorAll('article[data-job-id]')){const job=current.find(j=>j.id===card.dataset.jobId);if(!job)continue;const result=qualificationResult(job);if(!result||card._qualificationResult===result)continue;card._qualificationResult=result;const score=card.querySelector('.score');if(!score)continue;score.classList.toggle('unscored',result.score==null);score.replaceChildren(document.createTextNode(result.score!=null?String(result.score):scoreLabel(result)),el('span','MATCH'));card.querySelector('.ai-review')?.replaceWith(aiReviewPanel(job));}
}
function retryUnchecked(){
  const visible=view==='tracker'?[...saved.values()].map(row=>row.job):reviewJobs;
  for(const job of visible){const result=qualificationResult(job);if(result&&['error','paused'].includes(result.state)&&!(result.retryAt>Date.now()))aiReviews.delete(job.id);}
  message('Retrying unfinished checks. Completed scores are kept.');render();autoCheckQualifications();
}
async function autoCheckQualifications(){
  const epoch=++qualificationEpoch,signature=profileSignature();if(!profile||!aiConfigured||!['discover','tracker'].includes(view))return;
  const visible=view==='tracker'?[...saved.values()].map(x=>x.job):reviewJobs.filter(j=>!dismissed.has(j.id));
  const pending=visible.filter(j=>!isExternalJob(j)&&j.status==='open'&&!qualificationResult(j));
  for(let i=0;i<pending.length;i+=5){
    if(epoch!==qualificationEpoch||signature!==profileSignature())return;
    const batch=pending.slice(i,i+5);
    $('ranking-status').textContent='Checking qualifications '+(i+1)+'-'+Math.min(i+5,pending.length)+' of '+pending.length+' remaining jobs. Completed scores stay visible.';
    try{const response=await post('/api/ai/match',{ids:batch.map(j=>j.id),profile:{...profile,confirmed:true,skills:undefined}});
      if(epoch!==qualificationEpoch||signature!==profileSignature())return;
      for(const result of response.results){const job=batch.find(j=>j.id===result.jobId);if(job)aiReviews.set(job.id,{signature,description:job.description,result:{...result,method:'ai-evidence-v1',...(result.retryAfterSeconds?{retryAt:Date.now()+result.retryAfterSeconds*1000}:{})}});}
      const blocked=response.results.find(result=>['error','paused'].includes(result.state)&&matchFailure(result).pause);
      if(blocked){for(const job of pending.slice(i+5))aiReviews.set(job.id,{signature,description:job.description,result:{...failedCheck(blocked,'paused'),method:'ai-evidence-v1'}});updateQualificationCards();$('ranking-status').textContent='Qualification checks paused: '+matchFailure(blocked).title+'. Use Retry unchecked jobs after resolving the cause.';return;}
    }catch(error){if(epoch!==qualificationEpoch||signature!==profileSignature())return;for(const job of batch)aiReviews.set(job.id,{signature,description:job.description,result:{...failedCheck(error),method:'ai-evidence-v1'}});if(matchFailure(error).pause){for(const job of pending.slice(i+5))aiReviews.set(job.id,{signature,description:job.description,result:{...failedCheck(error,'paused'),method:'ai-evidence-v1'}});updateQualificationCards();$('ranking-status').textContent='Qualification checks paused: '+matchFailure(error).title+'. Completed scores are kept.';return;}}
    updateQualificationCards();
  }
  if(view==='discover'&&epoch===qualificationEpoch&&pending.length){await refresh(null,false);}
}
function message(text){$('message').textContent=text;}
async function post(path,data){const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const result=await response.json();if(!response.ok)throw Object.assign(new Error(result.error||'Request failed. Please try again.'),{code:result.code,retryAfterSeconds:result.retryAfterSeconds,status:response.status});return result;}
async function persistTracker(){try{await setRecord('tracker',[...saved]);await setRecord('dismissed',[...dismissed]);}catch{message('Changes could not be saved to browser storage.');}}
function setView(next){qualificationEpoch++;view=next;$('external-entry').hidden=view!=='tracker';$('profile').closest('aside').hidden=view==='tracker';$('discovery-page').classList.toggle('tracker-view',view==='tracker');$('check-page-history').hidden=view==='tracker';$('coverage-summary').hidden=view==='tracker';$('ranking-status').hidden=view==='tracker';for(const name of ['discover','tracker','resume','sources'])$(name).setAttribute('aria-pressed',String(view===name));$('resume-page').hidden=view!=='resume';$('sources-page').hidden=view!=='sources';$('discovery-page').hidden=!['discover','tracker'].includes(view);message('');if(view==='sources')loadSources();if(view==='discover'&&!profile){$('jobs').replaceChildren(el('p','Upload and review your resume first, then Scout can rank live jobs for you.'));$('pagination').hidden=true;}else render();}
function applyProfile(){if(!profile)return;for(const key of ['roles','location'])$(key).value=profile[key]||'';$('experience').value=profile.yearsExperience??'';$('education').value=profile.educationLevel||'unknown';renderRoleSuggestions();$('strict').checked=Boolean(profile.locationStrict);$('hide').checked=Boolean(profile.hideNoSponsorship);$('profile-summary').textContent=`Using your reviewed resume profile. Last confirmed ${fmt(profile.reviewedAt)}.`;$('current-resume').textContent=`Saved PDF: ${resumeRecord?.file?.name||'Resume'} | Reviewed ${fmt(profile.reviewedAt)}`;$('download-resume').hidden=!resumeRecord?.file;$('review-saved').hidden=!resumeRecord?.file;}
function safeLink(url,label){try{const parsed=new URL(url);if(parsed.protocol!=='https:')return null;const a=el('a',label,'application-link');a.href=parsed.href;a.target='_blank';a.rel='noopener noreferrer';return a;}catch{return null;}}
function render(){
  if(!['discover','tracker'].includes(view))return;
  $('count').textContent=saved.size;$('view-title').textContent=view==='tracker'?'Your application tracker':'Recommended for you';
  $('jobs').replaceChildren();
  const shown=view==='tracker'?[...saved.values()].map(x=>({...x.job,applicationStatus:x.status,notes:x.notes})):jobs.filter(j=>!dismissed.has(j.id));
  $('result-count').textContent=view==='tracker'?`${shown.length} tracked roles`:`${total.toLocaleString()} matching openings | Page ${page} | ${shown.length} shown after dismissals`;
  $('pagination').hidden=view==='tracker'||!profile||total===0;$('page-label').textContent=`Page ${page} of ${Math.max(1,Math.ceil(total/25))}`;$('previous').disabled=page<=1;$('next').disabled=page*25>=total;
  if(!shown.length)$('jobs').append(el('p',view==='tracker'?'Save a role from Discover or add a job from another site to start your tracker.':profile?'No visible matches on this page. Try other filters or the next page.':'Upload and review a resume to start matching.'));
  for(const job of shown){
    if(isExternalJob(job)){renderExternalJob(job);continue;}
    const card=el('article',undefined,'job'),top=el('div',undefined,'job-top'),title=el('div');
    card.dataset.jobId=job.id;
    title.append(el('p',clean(job.company),'company'),el('h3',clean(job.title)));
    const match=qualificationResult(job);const score=el('div',match?.score!=null?String(match.score):scoreLabel(match,{configured:aiConfigured,open:job.status==='open'}),'score');score.classList.toggle('unscored',match?.score==null);score.append(el('span','MATCH'));score.title='Match against recognized JD requirements';const identity=el('div',undefined,'employer-identity'),avatar=el('div',undefined,'employer-avatar');
    avatar.append(el('span',job.company.split(/\s+/).map(w=>w[0]).slice(0,2).join('').toUpperCase()));
    const logo=el('img');logo.alt='';logo.loading='lazy';logo.src='/logos/'+job.sourceId.split(':')[1]+'.img';logo.onload=()=>avatar.classList.add('has-logo');logo.onerror=()=>logo.remove();avatar.append(logo);identity.append(avatar,title);top.append(identity,score);
    const meta=el('div',undefined,'meta');meta.append(el('span',clean(job.location).length>95?clean(job.location).slice(0,92)+'...':clean(job.location)||'Location not listed','badge'),el('span',clean(job.salary)||'Salary unknown','badge'),el('span',sponsorshipLabel(job),`badge ${job.sponsorship}`));
    if(job.status!=='open')meta.append(el('span',job.status==='closed'?'Closed on source':'Status unverified','badge unknown'));
    const evidence=el('div',undefined,'evidence');
    
    evidence.append(aiReviewPanel(job));
    if(job.salaryEvidence?.length){const pay=el('details',undefined,'pay-details');pay.append(el('summary','Salary details and source'));for(const item of job.salaryEvidence)pay.append(el('p',clean(item.label)+' | '+item.source),el('p',clean(item.text),'quoted-evidence'));evidence.append(pay);}
    
    if(job.h1bHistory){
      const h=job.h1bHistory,history=el('details',undefined,'history-details');
      history.append(el('summary',h.status==='related_history'?'Similar-role filing evidence':h.status==='unavailable'?'Check filing history':'Filing history review'),el('p',h.text));
      if(h.period)history.append(el('p','Coverage: '+h.period+' | Checked: '+fmt(h.importedAt)));
      for(const row of h.records||[]){
        const record=el('div',undefined,'history-record');
        record.append(el('p',row.employer+' | '+row.title),el('p',row.count+' indexed filings | Status: '+row.status,'muted'));
        for(const example of row.examples||[]){const line=el('p',example.location+' | Submitted '+example.submitDate+' ');const link=safeLink(example.detailUrl,example.caseId);if(link)line.append(link);record.append(line);}
        if(!row.examples?.length)record.append(el('p','Case IDs: '+row.exampleCases.join(', '),'muted'));
        history.append(record);
      }
      history.append(el('p',h.notice,'muted'));
      if(h.sourceName?.startsWith('h1bdata'))history.append(el('p','This index does not show visa class or decision status in its search table.','muted'));
      const source=safeLink(h.sourceUrl,h.sourceName||'View source data');if(source)history.append(source);
      const check=el('button',h.status==='unavailable'?'Check h1bdata.info':'Recheck h1bdata.info');
      check.onclick=async()=>{check.disabled=true;check.textContent='Checking employer history...';try{const result=await post('/api/h1b-check',{jobId:job.id});job.h1bHistory=result.history;for(const match of jobs)if(match.id===job.id)match.h1bHistory=result.history;if(saved.has(job.id)){saved.get(job.id).job.h1bHistory=result.history;await persistTracker();}render();}catch(error){message(error.message);check.disabled=false;check.textContent='Try history check again';}};
      history.append(check);evidence.append(history);
    }
    if(job.sponsorshipEvidence)evidence.append(el('p',`Sponsorship evidence: ${clean(job.sponsorshipEvidence)}`));
    const description=el('details',undefined,'job-description');description.append(el('summary','Read posting text'));
    const body=el('div',undefined,'posting-body');
    for(const block of postingBlocks(clean(job.description))){
      if(block.type==='list'){const list=el('ul');for(const item of block.items)list.append(el('li',item));body.append(list);}
      else body.append(el(block.type==='heading'?'h4':'p',block.text));
    }
    if(job.descriptionTruncated)body.append(el('p','Long description shortened here. Read the full employer posting using the application link.','muted'));description.append(body);
    const actions=el('div',undefined,'actions');
    if(job.status!=='closed'){const link=safeLink(job.applicationUrl,'Apply on employer site');if(link)actions.append(link);}
    if(saved.has(job.id)){
      const select=el('select');select.setAttribute('aria-label',`Application status for ${job.title}`);for(const s of ['Saved','Applied','Interviewing','Offer','Rejected']){const option=el('option',s);option.value=s;select.append(option);}select.value=saved.get(job.id).status;select.onchange=()=>{saved.get(job.id).status=select.value;persistTracker();};actions.append(select);
      const remove=el('button','Remove from tracker');remove.onclick=()=>{saved.delete(job.id);persistTracker();render();};actions.append(remove);
    }else{const save=el('button','Save role','primary');save.onclick=()=>{saved.set(job.id,{job,status:'Saved',notes:''});persistTracker();render();};actions.append(save);}
    if(view==='discover'){const dismiss=el('button','Dismiss');dismiss.onclick=()=>{dismissed.add(job.id);lastDismissed=job.id;$('undo').hidden=false;persistTracker();render();};actions.append(dismiss);}
    card.append(top,meta,evidence,description,el('p',`Last checked: ${fmt(job.checkedAt)} | Posting date: ${job.postedAt?fmt(job.postedAt):'Not supplied'} | ${job.sourceType==='greenhouse'?'Greenhouse':job.sourceType==='ashby'?'Ashby':'Lever'}`,'muted'),actions);
    if(view==='tracker'){const label=el('label','Your notes');const notes=el('textarea');notes.rows=2;notes.maxLength=3000;notes.value=job.notes||'';notes.setAttribute('aria-label',`Notes for ${job.title}`);notes.onchange=()=>{saved.get(job.id).notes=notes.value;persistTracker();};label.append(notes);card.append(label);}
    $('jobs').append(card);
  }
}
function renderRoleSuggestions(){
  const target=$('role-options'),roles=splitRoles($('roles').value);target.replaceChildren();
  const suggestions=roleSuggestions($('roles').value);
  if(!suggestions.length){target.append(el('p','No curated suggestions for this direction yet. Try a field such as AI, data, software, product, marketing, design, operations or healthcare, or enter specific job titles.','muted'));return;}
  for(const suggestion of suggestions){
    const accepted=roles.some(role=>role.toLowerCase()===suggestion.role.toLowerCase());
    const row=el('section',undefined,'role-option');row.append(el('strong',suggestion.role),el('p',suggestion.reason,'muted'));
    const button=el('button',accepted?'Remove role':'Add role');button.type='button';button.setAttribute('aria-label',(accepted?'Remove ':'Add ')+suggestion.role);
    button.onclick=()=>{$('roles').value=toggleSuggestedRole($('roles').value,suggestion.role,!accepted);renderRoleSuggestions();message('Select Find my matches to save and apply your role choices.');};row.append(button);target.append(row);
  }
}
$('roles').addEventListener('input',renderRoleSuggestions);
function renderExternalJob(job){
  const card=el('article',undefined,'job');card.dataset.jobId=job.id;
  card.append(el('p',job.company,'company'),el('h3',job.title),el('p','Added by you | Availability and sponsorship not verified','muted'));
  const link=safeLink(job.applicationUrl,'Open saved job link');if(link)card.append(link);
  const label=el('label','Application status'),select=el('select');select.setAttribute('aria-label','Application status for '+job.title);
  for(const status of applicationStatuses){const option=el('option',status);option.value=status;select.append(option);}select.value=saved.get(job.id).status;
  select.onchange=()=>{saved.get(job.id).status=select.value;persistTracker();};label.append(select);card.append(label);
  const noteLabel=el('label','Your notes'),notes=el('textarea');notes.rows=2;notes.maxLength=3000;notes.value=job.notes||'';notes.setAttribute('aria-label','Notes for '+job.title);
  notes.onchange=()=>{saved.get(job.id).notes=notes.value;persistTracker();};noteLabel.append(notes);card.append(noteLabel);
  card.append(el('p','Added '+fmt(job.addedAt)+' | No automatic AI or source checks','muted'));
  const remove=el('button','Remove from tracker');remove.onclick=()=>{saved.delete(job.id);persistTracker();render();};card.append(remove);$('jobs').append(card);
}
$('external-job').onsubmit=async event=>{
  event.preventDefault();const button=event.currentTarget.querySelector('button');button.disabled=true;
  try{
    const record=createExternalRecord({title:$('external-title').value,company:$('external-company').value,url:$('external-url').value,status:$('external-status').value,notes:$('external-notes').value},saved);
    const next=new Map(saved);next.set(record.job.id,record);await setRecord('tracker',[...next]);saved=next;
    $('external-job').reset();$('external-message').textContent='Job saved in this browser.';render();
  }catch(error){$('external-message').textContent=error.message;}finally{button.disabled=false;}
};
function showCoverage(data){const ok=data.sources.filter(s=>s.status==='ok').length,failed=data.sources.filter(s=>s.status==='error').length;const summary=`${data.total.toLocaleString()} openings across ${ok} connected employer feeds${data.refreshing?' | Refreshing sources in the background; showing the last checked listings.':''}`;$('coverage-summary').textContent=summary;$('source-summary').textContent=summary;const selected=$('company-filter').value;$('company-filter').replaceChildren(el('option','All connected employers'));$('company-filter').firstChild.value='';for(const s of data.sources.filter(s=>s.count>0)){const option=el('option',`${s.company} (${s.count||0})`);option.value=s.id;$('company-filter').append(option);}$('company-filter').value=selected;}
async function refresh(event,runChecks=true){
  qualificationEpoch++;event?.preventDefault();
  if(event)for(const [id,row] of aiReviews)if(['error','paused'].includes(row.result.state)&&!(row.result.retryAt>Date.now()))aiReviews.delete(id);
  if(!profile){setView('resume');message('Upload and review your resume before matching.');return;}
  if(!splitRoles($('roles').value).length){message('Enter at least one desired role before finding matches.');return;}
  const version=++requestVersion;const current=()=>version===requestVersion;
  $('update-matches').disabled=true;message('Finding roles for your profile...');
  const updated={...profile,includeAdjacent:false,roles:$('roles').value.trim(),skills:undefined,location:$('location').value.trim(),educationLevel:$('education').value,yearsExperience:$('experience').value===''?null:Number($('experience').value),locationStrict:$('strict').checked,hideNoSponsorship:$('hide').checked};
  try{
    await progressiveMatches(post,{...updated,confirmed:true,ranking:'baseline',scoreMode:'evidence',page,minRelevance:Number($('min-relevance').value),search:$('search').value,sourceId:$('company-filter').value},async(result,stage)=>{
      profile=updated;resumeRecord={...resumeRecord,profile};jobs=result.jobs;reviewJobs=result.reviewJobs||[];total=result.total;for(const job of jobs)if(job.match)aiReviews.set(job.id,{signature:profileSignature(),description:job.description,result:job.match});
      showCoverage(result.coverage);for(const job of jobs)if(saved.has(job.id))saved.get(job.id).job=job;
      $('ranking-status').textContent=stage==='preview'?'Showing local matches. AI is refining the order...':result.ranking?.mode==='ai'?'AI order ready. Checking qualifications in batches...':result.ranking?.message||'';
      message(result.coverage.sources.length&&result.coverage.sources.every(s=>s.status!=='ok')?'Sources could not be reached. Cached listings may be unverified.':'');
      render();
    },current);
    if(!current())return;
    await setRecord('resume',resumeRecord);
    if(!current())return;
    if(runChecks)autoCheckQualifications();
    // Saving and status reconciliation no longer delay the first results.
    void persistTracker();
  }catch(error){if(current())message(error.message);}
  finally{if(current())$('update-matches').disabled=false;}
}
async function reconcileSaved(){const ids=catalogJobIds(saved);if(!ids.length)return;try{const result=await post('/api/job-status',{ids,roles:profile?.roles,skills:undefined,location:profile?.location,yearsExperience:profile?.yearsExperience,reviewedText:profile?.reviewedText,educationLevel:profile?.educationLevel});for(const item of result.statuses)if(saved.has(item.id))saved.get(item.id).job={...saved.get(item.id).job,...item.job,status:item.status};await persistTracker();}catch{message('Could not recheck saved job status.');}}
async function loadSources(){try{
  const response=await fetch('/api/sources');if(!response.ok)throw new Error('Could not load sources.');const data=await response.json();showCoverage(data);$('source-list').replaceChildren();
  const issues=el('details',undefined,'source-issues'),failed=data.sources.filter(s=>s.status!=='ok');issues.append(el('summary',failed.length+' connections need attention'));
  for(const source of data.sources){const card=el('article',undefined,'source-card');card.append(el('h3',source.company));
    if(source.status==='ok'){card.append(el('p',source.count?source.count+' live openings':'No current openings','muted'));$('source-list').append(card);}
    else{const reason=source.error==='HTTP 404'?'This board address no longer responds.':source.error==='Timed out'?'The employer feed timed out.':'Could not reach this employer feed.';card.append(el('p',reason,'muted'));if(source.count)card.append(el('p',source.count+' cached listings, not freshly verified.','muted'));issues.append(card);}
    const detail=el('details');detail.append(el('summary','Source details'),el('p',(source.error||'Connected')+' | Last checked '+fmt(source.checkedAt),'muted'));const link=safeLink(source.url,'Employer feed');if(link)detail.append(link);card.append(detail);
  }
  if(failed.length)$('source-list').append(issues);
}catch(e){message(e.message);}}
function resetAIExtraction(){
  $('ai-extract-status').textContent='';$('ai-extract-evidence').replaceChildren();$('review-work').value='';$('review-education-details').value='';
}
$('review-saved').onclick=()=>{
  if(!resumeRecord?.file)return;
  pendingFile=resumeRecord.file;resetAIExtraction();
  $('resume-text').value=profile.reviewedText||'';
  $('review-work').value=profile.workExperience||'';$('review-education-details').value=profile.educationDetails||'';
  for(const key of ['roles','location'])$('review-'+key).value=profile[key]||'';
  $('review-experience').value=profile.yearsExperience??'';$('review-education').value=profile.educationLevel||'unknown';
  $('review-confirm').checked=false;$('resume-review').hidden=false;
  $('upload-status').textContent='Review your saved resume. Changes apply only after confirmation.';
};
$('resume-review').addEventListener('input',event=>{if(event.target.id!=='review-confirm')$('review-confirm').checked=false;});
$('ai-extract').onclick=async()=>{
  const button=$('ai-extract'),text=$('resume-text').value,sourceFile=pendingFile;
  button.disabled=true;$('ai-extract-status').textContent='AI is extracting evidence-backed details...';
  try{
    const result=await post('/api/ai/extract',{text});
    if(pendingFile!==sourceFile||$('resume-text').value!==text||$('resume-review').hidden){$('ai-extract-status').textContent='Resume changed while AI was working. The result was discarded.';return;}
    $('review-work').value=result.experience.map(x=>x.value).join('\n\n').slice(0,6000);
    $('review-education-details').value=result.education.map(x=>x.value).join('\n\n').slice(0,6000);
    $('review-confirm').checked=false;
    const details=el('details');details.append(el('summary','Review AI extraction evidence'));
    for(const [label,rows] of [['Experience',result.experience],['Education',result.education]])for(const row of rows)details.append(el('p',label+': '+clean(row.value)),el('p','Resume: '+clean(row.quote),'quoted-evidence'));
    $('ai-extract-evidence').replaceChildren(details);
    $('ai-extract-status').textContent='Draft extracted by '+result.model+'. Review and edit the fields below. Confirm total experience and completed degree yourself.';
  }catch(error){$('ai-extract-status').textContent=error.message;}
  finally{button.disabled=!aiConfigured;}
};
$('resume-file').onchange=async()=>{const file=$('resume-file').files[0];if(!file)return;$('resume-file').disabled=true;$('resume-review').hidden=true;$('upload-status').textContent='Reading PDF locally...';pendingFile=null;resetAIExtraction();try{const result=await extractResume(file,text=>$('upload-status').textContent=text);pendingFile=file;pendingText=result.text;$('resume-text').value=result.text;$('review-roles').value=profile?.roles||'';$('review-location').value=profile?.location||'';$('review-experience').value=profile?.yearsExperience??'';$('review-education').value=profile?.educationLevel||'unknown';$('review-confirm').checked=false;$('resume-review').hidden=false;$('upload-status').textContent=result.needsManual?'This PDF has little readable text. Paste or type your resume text below before confirming.':`${file.name}: ${result.pages} pages read. Review the information before continuing.`;$('resume-text').focus();}catch(e){$('upload-status').textContent=`Could not read this PDF: ${e.message}`;}finally{$('resume-file').disabled=false;}};
$('resume-review').onsubmit=async event=>{event.preventDefault();if(!pendingFile)return;if($('resume-text').value.trim().length<30){$('upload-status').textContent='Add the readable resume text before confirming.';return;}const next={workExperience:$('review-work').value.trim(),educationDetails:$('review-education-details').value.trim(),roles:$('review-roles').value.trim(),location:$('review-location').value.trim(),educationLevel:$('review-education').value,yearsExperience:$('review-experience').value===''?null:Number($('review-experience').value),reviewedText:$('resume-text').value,reviewedAt:new Date().toISOString(),locationStrict:profile?.locationStrict||false,hideNoSponsorship:profile?.hideNoSponsorship||false};try{const record={file:pendingFile,profile:next};await setRecord('resume',record);resumeRecord=record;profile=next;pendingFile=null;$('resume-review').hidden=true;$('resume-file').value='';$('upload-status').textContent='Resume and reviewed profile saved in this browser.';applyProfile();page=1;setView('discover');await refresh();}catch(e){message(`Could not save your reviewed resume: ${e.message}`);}};
$('cancel-review').onclick=()=>{pendingFile=null;$('resume-review').hidden=true;$('resume-file').value='';$('upload-status').textContent='Changes canceled. Your saved profile is unchanged.';};
$('download-resume').onclick=()=>{if(!resumeRecord?.file)return;const url=URL.createObjectURL(resumeRecord.file),a=el('a');a.href=url;a.download=resumeRecord.file.name||'resume.pdf';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);};
$('clear-data').onclick=async()=>{if(!confirm('Delete your saved resume, profile, tracker and dismissals, and the local email subscription including its stored profile?'))return;try{await post('/api/subscription/delete',{});await clearWorkspace();location.reload();}catch(e){message(e.message);}};
$('profile').onsubmit=event=>{page=1;refresh(event);};
$('ranking').onchange=()=>{page=1;message('Select Update matches to apply this order.');};
for(const name of ['discover','tracker','resume','sources'])$(name).onclick=()=>{setView(name);if(name==='tracker')reconcileSaved().then(()=>{render();autoCheckQualifications();});else if(name==='discover')autoCheckQualifications();};
$('check-page-history').onclick=async()=>{
  const button=$('check-page-history');button.disabled=true;
  const version=requestVersion,startingView=view;
  const visible=view==='tracker'?[...saved.values()].map(x=>x.job):jobs.filter(x=>!dismissed.has(x.id));
  const employers=[...new Map(visible.filter(job=>!isExternalJob(job)).map(job=>[job.company,job])).values()];
  const current=()=>version===requestVersion&&view===startingView;
  try{
    button.textContent='Checking filing history...';
    const result=await checkEmployerQueue(employers,job=>post('/api/h1b-check',{jobId:job.id,relatedJobIds:visible.filter(x=>x.company===job.company).map(x=>x.id)}),async(job,response,progress)=>{
      if(!current())return;
      if(response){for(const row of [{jobId:response.jobId,history:response.history},...(response.related||[])]){
        for(const match of jobs)if(match.id===row.jobId)match.h1bHistory=row.history;
        if(saved.has(row.jobId))saved.get(row.jobId).job.h1bHistory=row.history;
      }const expanded=[...$('jobs').querySelectorAll('article[data-job-id] details[open]')].map(detail=>({id:detail.closest('article').dataset.jobId,cls:detail.className}));render();for(const item of expanded)for(const card of $('jobs').querySelectorAll('article[data-job-id]'))if(card.dataset.jobId===item.id)for(const detail of card.querySelectorAll('details'))if(detail.className===item.cls)detail.open=true;}
      button.textContent='Checked '+(progress.completed+progress.failed)+' / '+employers.length+' employers';
    },current);
    if(current()){await persistTracker();message('History checked for '+result.completed+' employers'+(result.failed?'; '+result.failed+' could not be checked.':'.'));}
  }finally{button.disabled=false;button.textContent="Check this page's filing history";}
};
$('previous').onclick=()=>{page=Math.max(1,page-1);refresh();};$('next').onclick=()=>{page++;refresh();};
$('undo').onclick=()=>{dismissed.delete(lastDismissed);$('undo').hidden=true;persistTracker();render();};
$('refresh-sources').onclick=async()=>{const button=$('refresh-sources');button.disabled=true;$('source-summary').textContent='Checking all connected boards. This can take a minute...';try{await post('/api/refresh',{});await loadSources();if(profile){page=1;await refresh();}}catch(e){message(e.message);}finally{button.disabled=false;}};
$('add-source').onsubmit=async e=>{e.preventDefault();const button=e.currentTarget.querySelector('button');button.disabled=true;try{await post('/api/sources',{type:$('source-type').value,slug:$('source-slug').value.trim(),company:$('source-company').value.trim()});$('source-message').textContent='Employer added. Select Refresh live jobs to check its board.';$('add-source').reset();await loadSources();}catch(error){$('source-message').textContent=error.message;}finally{button.disabled=false;}};
async function start(){await loadAIStatus();await loadSubscription();try{resumeRecord=await getRecord('resume');profile=resumeRecord?.profile||null;saved=new Map(await getRecord('tracker')||[]);dismissed=new Set(await getRecord('dismissed')||[]);$('count').textContent=saved.size;applyProfile();setView(profile?'discover':'resume');await loadSources();if(profile)await refresh();}catch(error){message(error.message);setView('resume');message(error.message);}}
function subscriptionStatus(data){const s=data.subscription;$('subscription-send').disabled=!data.configured||!s?.enabled;for(const id of ['subscription-preview','subscription-pause','subscription-delete'])$(id).disabled=!s;
  if(!s&&data.defaultEmail)$('subscription-email').value=data.defaultEmail;
  if(s){$('subscription-email').value=s.email;$('subscription-frequency').value=s.frequency;$('subscription-score').value=s.minScore;}
  $('subscription-status').textContent=(data.configured?'Email service configured. ':'Email service not configured: add RESEND_API_KEY and SCOUT_EMAIL_FROM to .env and restart. ')+(s?(s.enabled?(data.configured?'Enabled. Next check: ':'Saved; awaiting email setup. Scheduled check: ')+fmt(s.nextDueAt)+'. ':'Paused. ')+(s.lastAcceptedAt?'Last accepted by provider: '+fmt(s.lastAcceptedAt)+'. Delivery to inbox is unconfirmed. ':'')+(s.error||''):'No subscription saved.');
}
async function loadSubscription(){try{const response=await fetch('/api/subscription');if(!response.ok)throw new Error('Could not load subscription settings.');subscriptionStatus(await response.json());}catch(error){$('subscription-status').textContent=error.message;}}
$('subscription-form').onsubmit=async event=>{event.preventDefault();if(!profile){$('subscription-status').textContent='Review and save your resume first.';return;}const button=event.currentTarget.querySelector('button');button.disabled=true;try{subscriptionStatus(await post('/api/subscription',{email:$('subscription-email').value.trim(),frequency:$('subscription-frequency').value,minScore:Number($('subscription-score').value),consent:$('subscription-consent').checked,profile:{...profile,confirmed:true}}));}catch(error){$('subscription-status').textContent=error.message;}finally{button.disabled=false;}};
for(const action of ['preview','send','pause','delete'])$('subscription-'+action).onclick=async()=>{const button=$('subscription-'+action);if(action==='delete'&&!confirm('Delete the subscription and its stored profile? This also clears sent-job history.'))return;button.disabled=true;try{const result=await post('/api/subscription/'+action,{});await loadSubscription();$('subscription-preview-results').replaceChildren();if(action==='preview'){const target=$('subscription-preview-results');target.append(el('p',result.jobs.length?'Preview from the current catalog:':'No new jobs meet this threshold.'));for(const job of result.jobs)target.append(el('p',job.score+' - '+job.title+' ? '+job.company));}if(action==='send')$('subscription-status').textContent+=' '+(result.state==='accepted'?'Provider accepted the digest; inbox delivery is not yet confirmed.':result.state==='no_new_matches'?'No new qualifying jobs; no email sent.':'Subscription is inactive.');}catch(error){$('subscription-status').textContent=error.message;}finally{button.disabled=false;}};
start();
