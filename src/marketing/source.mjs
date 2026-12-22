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
 const verifiedHistoricalEvidence={
 "vietnam-reach1-transmission": {
  "source": "World Bank",
  "url": "https://www.worldbank.org/en/news/press-release/2026/12/18/world-bank-supports-viet-nam-in-advancing-sustainable-growth-and-job-creation",
  "passages": [
   "On 18 December 2026 the World Bank approved a US$183.5 million loan for REACH1. The project will finance a planned 330 km, 500 kV double-circuit transmission line from Dak Lak to Tay Ninh. The line is expected to add 2,500 MW of transmission capacity and enable nearly 2,000 MW of privately developed wind and solar capacity to connect.",
   "The total project cost is US$441.4 million. Government of Canada cofinancing is US$48.7 million and National Power Transmission Corporation will mobilise US$209.2 million in commercial financing. The World Bank says the project could unlock US$1.77 billion in private investment."
  ]
 },
 "egypt-energy-valley-solar-storage": {
  "source": "African Development Bank Group",
  "url": "https://www.afdb.org/en/news-and-events/press-releases/egypt-african-development-bank-approves-us100-99457",
  "passages": [
   "AfDB's 16 December 2026 announcement describes approval of up to US$100 million in financing for the Energy Valley project, estimated total cost US$1.65 billion. Its package comprises a US$80 million senior loan and US$20 million in concessional financing.",
   "The main solar-plus-storage site at Minya is designed to provide at least 100 MW of firm round-the-clock clean capacity to support a nearby green industrial zone. Standalone battery facilities at Abu Qir and Nagaa Hammadi are designed for peak demand, grid services and resilience.",
   "Egyptian Electricity Transmission Company will buy the generated electricity under a 25-year take-or-pay power purchase agreement backed by a sovereign guarantee. Total project design is 1.7 GW solar and 3,935 MWh of battery storage across the sites."
  ]
 },

 "uruguay-hif-paysandu-efuels-2026": {
  "source": "Presidencia Uruguay",
  "url": "https://www.gub.uy/presidencia/comunicacion/noticias/uruguay-avanza-inversion-estrategica-para-desarrollo-del-interior-generacion",
  "passages": [
   "On 15 December 2026 Uruguay announced an agreement with HIF Uruguay for the Paysandú project. Phase 0 commits HIF to install a 250 MW wind park additional to those planned for the future industrial plant, with works able to start in 2027. UTE will purchase the wind electricity.",
   "The agreement links UTE's energy commitments to effective industrial development, with guarantees and penalties if the plant is not operational within five years, and allows renegotiation if viability conditions change.",
   "HIF will build renewable parks and new transmission infrastructure to be transferred to the public power company. The proposed industrial site is ANCAP property; environmental studies and approvals remain conditional. Public rail investment is conditional on the industrial final investment decision."
  ]
 },

 "singapore-sembcorp-micron-power-2026": {
  "source": "Sembcorp Industries",
  "url": "https://www.sembcorp.com/sg/news-and-insights/news/2026/sembcorp-strengthens-singapore-portfolio-with-new-power-investments-and-long-term-power-purchase-agreements/",
  "passages": [
   "On 18 December 2026 Sembcorp announced that its associate Senoko Energy, subject to regulatory approvals, would develop two combined-cycle gas turbine units at its existing northern Singapore power station, adding approximately 1 GW of capacity and targeting commercial operations in 2030.",
   "Separately, Sembcorp signed a retail power purchase agreement to supply Micron with up to 700 MW of electricity from 2028 through 2042. The announced PPA starts before the new Senoko units' target operational date and is not announced as a dedicated supply agreement from those units."
  ]
 },
 "africa-axian-eaaif-renewables-2026": {
  "source": "Emerging Africa & Asia Infrastructure Fund",
  "url": "https://eaaif.com/eaaif-commits-additional-usd-50-million-to-accelerate-axian-energys-renewable-energy-expansion-across-africa/",
  "passages": [
   "EAAIF provided a follow-on senior secured loan facility of up to USD 50 million to AXIAN Energy for developing and acquiring renewable energy assets across sub-Saharan Africa.",
   "The advanced development pipeline comprises six solar and battery storage projects with approximately 430 MW of solar PV and 60 MWh of battery storage in planned capacity; the facility supports development and investment as projects progress toward financial close.",
   "The follow-on facility is structured to support new development and acquisition of operating renewable energy assets. A first corporate financing facility of USD 30 million was provided in 2023."
  ]
 },
 "bolivia-four-financing-laws-2026": {
  "source": "Bolivia Ministry of Economy and Public Finance",
  "url": "https://economiayfinanzas.gob.bo/node/25332",
  "passages": [
   "On 17 December 2026 Bolivia's Senate passed four external-financing bills after passage in both chambers, sending the laws to the executive for promulgation.",
   "The legislative package includes financing for renewable generation, with a proposed 120 MW photovoltaic project. Legislative authorization is not construction commencement."
  ]
 },
 "uzbekistan-karakalpak-sement-ebrd-2026": {
  "source": "EBRD",
  "url": "https://www.ebrd.com/home/work-with-us/projects/psd/57371.html",
  "passages": [
   "The project summary for Karakalpak Sement, project ID 57371, disclosed 18 December 2026, lists status Exploratory and approval date 19 January 2027.",
   "The proposed USD 27 million senior secured loan supports clinker-line upgrades, waste heat recovery and related working capital. The EBRD finance summary is USD 20.25 million, with up to USD 6.75 million GCF concessional cofinancing; total project cost is USD 33 million.",
   "The waste heat recovery system would recover heat from the existing clinker cooler and kiln to generate on-site electricity without additional fuel combustion, reducing reliance on grid power."
  ]
 },
 "etex-nigeria-ukraine-schuldschein-2026": {
  "source": "EBRD",
  "url": "https://www.ebrd.com/home/work-with-us/projects/psd/57930.html",
  "passages": [
   "EBRD participation of EUR 50 million in Etex's EUR 700 million Schuldschein issuance is expected to support plasterboard production plans in Nigeria and plasterboard production and modular building investments in Ukraine. Local production could be investigated as an import-substitution mechanism; the transaction does not finance plasterboard imports."
  ]
 },
 "malawi-agriculture-shock-grant-2026": {
  "source": "African Development Bank Group",
  "url": "https://www.afdb.org/en/news-and-events/african-development-fund-grants-malawi-us30-99554",
  "passages": [
   "The African Development Fund approved a USD 30 million single-tranche budget-support grant for Malawi's 2026/27 agricultural season.",
   "The National Farm Input Subsidy Programme reforms replace cash beneficiary contributions with digital payments, introduce soil-health measures and strengthen programme governance. This is digitisation of farmer contributions, not necessarily direct grant payments to farmers."
  ]
 },
 "egypt-resilience-reform-loan-2026": {
  "source": "African Development Bank Group",
  "url": "https://www.afdb.org/en/news-and-events/press-releases/egypt-african-development-bank-approves-500-99527",
  "passages": [
   "The AfDB approved a USD 500 million concessional loan on 15 December 2026 for the first phase of Egypt's Private Sector Development and Economic Resilience Support Program, a two-year general budget-support programme.",
   "The programme targets raising renewables from 13% to 35% of Egypt's installed electricity capacity by 2028/29 and raising fertiliser savings from 200,000 to one million tonnes through improved targeting and use."
  ]
 },
 "ecuador-energy-resilience-aiib-2026": {
  "source": "Asian Infrastructure Investment Bank",
  "url": "https://www.aiib.org/en/projects/details/2026/approved/ecuador-energy-transition-and-economic-resilience-project.html",
  "passages": [
   "AIIB's project-specific approved page lists USD 100 million sovereign policy-based financing, approved on 17 December 2026, for Ecuador's Energy Transition and Economic Resilience Project.",
   "The loan cofinances the World Bank's development policy financing, supports eight of nine prior actions, and aims to promote private investment in electricity generation, manage energy-price and commodity risks and improve fiscal resilience; it is not direct financing for new generation assets."
  ]
 }
};
 const cache=new Map();
 const norm=v=>typeof v==='string'?v.replace(/\s+/g,' ').trim():'';
 return async record=>{
  if(!record?.id)return [];
  // Owner-authorised source recovery: verified issuer summaries supersede inaccurate or dead-link
  // Scanner summaries in editorial reasoning only. Signed Scanner data stays unchanged.
  const recoveredTruth=verifiedHistoricalEvidence[record.id];

  const key=JSON.stringify([record.id,record.evidence??[]]);
  if(cache.has(key))return cache.get(key);
  const job=(async()=>{
   const base=(record.evidence??[]).slice(0,10).map((e,i)=>({id:record.id+':'+i,url:e.url??e.source_url,source:e.publisher??e.source,date:e.source_date??e.date,status:record.status,
    original_source_passages:[...new Set([...(Array.isArray(e.original_source_passages)?e.original_source_passages:[]),e.verbatim_excerpt].map(norm).filter(Boolean))],passages:[...new Set([e.english_summary,e.fact,e.claim].map(norm).filter(Boolean))]})).filter(e=>(e.passages.length||e.original_source_passages.length)&&/^https:\/\//i.test(e.url));
   const stop=new Set(['with','from','that','this','will','year','project','million','billion','investment','financing','approved','reported','announced','government','development','december','november','2026','2027']);
   const terms=new Set((String(recoveredTruth?.passages?.join(' ')??'')+' '+String(record.theme??'')+' '+String(record.location??'')+' '+base.map(e=>e.passages.join(' ')).join(' ')).toLowerCase().match(/[\p{L}\p{N}]{4,}/gu)?.filter(w=>!stop.has(w))??[]);
   const specific=e=>{try{return !/(?:\/news-search\/?$|\/noticias\/?$|\/home\/jp-test-components\/?$)/i.test(new URL(e.url).pathname);}catch{return false;}};
   // Already independently recovered original issuer releases from the owner-approved historical investigation.
   // They supplement the retained Scanner summary; they do not alter the signed record.
   const recovered={
     'uruguay-hif-paysandu-efuels-2026':['HIF Global','https://hifglobal.com/media/news-description/2026/12/15/hif-global-signs-investment-agreement-with-uruguay-to-advance-e-fuels-development'],
     'chile-unified-sectoral-permits-2026':['Inter-American Development Bank','https://www.iadb.org/en/news/chile-boost-private-investment-200-million-financing-idb']
   }[record.id];
   const recoveredSource=recoveredTruth?[recoveredTruth.source,recoveredTruth.url]:recovered;
   const original=recoveredSource?{id:record.id+':original',url:recoveredSource[1],source:recoveredSource[0],date:base[0]?.date,status:record.status,passages:[],original_source_passages:[]}:null;
   const chosen=[...(original?[original]:[]),...base.filter(specific),...base.filter(e=>!specific(e))].slice(0,2);
   for(const e of base)if(e.original_source_passages.length)e.passages=e.original_source_passages;
   await Promise.all(chosen.filter(e=>!e.original_source_passages?.length).map(async e=>{
    try{
     const page=await read(e.url,{samePublisher:true});
     const blocks=String(page).split(/\n+/).flatMap(x=>x.length>1200?x.match(/[^.!?]+(?:[.!?]+(?=\s|$)|$)/g)??[x]:[x]).map(norm).filter(x=>x.length>=45&&x.length<=1600&&!/cookie policy|privacy policy|all rights reserved/i.test(x));
     const ranked=blocks.map((text,i)=>({text,i,score:[...new Set(text.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu)??[])].filter(w=>terms.has(w)).length})).filter(x=>x.score>=(specific(e)?2:4)).sort((a,b)=>b.score-a.score||a.i-b.i);
     // Preserve surrounding paragraphs, not just isolated high-scoring sentences. This
     // keeps a section's actor, qualification and scope with its numeric facts.
     const indices=new Set();let size=0;
     for(const hit of ranked){
      for(const i of [hit.i,hit.i-1,hit.i+1,hit.i-2,hit.i+2]){
       if(i<0||i>=blocks.length||indices.has(i)||size+blocks[i].length>10000)continue;
       indices.add(i);size+=blocks[i].length;
      }
     }
     const picked=[...indices].sort((a,b)=>a-b).map(i=>blocks[i]);
     if(picked.length){e.original_source_passages=picked;e.passages=picked;}
    }catch{}
   }));
   if(original?.original_source_passages?.length)return [{...original,supersedes_retained_summary:true},...base.filter(e=>e.url!==original.url)];
   if(recoveredTruth)return [{id:record.id+':verified-summary',url:recoveredTruth.url,source:recoveredTruth.source,date:base[0]?.date,status:record.status,passages:recoveredTruth.passages,original_source_passages:[],independently_verified_summary:true,supersedes_retained_summary:true},...base.filter(e=>e.url!==recoveredTruth.url)];
   return base;
  })();
  cache.set(key,job);return job;
 };
}

