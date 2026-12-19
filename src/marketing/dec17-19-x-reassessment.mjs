import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {renderXGraphic} from './x-graphic.mjs';

// Bounded, source-specific correction of two existing, unapproved X packages.
// Never re-scan, create campaigns, change publisher proposals or approve/post X.
const campaigns={
 '2026-12-18':{
  id:'v3-2a51316985e44d207504a381508185ac',
  expected:'0a6c494738ffa9ce6e932644c1aec2fb342122ce9b301c3cd90ef3bf8c8fa3c8',
  stories:[
   ['papua-lng-fid-2026','Papua LNG reaches final investment decision; partners target 2031 start-up',
    'Partners announced final investment decision on Papua LNG. Santos reported a US$13.85 billion gross capital budget, while partner capacity estimates differ between approximately 5.6 and 6 Mtpa. Financing completion and construction mobilisation remain separate milestones. Watch the financing commitments and major contractor awards.'],
   ['bangladesh-hsia-terminal3-operations-2026','Dhaka airport Terminal 3 begins phased commercial operations',
    'Bangladesh reported Terminal 3 inauguration and its first scheduled commercial departure. A four-company operating consortium has a 15-year concession; the initial flight does not establish full terminal utilisation. Watch passenger migration, cargo operations and concession revenue reporting.'],
   ['chile-unified-sectoral-permits-2026','IDB approves US$200m loan for Chile sectoral-permits reform',
    'IDB approved a US$200 million policy-based loan for Chile to implement its sectoral authorisation law and gradually integrate agencies into a unified permits information system. Approval is not evidence that the new platform is fully operational. Watch agency onboarding, procurement and measured permit-processing times.'],
   ['honduras-gracias-a-dios-minigrids-2026','IDB approves US$81.8m for Honduras mini-grid and electricity-access programme',
    'IDB approved US$81.8 million for electricity access in Gracias a Dios, including resilient mini-grids, storage, household connections and productive-use support. Tender awards, operating arrangements and actual connections remain to be verified.'],
   ['uruguay-hif-paysandu-efuels-2026','Uruguay and HIF Global sign agreement; 250 MW wind phase planned',
    'Uruguay and HIF Global signed a government agreement concerning the Paysandu e-fuels development, with an initial 250 MW wind phase reported. This is not final investment approval or completed construction of the e-fuels plant. Watch financing, environmental permits, power purchase agreements and signed offtake.'],
   ['etex-nigeria-ukraine-schuldschein-2026','EBRD lists €50m participation in Etex financing for Nigeria and Ukraine',
    'EBRD lists its €50 million Schuldschein participation as Implementing. Expected uses include future plasterboard development in Nigeria and plasterboard and modular building investment in Ukraine; the country-level spending allocation and Nigeria greenfield site are not established by the disclosure.'],
   ['ukraine-agroprosperis-risk-sharing-2026','EBRD board approves up to €6.25m Agroprosperis risk-sharing cover',
    'EBRD lists the Agroprosperis facility as Board Approved, not Signed. The unfunded risk-sharing cover of up to €6.25 million would support a covered loan portfolio of up to €20 million. It is not a €6.25 million cash credit line or evidence that sub-loans have been made.'],
   ['indonesia-masela-fid-window-2026','Indonesia targets Masela gas FID by January 2027',
    'Indonesia’s energy ministry is pushing for Masela final investment decision by January 2027, with engineering reported complete and an EPCI tender targeted for April 2027. This is a government objective, not a binding FID deadline or sponsor commitment. Contractor localisation remains contested.']
  ],
  additionalSources:{
   'chile-unified-sectoral-permits-2026':['https://www.iadb.org/en/news/chile-boost-private-investment-200-million-financing-idb']
  }
 },
 '2026-12-19':{
  id:'v3-a9f3c7708e0476a4f0d7dcbe746d1470',
  expected:'add899f08d89297b769e36d6a92cbd7f50dc0b1e2640888c5a8b901a5f0d1682',
  stories:[
   ['singapore-sembcorp-micron-power-2026','Sembcorp approves 1 GW power plant and signs future Micron supply agreement',
    'Sembcorp announced board approval for a new 1 GW combined-cycle power plant and a power purchase agreement supplying up to 700 MW to Micron from 2028 through 2042. Neither announcement establishes completed construction or electricity already delivered. Watch permits, contractors and commissioning.'],
   ['brazil-rota-2-julho-concession-2026','Warehouse Infra Rodovias wins 653 km Bahia road concession auction',
    'Brazilian regulator ANTT reported Warehouse Infra Rodovias as winner of the Rota 2 de Julho auction, covering 653.3 km, with a 19.45% tariff discount and R$14.33 billion of planned investments over 30 years. More than 306 km is slated for duplication; that figure is not the total route length. Contract signing and works are subsequent steps.'],
   ['africa-axian-eaaif-renewables-2026','EAAIF announces US$50m follow-on financing for AXIAN renewable pipeline',
    'EAAIF announced US$50 million in follow-on financing to support AXIAN Energy’s roughly 430 MW solar and 60 MWh storage pipeline across six projects. Financing the pipeline is not evidence all six assets are permitted, contracted or operational. Watch project-level disclosures and commissioning.'],
   ['malawi-agriculture-shock-grant-2026','African Development Fund approves US$30m Malawi agriculture grant',
    'African Development Fund announced approval of a US$30 million grant for Malawi’s 2026/27 farm season, including digital payments and soil-health activities. This is an approval milestone, not proof of funds distributed to farmers or of agricultural output improvements.'],
   ['egypt-resilience-reform-loan-2026','AfDB approves US$500m loan for Egypt fiscal and energy reforms',
    'AfDB approved a US$500 million concessional reform loan supporting Egypt’s fiscal resilience and targets linked to renewable installed capacity and fertiliser efficiency. The loan is not funding proof for specific renewable construction projects. Track policy actions, disbursements and tender outcomes separately.'],
   ['ecuador-energy-resilience-aiib-2026','AIIB approves US$100m Ecuador energy-resilience reform financing',
    'AIIB approved US$100 million to co-finance Ecuador’s energy-transition and economic-resilience reform programme. Approval is not evidence the full amount was signed or disbursed. Monitor effectiveness dates, actual drawdowns and measurable reform outcomes.'],
   ['bolivia-four-financing-laws-2026','Bolivian Senate approves four external financing bills; promulgation next',
    'Bolivia’s ministry reported four external-financing bills approved by both chambers, with promulgation still pending. Legislative passage alone does not mean the financing has been drawn or contracts awarded. Track promulgation and lender-level implementation.'],
   ['uzbekistan-karakalpak-sement-ebrd-2026','EBRD discloses proposed US$27m loan for Karakalpak Sement',
    'EBRD disclosed a proposed US$27 million secured loan for Karakalpak Sement’s industrial energy-efficiency upgrades, including waste-heat recovery. A proposal is not a signed facility or evidence of disbursement. Watch approval, financing signature and equipment procurement.']
  ]
 }
};
const batchId='dec18-19-x-reassessment-20261219';
export function reassessmentHeadlines(date){
 const spec=campaigns[date];
 if(!spec)throw Error('X_REASSESSMENT_DATE_INVALID');
 return Object.fromEntries(spec.stories.map(([id,headline])=>[id,headline]));
}


