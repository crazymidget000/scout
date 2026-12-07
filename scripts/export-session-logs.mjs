// Local-only export of visible conversation text. Never export reasoning or tool payloads.
import {readFile,writeFile,readdir,mkdir} from 'node:fs/promises';
import {homedir} from 'node:os';
import path from 'node:path';
const root=path.join(homedir(),'.codex','sessions'),workspace=process.cwd();
const normalize=value=>path.resolve(value).replaceAll('\\','/').toLowerCase();
const dateFormat=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'});
const timeFormat=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'});
const local=ms=>dateFormat.format(new Date(ms))+' '+timeFormat.format(new Date(ms))+' America/New_York';
const redact=text=>text.replace(/\bsk-[A-Za-z0-9_-]{12,}/g,'[API KEY REDACTED]').replace(/\bBearer\s+[A-Za-z0-9._-]{12,}/gi,'Bearer [REDACTED]').replace(/((?:OPENROUTER_API_KEY|OPENAI_API_KEY)\s*[:=]\s*)[^\s"'<>`,;]+/g,'$1[REDACTED]');
const contextOnly=text=>!text.replace(/<(environment_context|external_ide_context)>[\s\S]*?<\/\1>/g,'').trim()||/^# AGENTS\.md instructions/.test(text);
async function walk(folder){const entries=await readdir(folder,{withFileTypes:true});return (await Promise.all(entries.map(entry=>entry.isDirectory()?walk(path.join(folder,entry.name)):[path.join(folder,entry.name)]))).flat();}
const exportedAt=new Date().toISOString(),out=path.join(workspace,'session_logs','export-'+exportedAt.replace(/[:.]/g,'-'));
await mkdir(out,{recursive:true});
const sessions=[],allActivity=[];
for(const file of (await walk(root)).filter(file=>file.endsWith('.jsonl')).sort()){
  const rows=(await readFile(file,'utf8')).split('\n').filter(Boolean).flatMap(line=>{try{return [JSON.parse(line)];}catch{return [];}});
  const meta=rows.find(row=>row.type==='session_meta')?.payload;
  if(!meta?.cwd||normalize(meta.cwd)!==normalize(workspace))continue;
  const seen=new Set(),messages=[];
  for(const row of rows){
    const p=row.payload;
    if(row.type!=='response_item'||p?.type!=='message'||!['user','assistant'].includes(p.role))continue;
    if(p.role==='assistant'&&(!['commentary','final_answer','final'].includes(p.phase||p.channel)))continue;
    if(p.id&&seen.has(p.id))continue;if(p.id)seen.add(p.id);
    const text=(p.content||[]).map(part=>['input_text','output_text'].includes(part.type)?part.text||'':part.type==='input_image'?'[Image attachment: image bytes are not included in this text export.]':'').filter(Boolean).join('\n\n');
    if(!text.trim())continue;
    const ms=Date.parse(row.timestamp);if(!Number.isFinite(ms))continue;
    const contextual=p.role==='user'&&contextOnly(text);
    messages.push({ms,role:p.role,phase:p.phase,contextual,text:redact(text)});
    if(!contextual)allActivity.push({ms,session:path.basename(file,'.jsonl')});
  }
  if(!messages.length)continue;
  const filename='Scout_'+dateFormat.format(new Date(messages[0].ms))+'_'+path.basename(file,'.jsonl').split('-').slice(-1)[0]+'.txt';
  const header=['SCOUT - AVAILABLE LOCAL CONVERSATION TEXT','Source: '+path.basename(file),'Exported at: '+exportedAt,'Timezone: America/New_York (original UTC log timestamps are included).','Scope: stored user text and assistant updates/final answers for this project.','Excludes system/developer instructions, private reasoning, tool calls/results and image bytes.','User-supplied IDE/environment context is retained and marked, but excluded from timing.','Common API-key patterns are redacted. Review this file before uploading; other personal information may remain.','This is a snapshot of available local records, not a guarantee of all historical chats or branches.',''];
  const body=messages.map((message,i)=>['='.repeat(72),`Message ${i+1} | ${local(message.ms)} | UTC ${new Date(message.ms).toISOString()}`,message.role==='user'?'USER':message.phase==='commentary'?'ASSISTANT UPDATE':'ASSISTANT',message.contextual?'[Session context; excluded from timing estimates.]':'',message.text,''].filter(Boolean).join('\n')).join('\n\n');
  await writeFile(path.join(out,filename),header.join('\n')+'\n'+body+'\n','utf8');
  sessions.push({filename,source:path.basename(file),messages:messages.length,first:local(messages[0].ms),last:local(messages.at(-1).ms)});
}
allActivity.sort((a,b)=>a.ms-b.ms);
const days=new Map();for(const event of allActivity){const date=dateFormat.format(new Date(event.ms));if(!days.has(date))days.set(date,[]);days.get(date).push(event);}
const daily=[];
for(const [date,events] of days){
  const windows=[];let start=events[0].ms,end=start;
  for(const event of events.slice(1)){if(event.ms-end>30*60000){windows.push({start,end});start=event.ms;}end=event.ms;}windows.push({start,end});
  daily.push({date,first:local(events[0].ms),last:local(events.at(-1).ms),windowSpanMinutes:Math.round(windows.reduce((n,w)=>n+w.end-w.start,0)/60000),windows:windows.map(w=>({start:local(w.start),end:local(w.end),elapsedMinutes:Math.round((w.end-w.start)/60000)})),sessionFiles:sessions.filter(s=>events.some(e=>s.source===e.session+'.jsonl')).map(s=>s.filename)});
}
const timing=['SCOUT - TIMESHEET TIMING REFERENCE','Timezone: America/New_York','Generated from available visible-message log timestamps, not a presence or active-work timer.','Method: sort all visible messages across matching sessions; split by local date and gaps longer than 30 minutes; sum elapsed time within each window.','IMPORTANT: these spans include AI waiting and possible interruptions. They omit off-chat work and reading after the last message. Single-message windows contribute zero. They are NOT recommended work minutes or proven effort.','Confirm actual participation and adjust before filling the timesheet. Missing days are not proof of no work.','',...daily.flatMap(day=>[day.date,`  Recorded activity-window spans: ${day.windowSpanMinutes} min (not actual work time)`,...day.windows.map(w=>`  ${w.start} to ${w.end}: ${w.elapsedMinutes} min`),'  Notes/session files: '+day.sessionFiles.join('; '),'']),'UPLOAD/NOTES','Upload the applicable .txt file(s) to the location required by your course. If using Drive, copy a viewer-accessible sharing link for teaching staff into Notes and links. Local file links do not grant the instructor access.','This export is text-only. If the course requires tool traces or original screenshots as part of a full session log, these files alone do not meet that broader requirement.'];
await writeFile(path.join(out,'TIMESHEET_TIMING_REFERENCE.txt'),timing.join('\n')+'\n','utf8');
await writeFile(path.join(out,'export_manifest.json'),JSON.stringify({exportedAt,sessions,daily},null,2)+'\n','utf8');
console.log(JSON.stringify({directory:out,sessions,daily:daily.map(({date,windowSpanMinutes})=>({date,windowSpanMinutes}))},null,2));
