// Uses invented data only. Never prints credentials or raw provider errors.
import {createAIService} from '../src/ai.mjs';
const ai=createAIService();
const text='Synthetic applicant. Bachelor of Science in Economics, completed 2025. Finance intern at Example Company, June 2024 to August 2024. Built monthly budget models in Excel and analyzed sales using SQL.';
try{
  const extraction=await ai.extract(text);
  console.log(JSON.stringify({step:'resume extraction',model:extraction.model,skills:extraction.skills.length,experience:extraction.experience.length,education:extraction.education.length}));
  const assessment=await ai.assess({id:'synthetic',title:'Junior Financial Analyst',description:'Requirements: Proficiency in Excel and SQL. Bachelor degree in economics or finance. Two years of financial analysis experience required. Python is preferred.'},{confirmed:true,reviewedText:text,skills:'Excel, SQL',yearsExperience:0.25,educationLevel:'bachelor'});
  console.log(JSON.stringify({step:'profile comparison',model:assessment.model,checks:assessment.total,supported:assessment.supported,adjacentRoles:assessment.adjacentRoles.length}));
}catch(error){console.error(error.message);process.exitCode=1;}
