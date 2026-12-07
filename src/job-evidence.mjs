export function decodeEntities(value='') {
  let text=String(value);
  const named={lt:'<',gt:'>',quot:'"',apos:"'",amp:'&',nbsp:' ',mdash:' - ',ndash:' - ',bull:'•',rsquo:"'",lsquo:"'",rdquo:'"',ldquo:'"',pound:'£',euro:'€'};
  for(let i=0;i<3;i++)text=text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(whole,code)=>{
    if(code[0]==='#'){const n=code[1].toLowerCase()==='x'?parseInt(code.slice(2),16):Number(code.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):'';}
    return named[code.toLowerCase()]??whole;
  });
  return text.replace(/[\u2013\u2014]/g,' - ');
}
export function repairRequirementBoundaries(value='') {
  // Repair only recognizable glued requirement starts, retaining original wording.
  return String(value).replace(/(a plus|preferred|\))(?=(?:Proficiency|Proven ability|Strong communication|Experience managing)\b)/g,'$1\n');
}
export function postingText(value='') {
  return decodeEntities(value)
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
    .replace(/<br\s*\/?\s*>/gi,'\n')
    .replace(/<li\b[^>]*>/gi,'\n• ')
    .replace(/<\/(?:p|div|h[1-6]|section|ul|ol|table)>/gi,'\n\n')
    .replace(/<\/(?:li|tr)>/gi,'\n')
    .replace(/<[^>]*>/g,'')
    .replace(/[\t\u00a0 ]+/g,' ')
    .replace(/ *\n */g,'\n').replace(/\n{3,}/g,'\n\n')
    .replace(/(^|\n)•[ \t]*\n+[ \t]*(?=[^\s•])/g,'$1• ')
    .replace(/(•[^\n]+)\n{2,}(?=•)/g,'$1\n').trim();
}
export function extractSalary(text,structured=null) {
  if(structured && Number.isFinite(structured.min)&&Number.isFinite(structured.max)&&structured.min>0&&structured.max>=structured.min){
    const label=`${structured.currency||''} ${structured.min.toLocaleString('en-US')} to ${structured.max.toLocaleString('en-US')} ${structured.interval||''}`.trim();
    return {salary:label,salaryEvidence:[{label,text:label,source:'Employer salary field'}]};
  }
  const normalized=decodeEntities(text);
  const money='(?:US\\$|CA\\$|R\\$|USD\\s*|CAD\\s*|AUD\\s*|GBP\\s*|EUR\\s*|[$£€])\\s*\\d(?:[\\d.,]*\\d)?\\s*[kK]?';
  const range=new RegExp(`(${money})\\s*(?:-|to|through)\\s*((?:(?:US\\$|CA\\$|R\\$|USD|CAD|AUD|GBP|EUR|[$£€])\\s*)?\\d(?:[\\d.,]*\\d)?\\s*[kK]?)`,'gi');
  const evidence=[];
  for(const match of normalized.matchAll(range)){
    const start=Math.max(0,match.index-170);
    let end=normalized.indexOf('\n',match.index+match[0].length);if(end<0||end>match.index+match[0].length+150)end=match.index+match[0].length+150;
    const context=normalized.slice(start,end).trim();
    if(!/salary|compensation|pay\b|wage|annual|hourly|per hour|per year|base\b|OTE|on.target earnings/i.test(context))continue;
    if(/(?:sign.on|signing|referral|relocation) bonus/i.test(context)&&!/base (?:salary|pay)|annual salary/i.test(context))continue;
    const tail=normalized.slice(match.index+match[0].length,match.index+match[0].length+55);
    const currency=tail.match(/^\s*(USD|CAD|AUD|GBP|EUR|MXN|BRL)\b/i)?.[1]||'';
    const unit=context.match(/per\s+(?:hour|year|month)|\/(?:hr|hour|yr|year)|hourly|annually|annual|monthly/i)?.[0]||'';
    const label=`${match[1].trim()} to ${match[2].trim()}${currency?' '+currency:''}${unit?' ('+unit+')':''}`;
    if(!evidence.some(e=>e.label===label))evidence.push({label,text:context,source:'Job description'});
    if(evidence.length===8)break;
  }
  if(!evidence.length){
    for(const match of normalized.matchAll(new RegExp(money,'gi'))){
      const before=normalized.slice(Math.max(0,match.index-100),match.index);
      const after=normalized.slice(match.index+match[0].length,match.index+match[0].length+70);
      if(!/(?:base (?:salary|pay)|hourly (?:rate|pay)|pay rate|salary|starting pay|wage)[^.!?]{0,65}$/i.test(before))continue;
      if(/bonus|stipend|allowance|relocation/i.test(before.slice(-60)))continue;
      const suffix=after.match(/^\s*(?:(?:USD|CAD|AUD|GBP|EUR|MXN|BRL)\s*)?(?:per\s+(?:hour|year|month)|\/(?:hr|hour|yr|year)|annually|hourly|monthly)?/i)?.[0]?.trim()||'';
      const label=match[0].trim()+(suffix?' '+suffix:'');
      evidence.push({label,text:(before+match[0]+after).trim(),source:'Job description'});break;
    }
  }
  return {salary:evidence.length?`${evidence[0].label}${evidence.length>1?' + additional ranges':''}`:null,salaryEvidence:evidence};
}
export function extractExperience(text){
  const results=[];
  const numbers={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,fifteen:15,twenty:20};
  const numeral='(?:\\d{1,2}|'+Object.keys(numbers).join('|')+')';
  const regex=new RegExp('\\b('+numeral+')(?:\\s*(?:-|to)\\s*('+numeral+'))?\\s*(\\+|or more|or greater)?\\s*years?[\\t ]+(?:of[\\t ]+)?[^\\n.!?]{0,140}?\\bexperience\\b','gi');
  const normalized=decodeEntities(text);
  for(const match of normalized.matchAll(regex)){
    const number=value=>numbers[value.toLowerCase()]??Number(value);
    const min=number(match[1]),max=match[2]?number(match[2]):null;
    if(min>50||max!==null&&max<min)continue;
    const start=Math.max(normalized.lastIndexOf('\n',match.index)+1,match.index-60);
    let end=normalized.indexOf('\n',match.index+match[0].length);if(end<0||end>match.index+match[0].length+160)end=match.index+match[0].length+160;
    const evidence=normalized.slice(start,end).trim();
    const preferred=/preferred|ideally|nice to have|a plus/i.test(evidence);
    results.push({min,max,preferred,text:evidence,label:`${min}${max!==null?' to '+max+(match[3]?'+':''):match[3]?'+':''} years${preferred?' (preferred)':''}`});
    if(results.length===6)break;
  }
  return results;
}
export function experienceComparison(requirements,years){
  if(!requirements?.length)return {status:'unknown',text:'Experience: no numeric years-of-experience requirement identified in the posting.'};
  const stated=requirements.map(x=>x.label).join('; ');
  if(years===null||years===undefined||years==='')return {status:'unreviewed',text:`JD experience: ${stated}. Add your reviewed years of experience to compare.`};
  const n=Number(years);if(!Number.isFinite(n)||n<0||n>60)return {status:'unreviewed',text:`JD experience: ${stated}. Your experience has not been confirmed.`};
  // Alternatives and specialized experience cannot be reduced to one eligibility decision.
  if(requirements.length>1)return {status:'review',text:`Your total experience: ${n} years. JD states ${stated}. Review the quoted requirements for alternatives and relevant experience.`};
  const req=requirements[0];
  return {status:n<req.min?'gap':'review',text:`Your total experience: ${n} years. JD states ${stated}. ${n<req.min?`${req.min-n} years below the stated figure.`:'Total years meet the stated lower figure; relevant experience still needs review.'}`};
}
