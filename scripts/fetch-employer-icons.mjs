import {mkdir,writeFile,access} from 'node:fs/promises';
import {domains,iconType} from '../src/employers.mjs';
await mkdir('.data/logos',{recursive:true});const queue=Object.entries(domains);let loaded=0;
async function worker(){while(queue.length){const [slug,domain]=queue.shift();try{await access(`.data/logos/${slug}.img`);loaded++;continue;}catch{}
  const urls=[`https://${domain}/favicon.ico`,`https://${domain}/apple-touch-icon.png`];
  try{const page=await fetch(`https://${domain}`,{signal:AbortSignal.timeout(12000)});if(page.ok){const html=await page.text();for(const tag of html.match(/<link\b[^>]*>/gi)||[]){if(!/rel\s*=\s*["'][^"']*(?:icon)[^"']*["']/i.test(tag))continue;const href=tag.match(/href\s*=\s*["']([^"']+)["']/i)?.[1];if(href){const url=new URL(href,page.url);if(url.protocol==='https:'&&!/\.svg(?:\?|$)/i.test(url.pathname))urls.push(url.href);}}}}catch{}
  for(const url of [...new Set(urls)].slice(0,8)){try{const response=await fetch(url,{signal:AbortSignal.timeout(10000)});if(!response.ok)continue;const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length>500000||!iconType(bytes))continue;await writeFile(`.data/logos/${slug}.img`,bytes);loaded++;break;}catch{}}
}}
await Promise.all(Array.from({length:5},worker));console.log(`Cached ${loaded} official-site employer icons. Other employers use initials.`);
