export const skillVocabulary=['Excel','SQL','Python','R','Tableau','Power BI','financial modeling','financial analysis','forecasting','budgeting','accounting','valuation','project management','product management','customer research','data analysis','data visualization','marketing','sales','operations','consulting','JavaScript','TypeScript','Java','C++','React','AWS','Figma','leadership','communication','strategy','statistics','machine learning'];
export function suggestSkills(text){return skillVocabulary.filter(skill=>new RegExp(`(?:^|[^a-z0-9])${skill.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?=$|[^a-z0-9])`,'i').test(text));}
export async function extractResume(file,onProgress=()=>{},loadPDF=()=>import('/vendor/pdf.mjs')){
  if(!file || file.size===0 || file.size>10*1024*1024)throw new Error('Choose a PDF between 1 byte and 10 MB.');
  const data=new Uint8Array(await file.arrayBuffer());
  if(new TextDecoder().decode(data.slice(0,5))!=='%PDF-')throw new Error('This file is not a valid PDF.');
  const pdfjs=await loadPDF();
  pdfjs.GlobalWorkerOptions.workerSrc='/vendor/pdf.worker.mjs';
  const task=pdfjs.getDocument({data,isEvalSupported:false,useSystemFonts:true});
  let document;
  try{
    document=await task.promise;
    if(document.numPages>20)throw new Error('Please upload a resume with 20 pages or fewer.');
    const pages=[];
    for(let page=1;page<=document.numPages;page++){
      onProgress(`Reading page ${page} of ${document.numPages}...`);
      const content=await (await document.getPage(page)).getTextContent();
      pages.push(content.items.map(item=>item.str+(item.hasEOL?'\n':' ')).join(''));
    }
    const text=pages.join('\n\n').replace(/[\u2013\u2014]/g,' - ').trim();
    return {text:text.slice(0,60000),skills:suggestSkills(text).join(', '),pages:document.numPages,needsManual:text.length<60};
  }catch(error){if(error.name==='PasswordException')throw new Error('This PDF is password protected. Upload an unlocked copy.');throw error;}
  finally{await task.destroy();}
}
