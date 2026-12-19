import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {composeSavedX} from '../../vendor/emradar-v3-authoritative/clean/x-package.js';
import {renderXGraphic} from './x-graphic.mjs';

const campaign='v3-4eaebbabfec01ef29142da12d771f932';
const expected='f417b97972a9d5120640f5d3ce965d0197aa9d25b8657b282b5bb29ce7de3033';
const repair='dec06-x-formation-card';
const draft={
  lead:'An auction award, a bank guarantee and a board approval all move markets. They move them at different speeds. Today’s five signals show where the next real decision sits.',
  stories:[
    {id:'brazil-battery-storage-auction-cycle-2026',headline:'Brazil awards about 3 GW of battery storage',
      commentary:'Brazil awarded about 3 GW across 93 storage projects. EPE’s results show 69 projects in the national product with local-content rules and 24 in the open product without them. BNDES validates local content. The commercial question is whether the two tracks produce different supplier networks. Watch signed equipment orders and local production commitments.',
      sources:['brazil-battery-storage-auction-cycle-2026:0','brazil-battery-storage-auction-cycle-2026:1','brazil-battery-storage-auction-cycle-2026:2']},
    {id:'baltic-luminor-synthetic-securitisation-2026',headline:'Luminor signs a credit protection deal',
      commentary:'Luminor and EBRD signed a €35.6m guarantee referencing a €792m loan portfolio. Private investors take a junior layer while Luminor retains first-loss and senior exposure. The useful measure is whether that protection translates into additional lending to Baltic firms. Watch the first allocation report.',
      sources:['baltic-luminor-synthetic-securitisation-2026:0']},
    {id:'morocco-manara-saf-finance-2026',headline:'Manara aviation fuel project clears EBRD board',
      commentary:'EBRD’s board approved Project Manara at Nador West Med. The planned 200,000-tonne-per-year sustainable aviation fuel plant brings together EBRD, Green Climate Fund and EU risk support around Green Sky Capital Manara. A financing structure can share risk. Feedstock and offtake terms will help determine how much risk remains. Watch for signed finance and construction milestones.',
      sources:['morocco-manara-saf-finance-2026:0','morocco-manara-saf-finance-2026:1']},
    {id:'georgia-rail-rolling-stock-2026',headline:'Georgia lines up its next rail fleet upgrade',
      commentary:'ADB approved €219m for Georgian Railway’s electric locomotives, passenger trains and supporting reforms. Track upgrades can lift theoretical capacity. Fleet availability helps determine whether that translates into dependable service. Upcoming rolling-stock tenders will show what capacity operators can actually add.',
      sources:['georgia-rail-rolling-stock-2026:0','georgia-rail-rolling-stock-2026:1']},
    {id:'bangladesh-high-value-crop-credit-2026',headline:'Bangladesh targets finance for the cold chain',
      commentary:'ADB approved a $100m loan that includes a $60m credit line for at least 800 agricultural SMEs. The point to watch is which lenders can turn that wholesale finance into loans for cold storage, grading and processing. Their first allocations will show where financing reaches businesses that can reduce post-harvest losses.',
      sources:['bangladesh-high-value-crop-credit-2026:0']}
  ],
  follow:'Follow EMRADAR for the tenders, contracts and lending decisions that tell us whether today’s announcements turn into operating markets.'
};

export async function buildDec06X(state){
  const next=composeSavedX(state,draft);
  return {...next,...await renderXGraphic(next.visual_brief)};
}

export async function repairDec06X(workspace){
  const {adapter}=workspace;
  for(let attempt=0;attempt<4;attempt++){
    const row=await adapter.read(campaign);
    if(!row)return 'CAMPAIGN_ABSENT';
    const state=row.value;
    const prior=state.assets?.x;
    const hold=state.editorial_review?.x;
    if(hold?.batchId===repair)return 'ALREADY_REPAIRED';
    if(state.phase!=='PUBLICATION_REVIEW'||state.scan?.snapshot_date!=='2026-12-06'||
      prior?.fingerprint!==expected||fingerprint(prior.asset)!==expected||state.decisions?.x||state.deliveries?.x||
      hold?.status!=='HOLD'||hold.after!==expected||hold.batchId!=='dec06-editorial-review-v1')return 'ORIGINAL_X_CHANGED';
    const next=await buildDec06X(state);
    workspace.save(state,'x',expected,{body:next.body},undefined,next);
    const record={batchId:repair,action:'REVISE',status:'HOLD',pending:true,
      reason:'Replaced the scan transcription with sourced editorial commentary and the EMRADAR formation card. Owner decision is pending.',
      sources:[...new Set(next.body.match(/https:\/\/[^\s]+/g))],before:expected,after:state.assets.x.fingerprint,at:new Date().toISOString()};
    state.editorial_review.x=record;
    ((state.editorial_history??={}).x??=[]).push(record);
    if(await adapter.compareAndSwap(campaign,row.version,state))return 'SAVED';
  }
  throw Error('DEC06_X_CONCURRENT_UPDATE');
}
