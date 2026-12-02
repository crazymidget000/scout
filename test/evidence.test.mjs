import test from 'node:test';
import assert from 'node:assert/strict';
import {extractSalary,extractExperience,experienceComparison,postingText} from '../src/job-evidence.mjs';
import {historyForJob,relatedTitle,employerKey} from '../src/h1b-history.mjs';
import {iconType} from '../src/employers.mjs';
import {mkdtemp,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

test('salary in encoded HTML survives paragraphs, currency and units',()=>{
  const text=postingText('&lt;h3&gt;Canada Annual Pay Range&lt;/h3&gt;&lt;p&gt;$58,000 &mdash; $68,000 CAD&lt;/p&gt;');
  const result=extractSalary(text);assert.match(result.salary,/58,000 to \$68,000 CAD/);assert.match(result.salary,/Annual/i);assert.match(result.salaryEvidence[0].text,/Canada/);
  const multiple=extractSalary('Base salary in New York: $100,000 to $130,000 per year.\nBase salary in Seattle: $90,000 to $120,000 per year.');
  assert.equal(multiple.salaryEvidence.length,2);assert.match(multiple.salary,/additional ranges/);
});
test('salary extraction avoids perks and never assumes an annual unit',()=>{
  assert.equal(extractSalary('We offer a $5,000 referral bonus and $1,000 wellness benefit.').salary,null);
  assert.equal(extractSalary('Salary is competitive.').salary,null);
  assert.match(extractSalary('Hourly rate: $35 per hour').salary,/35 per hour/);
  assert.match(extractSalary('Currency: USD Pay rate: $48.00 per hour').salary,/48.00 per hour/);
  assert.match(extractSalary('Brazil Monthly Pay Range\nR$30.666,67 - R$38.333,33 BRL').salary,/R\$30.666,67 to R\$38.333,33 BRL/);
  assert.equal(extractSalary('Pay range: $70,000 to $90,000').salary.includes('annual'),false);
});
test('experience evidence distinguishes unknown, gap and alternative requirements',()=>{
  const req=extractExperience('Minimum 3-5 years of relevant professional experience in finance.');
  assert.equal(req[0].min,3);assert.equal(req[0].max,5);
  assert.equal(experienceComparison(req,1).status,'gap');
  assert.equal(experienceComparison(req,null).status,'unreviewed');
  assert.equal(experienceComparison(req,5).status,'review');
  assert.equal(experienceComparison(extractExperience('5+ years of experience or 2 years of experience with a PhD.'),4).status,'review');
  assert.equal(extractExperience('Founded 20 years ago.').length,0);
});
test('posting text preserves paragraphs and bullet structure without executable markup',()=>{
  const result=postingText('<h2>Requirements</h2><ul><li>SQL</li><li>Excel</li></ul><p>Benefits</p><script>alert(1)</script><p>Paid leave</p>');
  assert.match(result,/Requirements\n\n• SQL\n• Excel\n\nBenefits/);
  assert.equal(result.includes('<'),false);assert.equal(result.includes('alert'),false);
});
test('history matches exact normalized employers and related titles, not sponsorship eligibility',()=>{
  const job={company:'Example',title:'Senior Financial Analyst',sponsorship:'unknown'};
  assert.equal(historyForJob(job,null).status,'unavailable');
  const data={period:'FY2025',records:[{employer:'Example Inc.',title:'Financial Analyst',status:'Certified',count:2,soc:'13-2051',exampleCases:['I-TEST-1']}]};
  const result=historyForJob(job,data);assert.equal(result.status,'related_history');assert.match(result.text,/remains unknown/);assert.equal(job.sponsorship,'unknown');
  assert.equal(historyForJob({...job,company:'Example Partners'},data).status,'no_employer_match');
  assert.equal(relatedTitle('Software Engineer','Financial Analyst'),false);
  assert.equal(employerKey('Example, Inc.'),'example');
});
test('logo delivery accepts image signatures, not HTML or SVG scripts',()=>{
  assert.equal(iconType(Buffer.from('<html>not a logo</html>')),null);
  assert.equal(iconType(Buffer.from('<svg><script>bad</script></svg>')),null);
});
test('history importer handles CSV quoting, excludes other visas, and deduplicates case IDs',async()=>{
  const folder=await mkdtemp(join(tmpdir(),'scout-history-test-'));
  const path=join(folder,'synthetic.csv');
  await writeFile(path,'CASE_NUMBER,CASE_STATUS,VISA_CLASS,EMPLOYER_NAME,JOB_TITLE,SOC_CODE\r\nI-TEST-1,Certified,H-1B,"Example, Inc.",Financial Analyst,13-2051\r\nI-TEST-1,Certified,H-1B,"Example, Inc.",Financial Analyst,13-2051\r\nI-TEST-2,Certified,H-1B1,Other Company,Financial Analyst,13-2051\r\nI-TEST-3,Denied,H-1B,Other Company,Financial Analyst,13-2051\r\n');
  const result=spawnSync(process.execPath,[fileURLToPath(new URL('../scripts/import-h1b.mjs',import.meta.url)),path,'FY2025'],{cwd:folder,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);
  const data=JSON.parse(await readFile(join(folder,'.data/h1b-history.json'),'utf8'));
  assert.equal(data.kept,2);assert.equal(data.records[0].employer,'Example, Inc.');assert.equal(data.records[0].count,1);assert.equal(data.records[1].status,'Denied');
});
