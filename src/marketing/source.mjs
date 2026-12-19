import {lookup} from 'node:dns/promises';
import {isIP} from 'node:net';
import {request as httpsRequest} from 'node:https';
import {convert} from 'html-to-text';
function publicHttps(raw){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!['localhost','127.0.0.1','0.0.0.0','::1'].includes(u.hostname)&&u.hostname.includes('.')&&!u.hostname.endsWith('.local')&&!u.hostname.endsWith('.internal')?u:null;}catch{return null;}}
function publicAddress(address){if(isIP(address)===4){const p=address.split('.').map(Number);return !(p[0]===0||p[0]===10||p[0]===127||p[0]>=224||(p[0]===169&&p[1]===254)||(p[0]===172&&p[1]>=16&&p[1]<=31)||(p[0]===192&&p[1]===168)||(p[0]===100&&p[1]>=64&&p[1]<=127)||(p[0]===192&&p[1]===0)||(p[0]===198&&p[1]>=18&&p[1]<=19));}return isIP(address)===6 && /^[23]/.test(address) && !/^(2001:|2002:)/i.test(address);}
export const pinnedLookup=address=>(_hostname,options,callback)=>options?.all===true?callback(null,[{address,family:isIP(address)}]):callback(null,address,isIP(address));
export async function pinnedSource(url,resolver,{timeoutMs=12000,maxBytes=1000000,allowPdf=false,redirects=0,samePublisher=false}={}){
 const urlIsPublic=publicHttps(url.href);
 if(!urlIsPublic || isIP(url.hostname))throw Error('CONTACT_ADDRESS_UNSAFE');
 const addresses=await resolver(url.hostname,{all:true,verbatim:true});
 if(!addresses?.length||!addresses.every(item=>publicAddress(item.address)))throw Error('CONTACT_ADDRESS_UNSAFE');
 return new Promise((resolve,reject)=>{
  const req=httpsRequest(url,{method:'GET',lookup:pinnedLookup(addresses[0].address),headers:{accept:allowPdf?'text/html, application/pdf':'text/html'},rejectUnauthorized:true},res=>{
   if(redirects>0&&[301,302,303,307,308].includes(res.statusCode)&&res.headers.location){
    res.destroy();
    try{
      const target=new URL(res.headers.location,url);
      if(samePublisher&&target.hostname.replace(/^www\./,'')!==url.hostname.replace(/^www\./,''))
        throw Error('CONTACT_PUBLISHER_CHANGED');
      resolve(pinnedSource(target,resolver,{timeoutMs,maxBytes,allowPdf,redirects:redirects-1,samePublisher}));
    }catch(error){reject(error);}
    return;
   }
   const type=String(res.headers['content-type']??'').toLowerCase();
   if(res.statusCode!==200||(!type.includes('text/html')&&!(allowPdf&&type.includes('application/pdf')))){
    res.destroy();
    reject(Error(res.statusCode===403?'CONTACT_HTTP_403':'CONTACT_RESPONSE_INVALID'));
    return;
   }
   let size=0;
   const chunks=[];
   res.on('data',chunk=>{
    size+=chunk.length;
    if(size>maxBytes)res.destroy(Error('CONTACT_TOO_LARGE'));
    else chunks.push(chunk);
   });
   res.on('end',()=>resolve({url:url.href,type,bytes:Buffer.concat(chunks)}));
   res.on('error',reject);
  });
  const timer=setTimeout(()=>req.destroy(Error('CONTACT_TIMEOUT')),timeoutMs);
  req.on('close',()=>clearTimeout(timer));
  req.on('error',reject);
  req.end();
 });
}

export async function readSource(raw,{samePublisher=false}={}) {
 const page=await pinnedSource(new URL(raw),lookup,{allowPdf:true,redirects:2,samePublisher});
 if(page.type.includes('application/pdf')) {
   const {extractText}=await import('unpdf');
   const parsed=await extractText(new Uint8Array(page.bytes),{mergePages:true});
   return String(parsed.text);
 }
 const selectors=[{selector:'nav',format:'skip'},{selector:'img',format:'skip'}];
 if(!samePublisher)selectors.push({selector:'footer',format:'skip'});
 return convert(page.bytes.toString('utf8'),{wordwrap:false,selectors});
}

// The marketing stages share exact excerpts from the already-retained article URLs.
// No Scanner mutation, new search or extra model call; unavailable pages leave their retained summaries intact.
export function editorialSourceReader(read=readSource){
 const cache=new Map();
 const norm=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'';
 return async record=>{
  if(!record?.id)return [];
  const key=JSON.stringify([record.id,record.evidence??[]]);
  if(cache.has(key))return cache.get(key);
  const job=(async()=>{
   const base=(record.evidence??[]).slice(0,10).map((e,i)=>({id:record.id+':'+i,url:e.url??e.source_url,source:e.publisher??e.source,date:e.source_date??e.date,status:record.status,
    passages:[...new Set([e.english_summary,e.fact,e.claim].map(norm).filter(Boolean))]})).filter(e=>e.passages.length&&/^https:\/\//i.test(e.url));
   const stop=new Set(['with','from','that','this','will','year','project','million','billion','investment','financing','approved','reported','announced','government','development','december','november','2026','2027']);
   const terms=new Set((String(record.theme??'')+' '+String(record.location??'')+' '+base.map(e=>e.passages.join(' ')).join(' ')).toLowerCase().match(/[\p{L}\p{N}]{4,}/gu)?.filter(w=>!stop.has(w))??[]);
   const specific=e=>{try{return !/(?:\/news-search\/?$|\/noticias\/?$|\/home\/jp-test-components\/?$)/i.test(new URL(e.url).pathname);}catch{return false;}};
   // Already independently recovered original issuer releases from the owner-approved historical investigation.
   // They supplement the retained Scanner summary; they do not alter the signed record.
   const recovered={
     'uruguay-hif-paysandu-efuels-2026':['HIF Global','https://hifglobal.com/media/news-description/2026/12/15/hif-global-signs-investment-agreement-with-uruguay-to-advance-e-fuels-development'],
     'chile-unified-sectoral-permits-2026':['Inter-American Development Bank','https://www.iadb.org/en/news/chile-boost-private-investment-200-million-financing-idb']
   }[record.id];
   const original=recovered&&!base.some(e=>e.url===recovered[1])?{id:record.id+':original',url:recovered[1],source:recovered[0],date:base[0]?.date,status:record.status,passages:[]}:null;
   const chosen=[...(original?[original]:[]),...base.filter(specific),...base.filter(e=>!specific(e))].slice(0,2);
   await Promise.all(chosen.map(async e=>{
    try{
     const page=await read(e.url,{samePublisher:true});
     const blocks=String(page).split(/\n+/).flatMap(x=>x.length>1200?x.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g)??[x]:[x]).map(norm).filter(x=>x.length>=45&&x.length<=1600&&!/cookie policy|privacy policy|all rights reserved/i.test(x));
     const ranked=blocks.map((text,i)=>({text,i,score:[...new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu)??[])].filter(w=>terms.has(w)).length})).filter(x=>x.score>=(specific(e)?2:4)).sort((a,b)=>b.score-a.score||a.i-b.i);
     let size=0;const picked=ranked.filter(x=>{if(size+x.text.length>3200)return false;size+=x.text.length;return true;}).sort((a,b)=>a.i-b.i).map(x=>x.text);
     if(picked.length){e.original_source_passages=picked;e.passages=[...new Set([...e.passages,...picked])];}
    }catch{}
   }));
   return original?.passages.length?[...base,original]:base;
  })();
  cache.set(key,job);return job;
 };
}
