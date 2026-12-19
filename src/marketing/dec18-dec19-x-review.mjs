import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {renderXGraphic} from './x-graphic.mjs';

// Bounded, audit-trailed correction of the two existing unapproved X campaigns.
// No Scanner changes, new campaign, distribution or owner approval.
const plans=[
 {date:'2026-12-18',id:'v3-2a51316985e44d207504a381508185ac',
  expected:'0a6c494738ffa9ce6e932644c1aec2fb342122ce9b301c3cd90ef3bf8c8fa3c8',
  cards:8,batch:'dec18-x-source-review-20261219',
  headlines:{
   'papua-lng-fid-2026':'Papua LNG Partners Take FID on US$13.85bn Project',
   'bangladesh-hsia-terminal3-operations-2026':'Dhaka Terminal 3 Opens to Commercial Flights on 16 December',
   'chile-unified-sectoral-permits-2026':'IDB Approves US$200m Loan for Chile Unified Permits System',
   'honduras-gracias-a-dios-minigrids-2026':'IDB Approves US$81.8m for Honduras Mini-Grids and Connections',
   'uruguay-hif-paysandu-efuels-2026':'HIF Signs Paysandú Agreement; eFuels Financing Still Pending',
   'etex-nigeria-ukraine-schuldschein-2026':'EBRD €50m Schuldschein Participation Supports Etex Plans',
   'ukraine-agroprosperis-risk-sharing-2026':'EBRD Approves Up to €6.25m Risk Cover for Agroprosperis Bank',
   'indonesia-masela-fid-window-2026':'Indonesia Targets January 2027 FID for Masela Gas Project'
  },
  edits:[
   ['Despite the active phase of terminal operations commencing on 17 December,','Following the first commercial departure on 16 December and phased service expansion from 17 December,'],
   ['The Inter-American Development Bank has approved funding of $200 million','The Inter-American Development Bank approved a US$200 million policy-based loan'],
   ['https://www.iadb.org/en/news-search','https://www.iadb.org/en/news/chile-boost-private-investment-200-million-financing-idb'],
   ['https://www.iadb.org/es/noticias','https://www.iadb.org/en/news/chile-boost-private-investment-200-million-financing-idb'],
   ['Thanks to Inter-American Development Bank approval of $81.8 million,','Following the Inter-American Development Bank board approval of US$81.8 million,'],
   ['The Agroprosperis Bank facility features a €6.25 million exposure','The EBRD board-approved, still unsigned Agroprosperis Bank risk-sharing facility provides for exposure of up to €6.25 million'],
   ['Indonesia’s energy ministry is pushing for a Final Investment Decision on the Masela gas project by January 2027.','Indonesia’s energy ministry is targeting a Final Investment Decision on the Masela gas project by January 2027; this is a government target rather than a binding decision deadline.']
  ],
  sources:[
   'https://totalenergies.com/newsroom/papua-new-guinea-totalenergies-approves-final-investment-decision-for-papua-lng/?lang=eng',
   'https://www.bssnews.net/news-flash/457517',
   'https://www.iadb.org/en/news/chile-boost-private-investment-200-million-financing-idb',
   'https://www.iadb.org/en/who-we-are/country-offices/honduras',
   'https://www.ambito.com/uruguay/politica/el-gobierno-y-hif-global-firmaron-el-acuerdo-la-planta-paysandu-y-preven-arrancar-con-un-parque-eolico-us-350-millones-n6356183',
   'https://www.ebrd.com/home/work-with-us/projects/psd/57930.html',
   'https://www.ebrd.com/home/work-with-us/projects/psd/57006.html',
   'https://esdm.go.id/en/media-center/news-archives/dorong-fid-masela-paling-lambat-januari-2027-pemerintah-siap-fasilitasi-inpex-dan-perkuat-industri-jasa-migas-nasional'
  ]},
 {date:'2026-12-19',id:'v3-a9f3c7708e0476a4f0d7dcbe746d1470',
  expected:'add899f08d89297b769e36d6a92cbd7f50dc0b1e2640888c5a8b901a5f0d1682',
  cards:8,batch:'dec19-x-source-review-20261219',remove:'africa-axian-eaaif-renewables-2026',
  headlines:{
   'singapore-sembcorp-micron-power-2026':'Sembcorp Approves 1GW Gas Plant and Signs Micron Power Deal',
   'brazil-rota-2-julho-concession-2026':'Warehouse Wins 653km Bahia Road Concession; 19.45% Toll Discount',
   'malawi-agriculture-shock-grant-2026':'African Development Fund Approves US$30m Malawi Farm Grant',
   'egypt-resilience-reform-loan-2026':'AfDB Approves US$500m for Egypt Economic Reform Programme',
   'ecuador-energy-resilience-aiib-2026':'AIIB Approves US$100m Ecuador Energy and Resilience Reform Loan',
   'bolivia-four-financing-laws-2026':'Bolivia Senate Passes Four Financing Bills; Promulgation Pending',
   'uzbekistan-karakalpak-sement-ebrd-2026':'EBRD Lists Proposed US$27m Karakalpak Sement Loan as Exploratory'
  },
  edits:[
   ['and Sub-Saharan Africa\'s solar pipeline financing,',''],
   ["Brazil's ANTT regulatory agency has confirmed Warehouse Infra Rodovias S.A. as the successful bidder for the 306 km-road duplication-inclusive Rota 2 de Julho corridor in Bahia state, with an investment plan of R$14.33 billion over the concession and a bid tariff discount of 19.45%.","Brazil's ANTT confirmed Warehouse Infra Rodovias S.A. as winning bidder for the 653.3 km Rota 2 de Julho concession, including over 306 km of planned road duplication, with a 19.45% discount on basic tolls. ANTT reports R$14.33 billion of investments over the concession, while the Transport Ministry publishes R$23.4 billion; these different official totals are not reconciled here and must not be presented as the same measure."],
   ['https://www.sembcorp.com/sg/news-and-insights/news/2026/sembcorp-to-develop-new-1gw-power-plant-and-supply-micron-with-up-to-700mw-of-electricity/','https://www.sembcorp.com/sg/news-and-insights/news/2026/sembcorp-strengthens-singapore-portfolio-with-new-power-investments-and-long-term-power-purchase-agreements/'],
   ['The Asian Infrastructure Investment Bank approved a US$100 million financing tranche','The Asian Infrastructure Investment Bank approved a US$100 million reform-financing loan; approval does not establish signing or disbursement'],
   ['The European Bank for Reconstruction and Development disclosed a proposed US$27 million secured loan','The European Bank for Reconstruction and Development lists at the Exploratory stage a proposed US$27 million secured loan'],
   ['https://www.ebrd.com/home/work-with-us/projects/psd/57982.html','https://www.ebrd.com/home/work-with-us/projects/psd/57371.html']
  ],
  sources:[
   'https://www.sembcorp.com/sg/news-and-insights/news/2026/sembcorp-strengthens-singapore-portfolio-with-new-power-investments-and-long-term-power-purchase-agreements/',
   'https://www.gov.br/antt/pt-br/assuntos/ultimas-noticias-antt/warehouse-infra-rodovias-vence-ultimo-leilao-rodoviario-de-2026-da-antt-com-desagio-de-19-45/',
   'https://www.gov.br/transportes/pt-br/assuntos/noticias/2026/12/sob-nova-gestao-rota-2-de-julho-tera-r-23-4-bilhoes-em-investimentos-na-bahia',
   'https://www.afdb.org/en/news-and-events/african-development-fund-grants-malawi-us30-99554',
   'https://www.afdb.org/en/news-and-events/press-releases/egypt-african-development-bank-approves-500-99527',
   'https://www.aiib.org/en/projects/details/2026/approved/ecuador-energy-transition-and-economic-resilience-project.html',
   'https://www.economiayfinanzas.gob.bo/node/16773',
   'https://www.ebrd.com/home/work-with-us/projects/psd/57371.html'
  ]}
];
function replaceExactly(text,before,after) {
 if(!text.includes(before)||(!before.startsWith('https://')&&text.indexOf(before)!==text.lastIndexOf(before)))throw Error('X_REVIEW_BODY_CONFLICT');
 return text.replace(before,after);
}
export function transformDecX(asset,date){
 const p=plans.find(x=>x.date===date);
 if(!p)throw Error('X_REVIEW_DATE_INVALID');
 const cards=asset.visual_brief?.cards;
 if(!Array.isArray(cards)||cards.length!==p.cards||new Set(cards.map(x=>x.id)).size!==p.cards)throw Error('X_REVIEW_CARD_IDENTITY_CHANGED');
 const expected=new Set([...Object.keys(p.headlines),...(p.remove?[p.remove]:[])]);
 if(![...expected].every(id=>cards.some(c=>c.id===id)))throw Error('X_REVIEW_CARD_IDENTITY_CHANGED');
 const nextCards=cards.filter(c=>c.id!==p.remove).map(c=>({...c,headline:p.headlines[c.id]??c.headline}));
 let body=asset.body;
 for(const [before,after] of p.edits)body=replaceExactly(body,before,after);
 if(p.remove){
  const parts=body.split('\n\n');
  const selected=parts.filter(part=>!part.startsWith('Sub-Saharan Africa —'));
  if(selected.length!==parts.length-1)throw Error('X_REVIEW_UNVERIFIED_STORY_COUNT');
  body=selected.join('\n\n');
 }
 return {
  ...asset,body,x_media_only:true,
  visual_brief:{...asset.visual_brief,cards:nextCards},
  formation_ids:(asset.formation_ids??[]).filter(id=>id!==p.remove),
  evidence_ids:(asset.evidence_ids??[]).filter(id=>!p.remove||!id.startsWith(p.remove+':'))
 };
}
export async function reviewDec18Dec19X(workspace){
 const output=[];
 for(const p of plans){
  const row=await workspace.adapter.read(p.id);
  if(!row){output.push({date:p.date,result:'CAMPAIGN_ABSENT'});continue;}
  const state=row.value;
  if(state.editorial_batches?.[p.batch]){output.push({date:p.date,result:'ALREADY_REVIEWED'});continue;}
  const old=state.assets?.x;
  if(state.phase!=='PUBLICATION_REVIEW'||state.scan?.snapshot_date!==p.date||old?.fingerprint!==p.expected||
     fingerprint(old.asset)!==p.expected||state.decisions?.x||state.deliveries?.x){
    output.push({date:p.date,result:'NOT_ELIGIBLE'});continue;
  }
  const next=transformDecX(old.asset,p.date);
  const graphic=await renderXGraphic(next.visual_brief);
  const asset={...next,...graphic};
  const after=fingerprint(asset);
  if(after===p.expected||!graphic.visual_sha256||graphic.visual_sha256===old.asset.visual_sha256)throw Error('X_REVIEW_VISUAL_NOT_CHANGED');
  await workspace.mutate(p.id,s=>{
   if(s.editorial_batches?.[p.batch])return;
   if(s.phase!=='PUBLICATION_REVIEW'||s.assets?.x?.fingerprint!==p.expected||
      fingerprint(s.assets.x.asset)!==p.expected||s.decisions?.x||s.deliveries?.x)throw Error('X_REVIEW_STALE');
   ((s.editorial_versions??={}).x??=[]).push(structuredClone(s.assets.x));
   s.assets.x={asset,fingerprint:after};
   const at=new Date().toISOString();
   const review={batchId:p.batch,action:'REVISE',status:'HOLD',pending:true,before:p.expected,after,at,
    reason:p.remove
     ?'Rechecked all eight original cards against sources; corrected transaction stages, dates and conflicting road investment totals; removed one unverified AXIAN X card while retaining scanner evidence. Rebuilt standalone image, image only. Owner approval pending.'
     :'Rechecked all eight cards against source disclosures, corrected finance-stage descriptions and Bangladesh date; restored official IDB source and regenerated standalone image. Owner approval pending.',
    sources:p.sources};
   s.editorial_review.x=review;
   ((s.editorial_history??={}).x??=[]).push(review);
   (s.editorial_batches??={})[p.batch]={digest:fingerprint([p.expected,after,p.sources]),count:1};
   (s.events??=[]).push({type:'X_SOURCE_REVIEW_REVISED',destination_id:'x',before:p.expected,after,at,authority:'EDITORIAL_NOT_OWNER'});
  });
  output.push({date:p.date,result:'REVISED',cards:next.visual_brief.cards.length,visual_sha256:graphic.visual_sha256});
 }
 return output;
}
