// Shared, testable interpretation of plain posting text. Never inject source HTML.
export function postingBlocks(value) {
  const blocks=[];
  for(const paragraph of String(value||'').replace(/\r\n?/g,'\n').split(/\n\s*\n/)){
    let list=null;
    for(const raw of paragraph.split('\n')){
      const line=raw.trim();if(!line)continue;
      if(/^\u2022\s*/u.test(line)){
        if(!list){list={type:'list',items:[]};blocks.push(list);}
        list.items.push(line.replace(/^\u2022\s*/u,''));
      }else{
        list=null;
        const heading=line.length<85&&!/[.!?]$/.test(line)&&(/^(?:about|what|who|why|your|our|requirements|qualifications|responsibilities|benefits|compensation|preferred|minimum|you|we|the opportunity)\b/i.test(line)||/:$/.test(line));
        blocks.push({type:heading?'heading':'paragraph',text:line});
      }
    }
  }
  return blocks;
}
export function sponsorshipLabel(job){
  if(job.sponsorship==='no')return 'No sponsorship stated in JD';
  if(job.sponsorship==='yes')return 'Sponsorship stated in JD';
  if(job.h1bHistory?.status==='related_history')return 'Similar-role LCA filings found';
  if(job.h1bHistory?.status==='employer_only')return 'Employer LCA filing history found';
  if(['no_employer_match','no_related_match'].includes(job.h1bHistory?.status))return 'No matching history in checked data';
  return 'H-1B history not checked';
}
