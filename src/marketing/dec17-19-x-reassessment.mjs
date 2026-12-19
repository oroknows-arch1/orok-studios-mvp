import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {renderXGraphic} from './x-graphic.mjs';

const campaign17='v3-83a5ae525c64d164843bba7d5b4f736c';
const cases=[
 {day:'2026-12-18',id:'v3-2a51316985e44d207504a381508185ac',
  expected:'0a6c494738ffa9ce6e932644c1aec2fb342122ce9b301c3cd90ef3bf8c8fa3c8',
  stories:[
   {id:'papua-lng-fid-2026',headline:'Papua LNG partners take FID on US$13.85bn development',
    fact:'ExxonMobil and partners took the final investment decision on Papua LNG. Santos estimates gross capital costs around US$13.85 billion, with financing and construction milestones still to follow.',
    next:'When will project finance close and who receives engineering and supply contracts?',
    source:'https://corporate.exxonmobil.com/news/news-releases/2026/1217-exxonmobil-reaches-final-investment-decision-on-papua-lng',
    additional:'https://www.marketindex.com.au/asx/sto/announcements/santos-announces-final-investment-decision-on-papua-lng-2A1717526'},
   {id:'bangladesh-hsia-terminal3-operations-2026',headline:'Dhaka Terminal 3 begins phased flights; 15-year concession signed',
    fact:'Dhaka Airport Terminal 3 began partial commercial operations after the 30 November signing of a 15-year concession. The concession period is specified to commence after transfer of all international flights, not simply at the first flight.',
    next:'When will traffic fully transfer, and when will the operating concession period commence?',
    source:'https://www.bssnews.net/news/457213',
    additional:'https://www.bssnews.net/news-flash/451952'},
   {id:'chile-unified-sectoral-permits-2026',headline:'IDB approves US$200m loan to streamline Chile sectoral permits',
    fact:'The IDB board approved a US$200 million loan supporting Chile’s permits law, coordination office and gradual incorporation of agencies into a digital permit system. Approval is not disbursement or completed deployment.',
    next:'Which agencies integrate first, and will the targeted reduction in processing time occur?',
    source:'https://www.iadb.org/en/news/chile-boost-private-investment-200-million-financing-idb'},
   {id:'honduras-gracias-a-dios-minigrids-2026',headline:'IDB approves US$81.8m package for Honduras mini-grids',
    fact:'The IDB board approved an US$81.8 million financing package for resilient mini-grids, storage and electricity access in Gracias a Dios; construction and supply contracts are not demonstrated by that approval.',
    next:'When are sites, operators, prices and construction tenders confirmed?',
    source:'https://www.iadb.org/en/news-search'},
   {id:'uruguay-hif-paysandu-efuels-2026',headline:'HIF and Uruguay sign eFuels accord; 250MW wind phase planned',
    fact:'HIF Global and Uruguay signed an agreement advancing the Paysandú eFuels development, with an initial 250 MW wind phase. The agreement does not itself establish final financing or industrial plant construction.',
    next:'Which offtake, environmental and finance conditions must be secured before the industrial plant proceeds?',
    source:'https://hifglobal.com/media/news-description/2026/12/15/hif-global-signs-investment-agreement-with-uruguay-to-advance-e-fuels-development'},
   {id:'etex-nigeria-ukraine-schuldschein-2026',headline:'EBRD lists €50m Etex Schuldschein participation for Nigeria and Ukraine',
    fact:'The EBRD lists €50 million as its finance summary for the Etex transaction, within an overall €700 million Schuldschein issuance. Etex investment plans span Nigeria and Ukraine; €50 million must not be described as the whole issuance.',
    next:'How much is actually allocated to each plant and when do proposed facilities advance?',
    source:'https://www.ebrd.com/home/work-with-us/projects/psd/57930.html'},
   {id:'ukraine-agroprosperis-risk-sharing-2026',headline:'EBRD board approves €6.25m risk cover for Ukrainian lending',
    fact:'The EBRD board approved an unfunded risk-sharing facility of up to €6.25 million exposure, partially covering a future €20 million loan portfolio through Agroprosperis Bank. It is not a €6.25 million cash disbursement.',
    next:'When is the facility signed and when do covered loans reach borrowers?',
    source:'https://www.ebrd.com/home/work-with-us/projects/psd/57006.html'},
   {id:'indonesia-masela-fid-window-2026',headline:'Indonesia targets January 2027 FID for Masela gas project',
    fact:'Indonesia’s energy ministry called for a final investment decision by January 2027 on Masela. The target is not a completed investment decision or a signed EPC award.',
    next:'Will INPEX sanction the project and when will the planned EPC tender be issued?',
    source:'https://esdm.go.id/en/media-center/news-archives/dorong-fid-masela-paling-lambat-januari-2027-pemerintah-siap-fasilitasi-inpex-dan-perkuat-industri-jasa-migas-nasional'}
  ]},
 {day:'2026-12-19',id:'v3-a9f3c7708e0476a4f0d7dcbe746d1470',
  expected:'add899f08d89297b769e36d6a92cbd7f50dc0b1e2640888c5a8b901a5f0d1682',
  stories:[
   {id:'singapore-sembcorp-micron-power-2026',headline:'Sembcorp approves 1GW power investment, signs Micron supply deal',
    fact:'Sembcorp announced board approval for approximately 1 GW of new power capacity and a long-term PPA to supply Micron with up to 700 MW from 2028 to 2042. The capacity is planned, not operating today.',
    next:'What permits and build contracts are needed ahead of planned 2030 operations?',
    source:'https://www.sembcorp.com/sg/news-and-insights/news/2026/sembcorp-strengthens-singapore-portfolio-with-new-power-investments-and-long-term-power-purchase-agreements/'},
   {id:'brazil-rota-2-julho-concession-2026',headline:'Warehouse wins 653km Rota 2 de Julho auction in Brazil',
    fact:'Brazil’s ANTT declared Warehouse Infra Rodovias winner of the auction covering roughly 653 km. The R$14.33 billion plan extends over the concession; 306 km refers to planned road duplication, not the length of the entire corridor. Auction award alone does not mean the final concession was signed.',
    next:'When is the contract signed and when do duplication works start?',
    source:'https://www.gov.br/antt/pt-br/assuntos/ultimas-noticias-antt/warehouse-infra-rodovias-vence-ultimo-leilao-rodoviario-de-2026-da-antt-com-desagio-de-19-45/'},
   {id:'africa-axian-eaaif-renewables-2026',headline:'EAAIF offers AXIAN up to US$50m for planned African renewables',
    fact:'EAAIF announced a follow-on senior-secured facility of up to US$50 million to AXIAN Energy, whose planned six-project pipeline comprises approximately 430 MW solar and 60 MWh batteries. These capacities are pipeline, not commissioned generation.',
    next:'Which sites have permitting, offtake and construction-ready finance?',
    source:'https://eaaif.com/eaaif-commits-additional-usd-50-million-to-accelerate-axian-energys-renewable-energy-expansion-across-africa/'},
   {id:'malawi-agriculture-shock-grant-2026',headline:'African Development Fund approves US$30m Malawi farm grant',
    fact:'The African Development Fund board approved a US$30 million grant to support Malawi’s 2026/27 farming season in the face of climate and input-cost pressure. Board approval alone does not show that farmers have received funds or inputs.',
    next:'When are funds and supplies delivered to farmers?',
    source:'https://www.afdb.org/en/news-and-events/african-development-fund-grants-malawi-us30-99554'},
   {id:'egypt-resilience-reform-loan-2026',headline:'AfDB approves US$500m Egypt reform loan; delivery still ahead',
    fact:'AfDB approved a US$500 million concessional policy loan supporting Egyptian fiscal and energy reforms, including renewable-energy targets. An approved policy loan must not be described as specific renewable project expenditure.',
    next:'What policy milestones and actual loan disbursements follow?',
    source:'https://www.afdb.org/en/news-and-events/press-releases/egypt-african-development-bank-approves-500-99527'},
   {id:'ecuador-energy-resilience-aiib-2026',headline:'AIIB approves US$100m Ecuador energy and resilience loan',
    fact:'AIIB lists US$100 million approved funding for Ecuador’s policy-based energy-transition and economic-resilience programme on 17 December 2026. Approval is distinct from loan signing or disbursement.',
    next:'When will the loan become effective and what reform results can be measured?',
    source:'https://www.aiib.org/en/projects/details/2026/approved/ecuador-energy-transition-and-economic-resilience-project.html'},
   {id:'bolivia-four-financing-laws-2026',headline:'Bolivia Senate approves four financing laws; promulgation pending',
    fact:'Bolivia’s ministry reported passage of four external financing bills by the legislature with promulgation still to follow. A legislative approval does not itself prove that any loan was signed or drawn.',
    next:'Which laws become effective, and which implementing projects reach procurement?',
    source:'https://www.economiayfinanzas.gob.bo/node/16773'},
   {id:'uzbekistan-karakalpak-sement-ebrd-2026',headline:'EBRD discloses exploratory US$27m Karakalpak Sement loan',
    fact:'EBRD project 57371 lists an exploratory US$27 million senior secured loan proposal to support waste-heat recovery and clinker efficiency at Karakalpak Sement. The disclosed future approval date is 19 January 2027; the proposal is not yet a signed loan. Earlier saved research cited a mismatched project number.',
    next:'Will EBRD approve or sign the loan, and what equipment tenders follow?',
    source:'https://www.ebrd.com/home/work-with-us/projects/psd/57371.html'}
  ]}
];
const stamp='dec17-19-standalone-x-reassessment-20261219';
function copyFor(entry){
 return ['EMRADAR — '+entry.day+' | Independent X editorial reassessment. Approval does not equal a signed transaction, drawdown or completed construction.',
  ...entry.stories.map(s=>s.id+' — '+s.fact+' The commercial test: '+s.next+'\n'+s.source+(s.additional?'\n'+s.additional:'')),
  'The infographic is designed to stand alone. The detailed research and source URLs above are retained in the private review record, not added as an accompanying X post.'].join('\n\n');
}
export function auditedStories(date){return cases.find(c=>c.day===date)?.stories;}
function verifyMatch(original,entry){
 if(!Array.isArray(original)||original.length!==entry.stories.length||
    new Set(original.map(card=>card.id)).size!==original.length)throw Error('X_REASSESSMENT_IDENTITY_MISMATCH');
 if(original.some((card,i)=>card.id!==entry.stories[i].id||card.status!==
  (['CONFIRMED','FORMING','INVESTIGATE'].includes(card.status)?card.status:'INVALID')))
  throw Error('X_REASSESSMENT_CARD_MISMATCH');
}
async function updateCase(workspace,entry){
 const row=await workspace.adapter.read(entry.id);
 if(!row)return 'CAMPAIGN_ABSENT';
 const state=row.value;
 if(state.editorial_batches?.[stamp])return 'ALREADY_REASSESSED';
 if(state.phase!=='PUBLICATION_REVIEW'||state.scan?.snapshot_date!==entry.day||
    state.assets?.x?.fingerprint!==entry.expected||
    fingerprint(state.assets.x.asset)!==entry.expected||
    state.decisions?.x||state.deliveries?.x)return 'NOT_ELIGIBLE';
 const prior=state.assets.x.asset;
 verifyMatch(prior.visual_brief?.cards,entry);
 const cards=prior.visual_brief.cards.map((c,i)=>({...c,headline:entry.stories[i].headline}));
 const visual_brief={...prior.visual_brief,cards};
 const graphic=await renderXGraphic(visual_brief);
 const asset={...prior,visual_brief,body:copyFor(entry),...graphic,x_media_only:true};
 const next=fingerprint(asset),at=new Date().toISOString();
 const sources=[...new Set(entry.stories.flatMap(s=>[s.source,s.additional].filter(Boolean)))];
 await workspace.mutate(entry.id,s=>{
   const old=s.assets?.x;
   if(s.editorial_batches?.[stamp])return;
   if(s.phase!=='PUBLICATION_REVIEW'||old?.fingerprint!==entry.expected||
      fingerprint(old.asset)!==entry.expected||s.decisions?.x||s.deliveries?.x)
      throw Error('X_REASSESSMENT_STALE');
   ((s.editorial_versions??={}).x??=[]).push(structuredClone(old));
   s.assets.x={asset,fingerprint:next};
   const review={batchId:stamp,action:'REVISE',status:'READY',before:entry.expected,after:next,
    at,sources,reason:'All eight standalone X headlines rechecked against dated evidence for accuracy, substantiation, original commercial consequences and professional presentation. Finance and implementation stages corrected; citation URLs updated. Full evidence retained privately. Image-only; owner approval still required.'};
   s.editorial_review.x=review;
   ((s.editorial_history??={}).x??=[]).push(review);
   (s.editorial_batches??={})[stamp]={digest:fingerprint([entry.expected,next,sources]),count:1};
   (s.x_reassessment??={})[entry.day]={at,outcome:'EIGHT_CARDS_REASSESSED_AND_SAVED',sources,cards:entry.stories.map(({id,headline,source})=>({id,headline,source}))};
   (s.events??=[]).push({type:'X_EVIDENCE_REASSESSMENT',destination_id:'x',at,before:entry.expected,after});
 });
 return 'REVISED_READY';
}
async function audit17(workspace){
 const row=await workspace.adapter.read(campaign17);
 if(!row)return 'CAMPAIGN_ABSENT';
 const state=row.value;
 if(state.x_reassessment?.['2026-12-17'])return 'ALREADY_REASSESSED';
 if(state.phase!=='PUBLICATION_REVIEW'||state.scan?.snapshot_date!=='2026-12-17'||
    state.assets?.x?.asset?.x_media_only!==true||state.editorial_review?.x?.status!=='READY'||
    state.assets.x.asset.visual_brief?.cards?.length!==9||state.decisions?.x||state.deliveries?.x)
    return 'NOT_ELIGIBLE';
 const at=new Date().toISOString();
 await workspace.mutate(campaign17,s=>{
   if(s.x_reassessment?.['2026-12-17'])return;
   if(s.assets?.x?.fingerprint!==state.assets.x.fingerprint||s.decisions?.x||s.deliveries?.x)
     throw Error('X_REASSESSMENT_STALE');
   (s.x_reassessment??={})['2026-12-17']={at,outcome:'NINE_CARDS_REASSESSED_PREVIOUS_CORRECTIONS_PRESERVED',
     reason:'Prior Australia, Kazakhstan and Uzbekistan corrections verified; India-EU FTA signature reconfirmed against European Commission and India official statements. Standalone image, historical versions and private research retained.'};
   (s.events??=[]).push({type:'X_EVIDENCE_REASSESSMENT',destination_id:'x',at,after:s.assets.x.fingerprint});
 });
 return 'REASSESSED_READY';
}
export async function reassessDec17To19X(workspace){
 const output={};
 for(const entry of cases){
   try{output[entry.day]=await updateCase(workspace,entry);}
   catch(e){output[entry.day]='ERROR_'+(e?.message??'UNKNOWN');}
 }
 try{output['2026-12-17']=await audit17(workspace);}
 catch(e){output['2026-12-17']='ERROR_'+(e?.message??'UNKNOWN');}
 return output;
}
