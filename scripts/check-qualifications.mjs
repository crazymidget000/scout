// One live request with invented data. No real resume or key is printed.
import {createAIService} from '../src/ai.mjs';
const job={id:'synthetic',title:'Financial Analyst',description:'Basic Qualifications\n• Bachelor degree in finance or economics, or equivalent professional experience.\n• At least three years of work experience in banking.\n• Excellent communication skills.\nPreferred Qualifications\n• Python is a plus.'};
try{
  let candidates=[job];
  if(process.argv.includes('--batch')){const {createCatalog}=await import('../src/ingestion.mjs');const {qualificationBullets}=await import('../src/qualifications.mjs');const state=await createCatalog().peek();candidates=state.jobs.filter(j=>/financial analyst/i.test(j.title)&&qualificationBullets(j.description).length).slice(0,5);}
  const results=await createAIService().qualifications(candidates,{confirmed:true,reviewedText:'Synthetic applicant. Bachelor of Finance completed 2024. Two years of full-time work in the banking industry preparing financial reports.',yearsExperience:2});
  console.log(JSON.stringify({jobs:results.length,complete:results.filter(x=>x.state==='complete').length,pending:results.filter(x=>x.state==='paused').length,results:results.map(x=>({state:x.state,score:x.score,hardCriteria:x.total}))}));
  if(results.some(x=>x.state==='paused'))process.exitCode=1;
}catch(error){console.error(error.message);process.exitCode=1;}