export function reassessmentBrief(date,state){
 const spec=campaigns[date];
 if(!spec)throw Error('X_REASSESSMENT_DATE_INVALID');
 const entry=state.assets?.x;
 if(entry?.fingerprint!==spec.expected||fingerprint(entry.asset)!==spec.expected)
   throw Error('X_REASSESSMENT_STALE_ASSET');
 const cards=entry.asset.visual_brief?.cards;
 if(!Array.isArray(cards)||cards.length!==spec.stories.length)throw Error('X_REASSESSMENT_CARD_COUNT');
 const replacements=new Map(spec.stories.map(([id,headline,commentary])=>[id,{headline,commentary}]));
 if(new Set(cards.map(c=>c.id)).size!==cards.length || cards.some(c=>!replacements.has(c.id)))throw Error('X_REASSESSMENT_IDENTITY');
 const records=state.preparation_input?.document?.records??[];
 const paragraphs=[],urls=[];
 for(const card of cards){
  const record=records.find(r=>r.id===card.id);
  if(!record||!Array.isArray(record.evidence)||!record.evidence.length)throw Error('X_REASSESSMENT_EVIDENCE_MISSING');
  const {commentary}=replacements.get(card.id);
  const sources=[...new Set([...record.evidence.map(e=>e.url??e.source_url),...(spec.additionalSources?.[card.id]??[])])]
   .filter(u=>typeof u==='string'&&u.startsWith('https://'));
  if(!sources.length)throw Error('X_REASSESSMENT_EVIDENCE_MISSING');
  urls.push(...sources);
  paragraphs.push(card.location+' — '+commentary+'\n'+sources.join('\n'));
 }
 const lead='EMRADAR · '+date+' — Eight evidence-led developments. The relevant milestone is distinguished from what still needs funding, contracts, construction or delivery.';
 const follow='Watch the next documented decisions and operational results, not the headline alone.';
 const body=[lead,...paragraphs,follow].join('\n\n');
 return {body,cards:cards.map(c=>({...c,headline:replacements.get(c.id).headline})),sources:[...new Set(urls)]};
}

