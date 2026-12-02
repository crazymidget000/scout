import {createH1bDataClient} from '../src/h1bdata-client.mjs';
import {historyForJob} from '../src/h1b-history.mjs';
const company=process.argv[2]||'DoorDash';
const title=process.argv[3]||'Associate, Finance & Strategy - DashPass';
const data=await createH1bDataClient().lookup(company);
console.log(JSON.stringify(historyForJob({company,title},data),null,2));
