// One paid request using a synthetic profile and a public cached JD, never a user's resume.
import {readFile,writeFile} from 'node:fs/promises';
import {createAIService} from '../src/ai.mjs';
const data=JSON.parse(await readFile(new URL('../.data/catalog.json',import.meta.url),'utf8'));
const job=Object.values(data.boards).flatMap(x=>Array.isArray(x)?x:[]).find(j=>j.title==='Associate, Finance & Strategy - DashPass');
if(!job)throw new Error('Public DashPass posting not found in local cache.');
const profile={confirmed:true,reviewedText:'SYNTHETIC TEST PROFILE. Three years of investment banking experience at Example Bank. Worked as an Investment Banking Analyst from January 2021 to January 2024. Built financial models in Excel and analyzed corporate valuations. Completed a Bachelor degree in finance. SQL is not listed.',workExperience:'Example Bank, Investment Banking Analyst, January 2021 to January 2024. Built financial models in Excel.',educationDetails:'Completed Bachelor degree in finance.',educationLevel:'bachelor',yearsExperience:3};
const [result]=await createAIService({fetchImpl:async(...args)=>{const response=await fetch(...args);if(response.ok){const body=await response.clone().json();await writeFile(new URL('../.data/evidence-smoke-response.json',import.meta.url),JSON.stringify(body.choices?.[0]?.message?.content));}return response;}}).matchRequirements([job],profile);
console.log(JSON.stringify({synthetic:true,jobId:job.id,method:result.method,state:result.state,score:result.score,message:result.message,checks:result.checks.map(c=>({category:c.category,status:c.status,credit:c.credit,requirement:c.requirement,explanation:c.explanation})),components:result.components},null,2));
if(result.state!=='complete')process.exitCode=1;