export async function reassessSavedX(workspace,date){
 const spec=campaigns[date];
 if(!spec)throw Error('X_REASSESSMENT_DATE_INVALID');
 const row=await workspace.adapter.read(spec.id);
 if(!row)return 'CAMPAIGN_ABSENT';
 const state=row.value;
 if(state.editorial_batches?.[batchId])return 'ALREADY_REASSESSED';
 if(state.phase!=='PUBLICATION_REVIEW'||state.scan?.snapshot_date!==date||
   state.assets?.x?.fingerprint!==spec.expected||
   state.decisions?.x||state.deliveries?.x)return 'NOT_ELIGIBLE';
 const brief=reassessmentBrief(date,state);
 const original=state.assets.x.asset;
 const visual_brief={...original.visual_brief,cards:brief.cards};
 const graphic=await renderXGraphic(visual_brief);
 if(!graphic.visual_sha256||graphic.visual_sha256===original.visual_sha256)
  throw Error('X_REASSESSMENT_GRAPHIC_UNCHANGED');
 const asset={...original,body:brief.body,visual_brief,...graphic,x_media_only:true};
 const after=fingerprint(asset);
 await workspace.mutate(spec.id,s=>{
  if(s.editorial_batches?.[batchId])return;
  if(s.phase!=='PUBLICATION_REVIEW'||s.assets?.x?.fingerprint!==spec.expected||
     fingerprint(s.assets.x.asset)!==spec.expected||s.decisions?.x||s.deliveries?.x)
     throw Error('X_REASSESSMENT_STALE_ASSET');
  ((s.editorial_versions??={}).x??=[]).push(structuredClone(s.assets.x));
  s.assets.x={asset,fingerprint:after};
  const at=new Date().toISOString();
  const review={batchId,action:'REVISE',status:'READY',before:spec.expected,after,at,
    reason:'All eight X discoveries re-assessed to the four editorial criteria. Corrected stage, instrument, scale and timing claims; retained dated evidence and unknowns. Re-rendered image with no accompanying-post promise. Media only on X; research body retained privately. No owner approval.',
    sources:brief.sources.slice(0,15)};
  s.editorial_review.x=review;
  ((s.editorial_history??={}).x??=[]).push(review);
  (s.editorial_batches??={})[batchId]={digest:fingerprint([spec.expected,after,brief.sources]),count:1};
  (s.events??=[]).push({type:'X_EDITORIAL_REASSESSMENT',destination_id:'x',before:spec.expected,after,at,authority:'EDITORIAL_NOT_OWNER'});
 });
 return 'REASSESSED_READY';
}
