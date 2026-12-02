import {createCatalog} from '../src/ingestion.mjs';
const catalog=createCatalog();
const result=await catalog.refresh();
console.log(JSON.stringify({total:result.total,refreshedAt:result.refreshedAt,sources:result.sources.map(({company,status,count,error})=>({company,status,count,error}))},null,2));
