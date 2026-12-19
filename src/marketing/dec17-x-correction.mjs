import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {renderXGraphic} from './x-graphic.mjs';

// Bounded repair for one known unapproved 17 December visual. No provider calls.
const id='v3-83a5ae525c64d164843bba7d5b4f736c';
const expected='dbfefaa90454f1a40c6f8ae583e7e9da5d46a88c60b7b6f9864071dc8b10308d';
const batchId='dec17-verified-x-correction-20261219';
const updates={
 'australia-mortlake-energy-hub-financial-close-2026':'Mortlake secures A$729 million debt financing for solar and battery project',
 'kazakhstan-kfp-bayan-sulu-expansion-2026':'IFC commits first US$40 million under Kazakhstan package of up to US$75 million',
 'uzbekistan-artemisya-bess-vat-bridge-2026':'Proposed €8.2 million Uzbekistan battery facility passes EBRD final review'
};
const sources=[
 'https://www.cefc.com.au/media/media-release/yanara-australia-reaches-financial-close-on-mortlake-energy-hub-stage-1/',
 'https://www.ifc.org/en/pressroom/2026/ifc-s-75-million-approved-investment-to-boost-kazakhstan-s-confectionery-and-agrib',
 'https://www.ebrd.com/home/work-with-us/projects/psd/56136.html',
 'https://policy.trade.ec.europa.eu/eu-trade-relationships-country-and-region/countries-and-regions/india_en'
];
export function updatedBody(original){
  const changes=[
    ['critical details such as full tariff schedules, rules of origin, and ratification timelines remain undisclosed.',
     'the published agreement text provides details of the trading rules, while ratification and practical implementation remain to be tracked.'],
    ['formal commencement notices, marking a milestone in state-scale hybrid renewables integration.',
     'a stated schedule for the next construction phase in January 2027, marking a financing milestone rather than evidence that the next phase has started.'],
    ['financing approval totaling $75 million with an initial $40 million tranche in tenge',
     'an approved financing package of up to US$75 million, with the first US$40 million-equivalent tranche committed in tenge'],
    ['Confirmed financing supports industrial modernization, yet disbursement timing,',
     'The first committed tranche supports industrial modernization; further commitments, disbursement timing,'],
    ['The EBRD approved a guarantee facility up to €8.2 million to bridge VAT payment obligations',
     'The EBRD project page records Passed Final Review for a proposed guaranteed facility of up to €8.2 million to bridge expected VAT payments']
  ];
  let result=original;
  for(const [oldText,newText] of changes){
    if(!result.includes(oldText))throw Error('DEC17_X_BODY_CHANGED');
    result=result.replace(oldText,newText);
  }
  return result;
}
export function updatedCards(cards){
  return cards.map(card=>({...card,headline:updates[card.id]??card.headline}));
}
export async function correctDec17X(workspace){
  const record=await workspace.adapter.read(id);
  if(!record)return 'CAMPAIGN_ABSENT';
  const state=record.value;
  if(state.editorial_batches?.[batchId])return 'ALREADY_CORRECTED';
  if(state.phase!=='PUBLICATION_REVIEW'||state.scan?.snapshot_date!=='2026-12-17'||
     state.assets?.x?.fingerprint!==expected||fingerprint(state.assets.x.asset)!==expected||
     state.editorial_review?.x?.status!=='HOLD'||
     state.editorial_review?.x?.batchId!=='dec17-x-headline-source-hold-20261219'||
     state.decisions?.x||state.deliveries?.x)return 'NOT_ELIGIBLE';
  const old=state.assets.x.asset;
  const originalCards=old.visual_brief?.cards;
  if(!Array.isArray(originalCards)||originalCards.length!==9)throw Error('DEC17_X_UNEXPECTED_CARDS');
  for(const key of Object.keys(updates))if(originalCards.filter(card=>card.id===key).length!==1)
    throw Error('DEC17_X_CARD_IDENTITY_CHANGED');
  const cards=updatedCards(originalCards);
  const brief={...old.visual_brief,cards};
  const body=updatedBody(old.body);
  const graphic=await renderXGraphic(brief);
  if(!graphic.visual_sha256||graphic.visual_sha256===old.visual_sha256)
    throw Error('DEC17_X_GRAPHIC_UNCHANGED');
  const asset={...old,body,visual_brief:brief,...graphic};
  const after=fingerprint(asset);
  return workspace.mutate(id,s=>{
    if(s.editorial_batches?.[batchId])return;
    if(s.phase!=='PUBLICATION_REVIEW'||s.assets?.x?.fingerprint!==expected||
       fingerprint(s.assets.x.asset)!==expected||s.editorial_review?.x?.status!=='HOLD'||
       s.decisions?.x||s.deliveries?.x)throw Error('DEC17_X_STALE_ASSET');
    (s.editorial_versions??={}).x??=[];
    s.editorial_versions.x.push(structuredClone(s.assets.x));
    s.assets.x={asset,fingerprint:after};
    const review={batchId,action:'REVISE',status:'HOLD',pending:true,before:expected,after,
      at:new Date().toISOString(),sources,
      reason:'Corrected three misleading transaction-stage headlines and corresponding prose using primary CEFC, IFC and EBRD disclosures. Verified the India-EU signature against the European Commission. Re-rendered standalone graphic without accompanying-post footer. Original nine discovery identities preserved. Owner posting approval remains outstanding.'};
    s.editorial_review.x=review;
    ((s.editorial_history??={}).x??=[]).push(review);
    (s.editorial_batches??={})[batchId]={digest:fingerprint([expected,after,sources]),count:1};
    (s.events??=[]).push({type:'X_EDITORIAL_CORRECTION',destination_id:'x',before:expected,after,at:review.at,authority:'EDITORIAL_NOT_OWNER'});
  }).then(()=> 'CORRECTED');
}
