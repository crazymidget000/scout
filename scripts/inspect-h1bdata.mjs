const url='https://h1bdata.info/index.php?em=doordash&year=2026';
const response=await fetch(url,{signal:AbortSignal.timeout(20000)});
const text=await response.text();
console.log(response.status,text.length);
console.log(text.match(/<select[\s\S]*?<\/select>/i)?.[0]);
console.log(text.match(/<table[\s\S]*?<\/table>/i)?.[0]?.slice(0,6000));
