// Import a CSV export of the official DOL LCA disclosure workbook.
// Keeps only employer/role/status aggregates, never applicant or attorney details.
import {createReadStream} from 'node:fs';
import {mkdir,writeFile,rename} from 'node:fs/promises';
import {historySource} from '../src/h1b-history.mjs';
const [path,period]=process.argv.slice(2);
if(!path || !/^FY20\d{2}(?:_Q[1-4])?$/.test(period||'')){console.error('Usage: node scripts/import-h1b.mjs path/to/official-lca-export.csv FY2025');process.exit(1);}
async function* csvRows(path){let field='',row=[],quoted=false,afterQuote=false;
  for await(const chunk of createReadStream(path,{encoding:'utf8'})){
    for(const char of chunk){
      if(quoted){if(char==='"'){quoted=false;afterQuote=true;}else field+=char;continue;}
      if(afterQuote && char==='"'){field+='"';quoted=true;afterQuote=false;continue;}afterQuote=false;
      if(char==='"'&&!field){quoted=true;continue;}
      if(char===','){row.push(field);field='';}else if(char==='\n'){row.push(field.replace(/\r$/,''));yield row;field='';row=[];}else field+=char;
    }
  }
  if(quoted)throw Error('Unterminated quoted CSV field');if(field||row.length){row.push(field);yield row;}
}
let headers,inspected=0,kept=0;const groups=new Map(),seen=new Set();
for await(const row of csvRows(path)){
  if(!headers){headers=row.map(s=>s.replace(/^\uFEFF/,'').trim().toUpperCase());for(const field of ['CASE_NUMBER','CASE_STATUS','VISA_CLASS','EMPLOYER_NAME','JOB_TITLE'])if(!headers.includes(field))throw Error(`Missing official disclosure column: ${field}`);continue;}
  inspected++;const get=name=>(row[headers.indexOf(name)]||'').trim();
  if(get('VISA_CLASS')!=='H-1B')continue;
  const caseNumber=get('CASE_NUMBER');if(!caseNumber||seen.has(caseNumber))continue;seen.add(caseNumber);
  const employer=get('EMPLOYER_NAME'),title=get('JOB_TITLE'),status=get('CASE_STATUS')||'Not supplied',soc=get('SOC_CODE');if(!employer||!title)continue;
  const key=JSON.stringify([employer,title,status,soc]);
  const record=groups.get(key)||{employer,title,status,soc,count:0,exampleCases:[]};record.count++;if(record.exampleCases.length<3)record.exampleCases.push(caseNumber);groups.set(key,record);kept++;
}
if(!kept)throw Error('No qualifying H-1B LCA records found; existing history was not replaced.');
await mkdir('.data',{recursive:true});
const data={period,sourceUrl:historySource,importedAt:new Date().toISOString(),inspected,kept,records:[...groups.values()]};
await writeFile('.data/h1b-history.json.tmp',JSON.stringify(data));await rename('.data/h1b-history.json.tmp','.data/h1b-history.json');
console.log(`Imported ${kept} distinct H-1B LCA cases into ${groups.size} employer/role/status groups (${period}).`);
