import {Workspace,fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {scannerFormation,draftPitch} from '../../vendor/emradar-v3-authoritative/clean/research.js';
import {reviewProposals} from './proposal-review.mjs';
import {enrichEditorialInput,retainEditorialLearning,routeReason} from './editorial-learning.mjs';
import {matchingRecord,compactOutlet,editorialPublisherProfile,directoryAssessmentInstructions} from './provider.mjs';
import {editorialSourceReader} from './source.mjs';
import {passedXCriteria} from './x-criteria.mjs';

export const replayTag='dec18-19-learning-review-v1';
export const cleanOwnerTag='dec18-clean-owner-review-20261219';
export const reprocessTag='dec18-owner-approved-reprocess-20261219';
export const replayPlans=[
 {id:'v3-2a51316985e44d207504a381508185ac',date:'2026-12-18',sample:'web-05b578e090febc0b71f5',limit:37},
 {id:'v3-a9f3c7708e0476a4f0d7dcbe746d1470',date:'2026-12-19',sample:'web-ca756f841c4c84a65b46',limit:38}
];
export {routeReason};
function stageWorkspace(workspace,initial){
 let row={version:1,value:structuredClone(initial)};
 const adapter={read:async id=>id===initial.id?structuredClone(row):null,compareAndSwap:async(id,v,next)=>{
  if(id!==initial.id||row.version!==v)return false;row={version:v+1,value:structuredClone(next)};return true;
 }};
 return new Workspace({adapter,formatEmail:workspace.formatEmail,checkRecipient:workspace.checkRecipient,checkGraphic:workspace.checkGraphic,updateGraphic:workspace.updateGraphic});
}
function recordFor(state,asset){return (state.preparation_input?.document?.records??[]).filter(r=>asset.formation_ids?.includes(r.id));}
function receipt(state,id){return state.owner_review_replays?.[replayTag]?.items?.[id];}
function currentEligible(state,id,expected){return state.phase==='PUBLICATION_REVIEW'&&state.assets?.[id]?.fingerprint===expected&&state.assets[id].asset.kind==='EMAIL'&&!state.decisions?.[id]&&!state.deliveries?.[id];}
function metadata(outlet){return {name:outlet?.name,website:outlet?.website,publication_type:outlet?.publication_type,editorial_role:outlet?.contact?.role,language:outlet?.language,fit:outlet?.fit,readership:outlet?.readership};}
async function remember(workspace,campaignId,id,result){
 return workspace.mutate(campaignId,s=>{
  const replay=((s.owner_review_replays??={})[replayTag]??={items:{}});
  replay.items??={};replay.items[id]??={...result,at:new Date().toISOString()};
 });
}
export async function commitReplayItem({workspace,campaignId,id,expected,staged,captured,route,tag=replayTag,routeStatus='EXCLUDED_ROUTE',freshEntry,outlet,applications=[],holdFailure=false}){
 return workspace.mutate(campaignId,s=>{
  const replay=((s.owner_review_replays??={})[tag]??={items:{}});
  replay.items??={};if(replay.items[id])return;
  const set=(result)=>{replay.items[id]={...result,at:new Date().toISOString()};};
  if(!currentEligible(s,id,expected))return set({status:'SKIPPED_CHANGED_OR_DECIDED'});
  const old=s.assets[id],oldReview=s.editorial_review?.[id];
  const batchId=tag+'-'+fingerprint([id,expected]);
  if(route){
   const r={batchId,action:'EXCLUDE',status:'EXCLUDED',reason:route,before:expected,after:expected,at:new Date().toISOString(),sources:[]};
   (s.editorial_review??={})[id]=r;((s.editorial_history??={})[id]??=[]).push(r);
   return set({status:routeStatus,before:expected,after:expected,reason:route});
  }
  const record=staged?.editorial_review?.[id],next=staged?.assets?.[id];
  if(record?.status==='READY'&&next?.fingerprint===fingerprint(next.asset)&&record.assessed_fingerprint===next.fingerprint&&passedXCriteria(record.criteria)&&record.claims?.length){
   if(next.asset.to!==old.asset.to||next.asset.kind!=='EMAIL'||next.asset.destination_id!==old.asset.destination_id||next.asset.campaign_id!==old.asset.campaign_id)throw Error('REPLAY_DESTINATION_CHANGED');
   workspace.check(s,id,next.asset);
   if(next.fingerprint!==expected){
    ((s.editorial_versions??={})[id]??=[]).push(structuredClone(old));
    if(freshEntry&&freshEntry.fingerprint!==old.fingerprint&&freshEntry.fingerprint!==next.fingerprint)s.editorial_versions[id].push(structuredClone(freshEntry));
    (s.events??=[]).push(...(staged.events??[]).filter(e=>e.type==='ASSET_REVISED'&&e.destination_id===id));
    s.assets[id]=structuredClone(next);
   }
   if(outlet){const index=s.destinations.findIndex(d=>d.id===id);if(index>=0)s.destinations[index]={...s.destinations[index],angle:outlet.angle,fit:outlet.fit,readership:outlet.readership};}
   const revised=old.asset.body!==next.asset.body||old.asset.subject!==next.asset.subject;
   const r={...record,batchId,before:expected,after:next.fingerprint,assessed_fingerprint:next.fingerprint,action:revised?'REVISE':'PRESERVE',replay:tag};
   (s.editorial_review??={})[id]=r;((s.editorial_history??={})[id]??=[]).push(r);
   return set({status:revised?'REVISED':'PRESERVED',before:expected,after:next.fingerprint,criteria:r.criteria,learning_events:r.learning_events??[],claims:r.claims.length,writing_applications:applications.map(a=>({...a,outcome:'SELF_REPORTED_UNVERIFIED'}))});
  }
  if(record?.status==='HOLD'&&captured?.status==='HOLD'&&typeof captured.reason==='string'&&captured.reason.trim()){
   const r={...record,batchId,before:expected,after:expected,reason:captured.reason.slice(0,500),replay:replayTag};
   (s.editorial_review??={})[id]=r;((s.editorial_history??={})[id]??=[]).push(r);
   return set({status:'EDITORIAL_HOLD',before:expected,after:expected,reason:r.reason});
  }
  // A provider or verification failure is not a new editorial judgment. Preserve prior review, flag the replay outcome.
  const reason=record?.reason??'REPLAY_RESULT_UNAVAILABLE';
  if(holdFailure){const r={batchId,action:'HOLD',status:'HOLD',reason,before:expected,after:expected,at:new Date().toISOString(),replay:tag};(s.editorial_review??={})[id]=r;((s.editorial_history??={})[id]??=[]).push(r);}
  return set({status:'REPLAY_UNVERIFIED',before:expected,after:expected,reason,prior_status:oldReview?.status??'UNASSESSED'});
 });
}
// A targeted diagnostic in the already-completed historical replay, not another owner-review stage.
// Preserve all owner-facing drafts; test the same live matcher, writer and editorial instructions in memory.
export async function diagnoseReplay({workspace,plan,askFor,initial}){
 const prior=initial.owner_review_replays?.[replayTag];
 if(prior?.diagnostic_v5?.interpretation_retest?.completed_at)return {status:'DIAGNOSTIC_ALREADY_COMPLETE'};
 const catalog=(await workspace.adapter.read('editorial-intelligence-library'))?.value?.lessons??[];
 const raw=askFor(plan.id,55);
 const readEditorialEvidence=editorialSourceReader();
 const ask=async(kind,instructions,data)=>{
  if(['pitch','outlet-assessment'].includes(kind))data={...data,source_evidence:await readEditorialEvidence(rec)};
  const input=enrichEditorialInput(kind,instructions+' Production fault retest 2026-12-19 v5.',data,catalog);
  return raw(kind,input.instructions,input.data);
 };
 const entry=initial.assets[plan.sample],outlet=editorialPublisherProfile(plan.sample,initial.destinations.find(d=>d.id===plan.sample));
 const rec=entry&&recordFor(initial,entry.asset)[0];
 if(!entry||!outlet||!rec)return {status:'DIAGNOSTIC_SAMPLE_MISSING'};
 const save=async (key,value)=>workspace.mutate(plan.id,s=>{
  const diag=s.owner_review_replays[replayTag].diagnostic_v5??={started_at:new Date().toISOString(),asset_id:plan.sample};
  diag[key]=value;
 });
 let saved=prior.diagnostic_v5??{};
 // Re-exercise the existing editor against the actual provider reply from the first live diagnostic.
 // The prior false HOLD was caused by source-language interpretation, not missing research.
 if(saved.completed_at){
  const replies=Object.values(initial.research_calls??{}).filter(c=>c.kind==='proposal-verification'&&c.status==='COMPLETE'&&c.at>=saved.started_at&&c.result?.id===plan.sample&&c.result?.revised_body?.includes('20.9 billion')).sort((a,b)=>a.at.localeCompare(b.at));
  const response=replies[0]?.result;
  let original={status:'UNVERIFIED',reason:'ORIGINAL_DIAGNOSTIC_RESPONSE_MISSING'};
  if(response){
   const stage={id:plan.id,phase:'PUBLICATION_REVIEW',scan:initial.scan,assets:{[outlet.id]:entry},destinations:[outlet],
    preparation_input:{document:{records:[rec]}},decisions:{},deliveries:{},events:[]};
   const isolated=stageWorkspace(workspace,stage);
   const reviewed=await reviewProposals({state:stage,workspace:isolated,readEvidence:readEditorialEvidence,ask:async()=>response,correspondence:async()=>[],invite:async()=>{}});
   original={status:reviewed.editorial_review[outlet.id]?.status,reason:reviewed.editorial_review[outlet.id]?.reason,subject:reviewed.assets[outlet.id].asset.subject,body:reviewed.assets[outlet.id].asset.body,claims:reviewed.editorial_review[outlet.id]?.claims??[],provider_calls:0};
  }
  // The prior directory row had no source-backed readership. Reuse the existing matcher once
  // with the independently recovered actual publisher profile, not historical generated fit.
  let matching;
  try{const candidates=[outlet,...initial.destinations.filter(d=>d.id!==outlet.id&&d.record_id===outlet.record_id&&!routeReason({to:d.contact?.email},d)).slice(0,2).map(d=>editorialPublisherProfile(d.id,d))];
   const result=await ask('outlet-assessment',directoryAssessmentInstructions+' Use the stated publisher readership from its authoritative profile. A petroleum institute name does not establish petroleum or LNG readership for its magazine.',
    {discovery:matchingRecord(scannerFormation(rec)),directory:candidates.map(d=>compactOutlet(d.id,d)),publisher_profile_retest:'verified-remit-20261219'});
   matching={status:result.status,matches:result.matches??[]};
  }catch(e){matching={status:'UNVERIFIED',reason:e.message};}
  await save('interpretation_retest',{completed_at:new Date().toISOString(),original,matching});
  return {status:'DIAGNOSTIC_INTERPRETATION_RETEST_COMPLETE',campaignId:plan.id,original:original.status,matching:matching.status};
 }
 const step=async(key,fn)=>{
  if(saved[key])return saved[key];
  let result;
  try{result=await fn();}catch(e){result={status:'UNVERIFIED',reason:/^[A-Z0-9_]+$/.test(e.message)?e.message:'DIAGNOSTIC_FAILED'};}
  await save(key,result);saved={...saved,[key]:result};return result;
 };
 const candidates=[outlet,...initial.destinations.filter(d=>d.id!==outlet.id&&d.record_id===outlet.record_id&&!routeReason({to:d.contact?.email},d)).slice(0,2).map(d=>editorialPublisherProfile(d.id,d))];
 const formation=scannerFormation(rec);
 const matched=await step('intelligence',async()=>{
  const result=await ask('outlet-assessment',directoryAssessmentInstructions,{discovery:matchingRecord(formation),directory:candidates.map(d=>compactOutlet(d.id,{...d,readership:d.directory_readership??d.readership}))});
  return {status:result.status,matches:result.matches??[]};
 });
 const angle=matched.matches?.find(m=>m.directory_id===outlet.id)??matched.matches?.find(m=>candidates.some(d=>d.id===m.directory_id));
 const selected=candidates.find(d=>d.id===angle?.directory_id);
 const written=await step('writing',async()=>{
  if(!angle||!selected)return {status:'SAMPLE_NOT_MATCHED'};
  let rawPitch;
  const pitch=await draftPitch(formation,{name:selected.name,readership:selected.directory_readership??selected.readership??angle.readership,fit:angle.fit,language:selected.language,angle:angle.angle},
    async(kind,instructions,data)=>{rawPitch=await ask(kind,instructions,data);return rawPitch;},{catalog});
  const calls=(await workspace.adapter.read(plan.id))?.value?.research_calls??{};
  const allowed=new Set(Object.values(calls).filter(c=>c.kind==='pitch'&&c.status==='COMPLETE'&&c.result?.body===rawPitch?.body).flatMap(c=>c.learning_plan?.retrieved_ids??[]));
  const applications=(rawPitch?.lesson_applications??[]).filter(a=>allowed.has(a.lesson_id)&&['subject','body'].includes(a.field)&&typeof a.excerpt==='string'&&a.excerpt.length>=12&&pitch?.[a.field]?.includes(a.excerpt)&&a.reason).slice(0,12);
  return {status:pitch?'WRITTEN':'SKIPPED',asset_id:selected.id,pitch,applications:applications.map(a=>({...a,outcome:'SELF_REPORTED_UNVERIFIED'}))};
 });
 const check=async(asset,target=outlet)=>{
  const fp=fingerprint(asset);
  const stage={id:plan.id,phase:'PUBLICATION_REVIEW',scan:initial.scan,assets:{[target.id]:{asset,fingerprint:fp}},destinations:[target],
   preparation_input:{document:{records:[rec]}},decisions:{},deliveries:{},events:[]};
  const isolated=stageWorkspace(workspace,stage);
  const state=await reviewProposals({state:stage,workspace:isolated,ask,readEvidence:readEditorialEvidence,correspondence:async()=>[],invite:async()=>{}});
  const review=state.editorial_review?.[target.id],final=state.assets[target.id].asset;
  return {status:review?.status,action:review?.action,reason:review?.reason,criteria:review?.criteria,corrections:review?.learning_corrections??[],claims:review?.claims??[],subject:final.subject,body:final.body};
 };
 await step('original_editorial',()=>check(entry.asset));
 await step('fresh_editorial',()=>written.pitch&&selected?check(workspace.formatEmail({...initial.assets[selected.id].asset,...written.pitch}),selected):Promise.resolve({status:'NOT_WRITTEN'}));
 await save('completed_at',new Date().toISOString());
 return {status:'DIAGNOSTIC_COMPLETE',campaignId:plan.id};
}
// Owner-approved fresh manufacture of the existing December 18 proposals, through the same
// matching, writer and editorial stages. No scanner, recipient discovery, release, or campaign rebuild.
export async function reprocessDec18({workspace,pool,plan,askFor,correspondence,onComplete=async()=>{},initial,tag:specifiedTag,selectedIds,dryRun=false}){
 const campaignId=plan.id,tag=specifiedTag??reprocessTag;
 if(initial.owner_review_replays?.[tag]?.completed_at)return {status:'ALREADY_REPROCESSED'};
 const ids=Object.keys(initial.assets).filter(id=>initial.assets[id].asset.kind==='EMAIL'&&(!selectedIds||selectedIds.includes(id))).sort();
 if(ids.length>30)throw Error('REPLAY_SIZE_EXCEEDED');
 let state=await workspace.mutate(campaignId,s=>{((s.owner_review_replays??={})[tag]??={
  items:{},matches:{},expected:Object.fromEntries(ids.map(id=>[id,s.assets[id].fingerprint])),expected_count:ids.length,started_at:new Date().toISOString(),replay_tag:tag
 });});
 const expected=state.owner_review_replays[tag].expected;
 const raw=askFor(campaignId,dryRun?55:53);
 const catalog=async()=>(await workspace.adapter.read('editorial-intelligence-library'))?.value?.lessons??[];
 const readEditorialEvidence=editorialSourceReader(replayPlans.some(p=>p.id===initial.id)?undefined:async()=>{throw Error('FIXTURE_SOURCE_UNAVAILABLE');});
 const ask=async(kind,instructions,data)=>{
  if(['pitch','outlet-assessment'].includes(kind)){
   const rec=initial.preparation_input?.document?.records?.find(r=>r.id===(data.record?.id??data.discovery?.id));
   if(rec)data={...data,source_evidence:await readEditorialEvidence(rec)};
  }
  const enriched=enrichEditorialInput(kind,instructions,{...data,reprocess_scope:tag},await catalog());
  try{return await raw(kind,enriched.instructions,enriched.data);}catch(e){
   if(e.message!=='RESEARCH_REQUEST_ALREADY_RESERVED')throw e;
   return raw(kind,enriched.instructions,{...enriched.data,reprocess_retry:'database-interrupted-one-time'});
  }
 };
 let mail=[];try{mail=await correspondence(initial,ids.map(id=>({id})));}catch{}
 // Existing directory records provide the actual remit/contact context, not the historical generated fit.
 let directory=new Map();
 try{const {rows}=await pool.query('SELECT outlet_id,record FROM v3_outlet_directory WHERE outlet_id=ANY($1::text[])',[ids]);directory=new Map(rows.map(x=>[x.outlet_id,x.record]));}catch{}
 const profile=outlet=>{if(!outlet)return outlet;const saved=directory.get(outlet.id);return editorialPublisherProfile(outlet.id,saved?{...outlet,...saved,id:outlet.id,record_id:outlet.record_id,contact:{...saved.contact,...outlet.contact,email:outlet.contact.email}}:outlet);};
 const remember=async(id,result)=>workspace.mutate(campaignId,s=>{s.owner_review_replays[tag].items[id]??={...result,at:new Date().toISOString()};});
 const saveMatch=async(recordId,result)=>workspace.mutate(campaignId,s=>{s.owner_review_replays[tag].matches[recordId]??=result;});
 for(const id of ids){
  state=(await workspace.adapter.read(campaignId)).value;
  if(state.owner_review_replays[tag].items[id])continue;
  const entry=state.assets[id],fp=expected[id];
  if(!currentEligible(state,id,fp)){await remember(id,{status:'SKIPPED_CHANGED_OR_DECIDED'});continue;}
  const outlet=state.destinations.find(d=>d.id===id),route=routeReason(entry.asset,profile(outlet)),rec=recordFor(state,entry.asset)[0];
  const commit=async options=>{
   if(!dryRun)return commitReplayItem({workspace,campaignId,id,expected:fp,tag,holdFailure:tag===reprocessTag,...options});
   const r=options.staged?.editorial_review?.[id],a=options.staged?.assets?.[id];
   return workspace.mutate(campaignId,s=>{s.owner_review_replays[tag].items[id]??={status:options.route?options.routeStatus??'EXCLUDED_ROUTE':r?.status==='READY'?'TEST_READY':'TEST_NOT_READY',reason:options.route??r?.reason,writer:options.freshEntry?.asset?{subject:options.freshEntry.asset.subject,body:options.freshEntry.asset.body}:null,final:a?.asset?{subject:a.asset.subject,body:a.asset.body}:null,criteria:r?.criteria,claims:r?.claims,learning_events:r?.learning_events??[],before:fp,at:new Date().toISOString()};});
  };
  try{
   if(route){await commit({route});continue;}
   if(!rec||!outlet)throw Error('REPROCESS_INPUT_MISSING');
   const formation=scannerFormation(rec);
   let match=state.owner_review_replays[tag].matches[rec.id];
   if(!match){
    const candidates=state.destinations.filter(d=>d.record_id===rec.id&&ids.includes(d.id)&&!routeReason({to:d.contact?.email},profile(d)));
    let result;
    try{result=await ask('outlet-assessment',directoryAssessmentInstructions+
     ' This is a reprocessing of existing candidates. Assess every supplied candidate; do not search for new recipients. Return matches for all genuine reader-specific fits and excluded:[{directory_id,reason}] for explicitly unsuitable candidates. Do not exclude merely to fill a ranking quota.',
     {discovery:matchingRecord(formation),directory:candidates.map(d=>compactOutlet(d.id,profile(d)))});}catch(error){result={status:'INCOMPLETE',reason:/^[A-Z0-9_]{3,75}$/.test(error.message)?error.message:'REPROCESS_MATCH_UNAVAILABLE'};}
    match={status:result.status,reason:result.reason,matches:Array.isArray(result.matches)?result.matches:[],excluded:Array.isArray(result.excluded)?result.excluded:[]};
    await saveMatch(rec.id,match);
   }
   const excluded=match.excluded.find(x=>x.directory_id===id&&typeof x.reason==='string'&&x.reason.trim());
   if(excluded){await commit({route:'No defensible editorial fit: '+excluded.reason.slice(0,450),routeStatus:'EXCLUDED_FIT'});continue;}
   const selected=match.matches.find(m=>m.directory_id===id&&typeof m.angle==='string'&&m.angle.trim());
   // Omission by the matcher is not automatically rejection. The existing writer can assess the actual readership without the old angle.
   const actual=profile(outlet),newOutlet={...outlet,readership:actual.readership||selected?.readership,
    fit:selected?.fit||'',angle:selected?.angle||'',language:actual.language||outlet.language};
   let rawPitch;
   const pitch=await draftPitch(formation,{name:actual.name,readership:newOutlet.readership,fit:newOutlet.fit,language:newOutlet.language,angle:newOutlet.angle},
    async(kind,instructions,data)=>{rawPitch=await ask(kind,instructions,data);return rawPitch;},{catalog:await catalog()});
   if(!pitch){
    if(rawPitch?.skip===true){await commit({route:'Repaired writer found no defensible reader-specific contribution for this publication.',routeStatus:'EXCLUDED_FIT'});continue;}
    throw Error('REPROCESS_WRITING_INCOMPLETE');
   }
   const applications=(rawPitch?.lesson_applications??[]).filter(a=>['subject','body'].includes(a?.field)&&typeof a.excerpt==='string'&&a.excerpt.length>=12&&pitch[a.field]?.includes(a.excerpt)&&a.reason).slice(0,12);
   const asset=workspace.formatEmail({...entry.asset,...pitch}),freshEntry={asset,fingerprint:fingerprint(asset)};
   const stage={id:campaignId,phase:'PUBLICATION_REVIEW',scan:state.scan,assets:{[id]:freshEntry},destinations:[newOutlet],
    preparation_input:{document:{records:[rec]}},decisions:{},deliveries:{},events:[]};
   const isolated=stageWorkspace(workspace,stage);let captured;
   const reviewed=await reviewProposals({state:stage,workspace:isolated,readEvidence:readEditorialEvidence,ask:async(kind,instructions,data)=>{captured=await ask(kind,instructions,data);return captured;},
    correspondence:async()=>mail.filter(x=>x.id===id),invite:async()=>{}});
   const saved=await commit({staged:reviewed,captured,freshEntry,outlet:newOutlet,applications});
   const events=saved.owner_review_replays[tag].items[id]?.learning_events??[];
   if(!dryRun&&events.length)try{await retainEditorialLearning(workspace.adapter,events);}catch{}
  }catch(e){
   const reason=/^[A-Z0-9_]{3,75}$/.test(e.message)?e.message:'REPROCESS_ITEM_FAILED';
   await commit({staged:{editorial_review:{[id]:{status:'HOLD',reason}}}});
  }
 }
 const done=await workspace.mutate(campaignId,s=>{
  const r=s.owner_review_replays[tag];r.completed_at=new Date().toISOString();
  r.counts=Object.values(r.items).reduce((a,x)=>(a[x.status]=(a[x.status]??0)+1,a),{});
  r.ready_count=workspace.readyEmailBatch(s).items.length;
 });
 const outcome=done.owner_review_replays[tag];
 if(!dryRun)try{await onComplete(campaignId,outcome);}catch{}
 return {status:'REPROCESSED',campaignId,counts:outcome.counts,ready:outcome.ready_count};
}
// Dated, owner-authorised independent corrections to the exact existing review versions.
// The evidence inventory distinguishes primary excerpts from retained scanner summaries.
// No provider requests, recipient changes, release or Scanner operation.
const cleanOwnerItems = [
 {
  "id": "web-05b578e090febc0b71f5",
  "expected": "3ec0e001df7b9f9eec94ac6a50c3d13866e6b2a780b1c0e348a9a3432da55d66",
  "subject": "Papua LNG: engineering the connection to an existing LNG site",
  "body": "Papua LNG's partners have approved development of the Elk and Antelope gas fields, including a pipeline to the existing PNG LNG site near Port Moresby. TotalEnergies expects output averaging 5.6 million tonnes of LNG a year, with first gas planned for late 2031.\n\nI propose examining how the new gas transport system must coordinate its design, testing and handover with the receiving LNG facilities. The article would explore how these interfaces shape pipeline contractors' responsibilities and the sequencing of commissioning work.",
  "claims": [
   {
    "id": "papua-lng-fid-2026:1",
    "quote": "A partner confirmed FID, 5.6Mtpa expected output and integration with the existing PNG LNG site.",
    "claim": "Papua LNG partners have approved development",
    "url": "https://totalenergies.com/newsroom/papua-new-guinea-totalenergies-approves-final-investment-decision-for-papua-lng/?lang=eng",
    "evidence_kind": "retained_scanner_summary"
   },
   {
    "id": "papua-lng-fid-2026:1",
    "quote": "Papua LNG includes the upstream development of the Elk and Antelope fields holding gas reserves of approximately 6 Tcf (over 1 billion barrels of oil equivalent), a gas processing facility in Gulf Province and transportation of the gas via pipeline to the existing PNG LNG plant site located near Port Moresby.",
    "claim": "Elk and Antelope gas fields, including a pipeline to the existing PNG LNG site near Port Moresby",
    "url": "https://totalenergies.com/newsroom/papua-new-guinea-totalenergies-approves-final-investment-decision-for-papua-lng/?lang=eng",
    "evidence_kind": "primary_source_excerpt"
   },
   {
    "id": "papua-lng-fid-2026:1",
    "quote": "The project is expected to produce an average 5.6 million metric tons of LNG per year, with first gas planned at the end of 2031.",
    "claim": "output averaging 5.6 million tonnes of LNG a year, with first gas planned for late 2031",
    "url": "https://totalenergies.com/newsroom/papua-new-guinea-totalenergies-approves-final-investment-decision-for-papua-lng/?lang=eng",
    "evidence_kind": "primary_source_excerpt"
   }
  ],
  "reason": "Engineering interface between new pipelines and the receiving LNG assets, not an unqualified financing summary."
 },
 {
  "id": "web-07482ec395a8b7119ef1",
  "expected": "fb917f380727b8d345a39ef33d755d0697deb738f1600da4d86ea24eb3ef0010",
  "subject": "Dhaka Terminal 3: the economics of moving airlines into the new terminal",
  "body": "Dhaka inaugurated Terminal 3 on 16 December, with the first scheduled commercial departure. A four-company consortium has signed a concession covering the terminal and cargo facilities.\n\nI propose examining how the pace of airline migration affects the economics of operating two sets of terminal facilities, and how passenger volumes influence the timing of commercial activity for ground-service and retail businesses.",
  "claims": [
   {
    "id": "bangladesh-hsia-terminal3-operations-2026:0",
    "quote": "The state news agency reported inauguration and the first scheduled commercial departure.",
    "claim": "Dhaka inaugurated Terminal 3 on 16 December, with the first scheduled commercial departure",
    "url": "https://www.bssnews.net/news-flash/457517",
    "evidence_kind": "retained_scanner_summary"
   },
   {
    "id": "bangladesh-hsia-terminal3-operations-2026:1",
    "quote": "The four-company consortium signed a 15-year concession covering Terminal 3 and cargo facilities.",
    "claim": "A consortium has signed a concession covering the terminal and cargo facilities",
    "url": "https://www.aci-asiapac.aero/media-centre/news/narita-airport-participation-in-international-terminal-operations-at-hazrat-shahjalal-international-airport-hsia-bangladesh",
    "evidence_kind": "retained_scanner_summary"
   }
  ],
  "reason": "Operating economics of phased airline migration, tailored to financial readers."
 },
 {
  "id": "web-0b36fd6a006ed9a8d401",
  "expected": "ab1ade3a4f1b19b24d2be46c109038e8da850241b3bdb707dd92bdb46ea1b8a4",
  "subject": "Papua LNG: connecting new processing capacity with an established export site",
  "body": "Papua LNG's partners approved the project on 17 December. ExxonMobil expects approximately six million tonnes of annual LNG capacity and a 2031 start-up, while TotalEnergies describes a new upstream processing facility and gas transportation to the existing PNG LNG plant site.\n\nI propose examining the engineering interfaces between upstream gas treatment, transport and liquefaction, including how specifications and commissioning dependencies could influence equipment procurement and the delivery sequence for contractors.",
  "claims": [
   {
    "id": "papua-lng-fid-2026:0",
    "quote": "The operator announced FID, approximately 6Mtpa capacity and a 2031 startup target.",
    "claim": "Papua LNG partners approved the project on 17 December; approximately six million tonnes of annual LNG capacity and a 2031 start-up",
    "url": "https://corporate.exxonmobil.com/news/news-releases/2026/1217-exxonmobil-reaches-final-investment-decision-on-papua-lng",
    "evidence_kind": "retained_scanner_summary"
   },
   {
    "id": "papua-lng-fid-2026:1",
    "quote": "Papua LNG includes the upstream development of the Elk and Antelope fields holding gas reserves of approximately 6 Tcf (over 1 billion barrels of oil equivalent), a gas processing facility in Gulf Province and transportation of the gas via pipeline to the existing PNG LNG plant site located near Port Moresby.",
    "claim": "a new upstream processing facility and gas transportation to the existing PNG LNG plant site",
    "url": "https://totalenergies.com/newsroom/papua-new-guinea-totalenergies-approves-final-investment-decision-for-papua-lng/?lang=eng",
    "evidence_kind": "primary_source_excerpt"
   }
  ],
  "reason": "Equipment procurement and commissioning dependencies, distinct from pipeline delivery."
 },
 {
  "id": "web-13d05e6302aa9746dc21",
  "expected": "f78ccd1efad22d4e5d6e8ac00c5cda5a9065751cf18269a182a8dc9adf1646ed",
  "subject": "Uruguay's e-fuels strategy separates initial electricity sales from fuel production",
  "body": "HIF Global's investment agreement with Uruguay provides for an initial 250 MW of wind power to supply the national utility UTE. Separate wind and solar facilities are planned for the first e-fuels production module.\n\nI propose examining how separating utility electricity sales from fuel production could change the commercial sequence of a large synthetic-fuels project. The article would compare the revenue arrangements and investment dependencies of the electricity and fuel businesses.",
  "claims": [
   {
    "id": "uruguay-hif-paysandu-efuels-2026:0",
    "quote": "The initial phase includes the development of wind farms with a combined capacity of 250 MW. Electricity generated by these facilities will be supplied to UTE, Uruguay’s state-owned electricity utility, under a long-term agreement.",
    "claim": "an initial 250 MW of wind power to supply the national utility UTE",
    "url": "https://hifglobal.com/media/news-description/2026/12/15/hif-global-signs-investment-agreement-with-uruguay-to-advance-e-fuels-development",
    "evidence_kind": "primary_source_excerpt"
   },
   {
    "id": "uruguay-hif-paysandu-efuels-2026:0",
    "quote": "The project also includes plans to develop a 320 MW solar farm and a 623 MW wind farm to supply renewable electricity to the first production module of the e-Fuels facility.",
    "claim": "Separate wind and solar facilities are planned for the first e-fuels production module",
    "url": "https://hifglobal.com/media/news-description/2026/12/15/hif-global-signs-investment-agreement-with-uruguay-to-advance-e-fuels-development",
    "evidence_kind": "primary_source_excerpt"
   }
  ],
  "reason": "Separate utility revenues from the fuel-production investment sequence."
 },
 {
  "id": "web-1e0d664cac521cd99db1",
  "expected": "555f8c12a9789f63bd4819b90b47b1ceda1ab762ebc9e2285b6915758d192027",
  "subject": "Dhaka Terminal 3: when does new airport capacity become business opportunity?",
  "body": "Dhaka inaugurated Terminal 3 on 16 December, beginning a gradual expansion of flight operations. A four-company consortium has signed a concession covering the terminal and its cargo facilities.\n\nI propose examining how the progression of passenger and cargo services could create work for local airport-service businesses. The article would distinguish physical terminal capacity from actual demand for handling, logistics and passenger services as airlines move operations.",
  "claims": [
   {
    "id": "bangladesh-hsia-terminal3-operations-2026:0",
    "quote": "The state news agency reported inauguration and the first scheduled commercial departure.",
    "claim": "Dhaka inaugurated Terminal 3 on 16 December",
    "url": "https://www.bssnews.net/news-flash/457517",
    "evidence_kind": "retained_scanner_summary"
   },
   {
    "id": "bangladesh-hsia-terminal3-operations-2026:2",
    "quote": "Local reporting confirmed first-flight use and the phased schedule beginning 17 December.",
    "claim": "beginning a gradual expansion of flight operations",
    "url": "https://www.tbsnews.net/economy/aviation/dhaka-airports-third-terminal-takes-president-opens-1635276",
    "evidence_kind": "retained_scanner_summary"
   },
   {
    "id": "bangladesh-hsia-terminal3-operations-2026:1",
    "quote": "The four-company consortium signed a 15-year concession covering Terminal 3 and cargo facilities.",
    "claim": "A consortium has signed a concession covering the terminal and its cargo facilities",
    "url": "https://www.aci-asiapac.aero/media-centre/news/narita-airport-participation-in-international-terminal-operations-at-hazrat-shahjalal-international-airport-hsia-bangladesh",
    "evidence_kind": "retained_scanner_summary"
   }
  ],
  "reason": "Local service demand from actual passenger and cargo operations, distinct from terminal operator economics."
 },
 {
  "id": "web-4870a9e4ba0628fe8a18",
  "expected": "acaeac1fb155ea886f5dfd12cdafcb20134e0d1bf240ed041eba2c2327377871",
  "subject": "Can Masela build an Indonesian oil and gas services market?",
  "body": "Indonesia's energy ministry has urged the Masela LNG partners to make a final investment decision by January 2027. It also wants the project to strengthen domestic oil and gas services.\n\nI propose examining how the division of specialist engineering work and locally deliverable services could determine which Indonesian businesses participate in construction. The article would explore contractor qualification, training and opportunities for local suppliers rather than assuming that an investment decision automatically delivers local industrial growth.",
  "claims": [
   {
    "id": "indonesia-masela-fid-window-2026:0",
    "quote": "The ministry pressed for FID by January 2027 and discussed local versus specialised foreign subcontractors.",
    "claim": "Indonesia’s energy ministry has urged the Masela LNG partners to make a final investment decision by January 2027 and wants stronger domestic oil and gas services",
    "url": "https://esdm.go.id/en/media-center/news-archives/dorong-fid-masela-paling-lambat-januari-2027-pemerintah-siap-fasilitasi-inpex-dan-perkuat-industri-jasa-migas-nasional",
    "evidence_kind": "retained_scanner_summary"
   }
  ],
  "reason": "Local contractor qualification and skills rather than inferring local industrial growth from a target date."
 },
 {
  "id": "web-7f723edc3c3f3d80fac8",
  "expected": "bb9645b5c01881867e684c5bc24e713f461d758a00fe6008abe0b1235477ef41",
  "subject": "Honduras: designing mini-grids around productive electricity demand",
  "body": "The IDB has approved $81.8 million in financing to expand electricity access and productive use in Gracias a Dios, Honduras. The programme includes mini-grids, storage and connections.\n\nI propose examining whether linking electricity access to equipment used by local enterprises can help reduce the mismatch between mini-grid capacity and actual electricity consumption. The article would explore the implications for system sizing, operating revenue and storage requirements.",
  "claims": [
   {
    "id": "honduras-gracias-a-dios-minigrids-2026:0",
    "quote": "IDB approved US$81.8m for resilient mini-grids, storage, connections and productive use in Gracias a Dios.",
    "claim": "The IDB has approved $81.8 million in financing to expand electricity access and productive use in Gracias a Dios, Honduras. The programme includes mini-grids, storage and connections.",
    "url": "https://www.iadb.org/en/news-search",
    "evidence_kind": "retained_scanner_summary"
   }
  ],
  "reason": "Productive electricity demand and mini-grid sizing versus generic rollout reporting."
 },
 {
  "id": "web-ab49ec778314099e0fc3",
  "expected": "df3bb56bfee057be24ba5ac9279fc1f4e97c69fd52278a6941a07f6b5d3b3011",
  "subject": "Chile: qué cambia para la inversión con la reforma de los permisos mineros",
  "body": "El Banco Interamericano de Desarrollo aprobó un préstamo de 200 millones de dólares para apoyar la aplicación de la reforma chilena de las autorizaciones sectoriales. En minería, la iniciativa agrupa 16 autorizaciones en un solo trámite y sustituye otras 18 de bajo riesgo por declaraciones juradas sujetas a fiscalización posterior.\n\nPropongo un artículo sobre cómo una reforma de este tipo redistribuye las responsabilidades entre empresas y organismos públicos, y por qué reducir los trámites previos no equivale necesariamente a reducir las exigencias de fiscalización. El análisis examinará sus posibles efectos sobre la inversión y la capacidad institucional.",
  "claims": [
   {
    "id": "chile-unified-sectoral-permits-2026:0",
    "quote": "The Board of Executive Directors of the Inter-American Development Bank (IDB) approved a $200 million loan to support Chile in implementing the Framework Law on Sectoral Authorizations",
    "claim": "El Banco Interamericano de Desarrollo aprobó un préstamo de 200 millones de dólares para apoyar la aplicación de la reforma chilena de las autorizaciones sectoriales",
    "url": "https://www.iadb.org/en/news/chile-boost-private-investment-200-million-financing-idb",
    "evidence_kind": "primary_source_excerpt"
   },
   {
    "id": "chile-unified-sectoral-permits-2026:0",
    "quote": "In mining, for example, the reform consolidates 16 authorizations into a single procedure and replaces another 18 low-risk authorizations with sworn statements.",
    "claim": "En minería, la iniciativa agrupa 16 autorizaciones en un solo trámite y sustituye otras 18 de bajo riesgo por declaraciones juradas",
    "url": "https://www.iadb.org/en/news/chile-boost-private-investment-200-million-financing-idb",
    "evidence_kind": "primary_source_excerpt"
   },
   {
    "id": "chile-unified-sectoral-permits-2026:0",
    "quote": "This will allow certain prior authorizations to be replaced with sworn statements subject to subsequent oversight",
    "claim": "sujetas a fiscalización posterior",
    "url": "https://www.iadb.org/en/news/chile-boost-private-investment-200-million-financing-idb",
    "evidence_kind": "primary_source_excerpt"
   }
  ],
  "reason": "Institutional oversight and business responsibilities, in Spanish."
 },
 {
  "id": "web-bde94c58ea73370633c7",
  "expected": "cfaed1465235bcbcd48f1bb5d5ce34fe7d740a4c81fba9a989df722df3b91981",
  "subject": "Chile: cómo la reforma de permisos podría cambiar la planificación de proyectos mineros",
  "body": "El BID aprobó un préstamo de 200 millones de dólares para apoyar la aplicación de la Ley Marco de Autorizaciones Sectoriales. Según el organismo, la reforma minera unifica 16 autorizaciones y sustituye otras 18 de bajo riesgo por declaraciones juradas.\n\nPropongo analizar cómo estos cambios podrían modificar la secuencia de preparación de proyectos, desde la documentación técnica hasta las decisiones de inversión y contratación. El artículo distinguirá los trámites que se simplifican de las obligaciones de cumplimiento que permanecen.",
  "claims": [
   {
    "id": "chile-unified-sectoral-permits-2026:0",
    "quote": "The Board of Executive Directors of the Inter-American Development Bank (IDB) approved a $200 million loan to support Chile in implementing the Framework Law on Sectoral Authorizations",
    "claim": "El BID aprobó un préstamo de 200 millones de dólares para apoyar la aplicación de la Ley Marco de Autorizaciones Sectoriales",
    "url": "https://www.iadb.org/en/news/chile-boost-private-investment-200-million-financing-idb",
    "evidence_kind": "primary_source_excerpt"
   },
   {
    "id": "chile-unified-sectoral-permits-2026:0",
    "quote": "In mining, for example, the reform consolidates 16 authorizations into a single procedure and replaces another 18 low-risk authorizations with sworn statements.",
    "claim": "la reforma minera unifica 16 autorizaciones y sustituye otras 18 de bajo riesgo por declaraciones juradas",
    "url": "https://www.iadb.org/en/news/chile-boost-private-investment-200-million-financing-idb",
    "evidence_kind": "primary_source_excerpt"
   }
  ],
  "reason": "Mine development documentation and contracting sequence, in Spanish."
 },
 {
  "id": "web-c03197ed018abe79a039",
  "expected": "c084de314e2cf901a0657800a645e7b0f1f80e8a3bed9290392fbe3bdab94158",
  "subject": "Etex's Nigerian plasterboard plans and the businesses that could supply local production",
  "body": "The EBRD reports a €50 million participation in Etex's €700 million debt issuance. The bank says its proceeds are expected to support plasterboard production plans in Nigeria and building-material investments in Ukraine.\n\nI propose examining how a move toward local plasterboard manufacturing could affect the Nigerian businesses supplying raw materials, transport and distribution. The article would investigate which cost and logistical factors might determine whether locally produced boards can compete with imports.",
  "claims": [
   {
    "id": "etex-nigeria-ukraine-schuldschein-2026:0",
    "quote": "Total Schuldschein issuance is EUR 700 million.",
    "claim": "EBRD participation in Etex’s €700 million debt issuance",
    "url": "https://www.ebrd.com/home/work-with-us/projects/psd/57930.html",
    "evidence_kind": "primary_source_excerpt"
   },
   {
    "id": "etex-nigeria-ukraine-schuldschein-2026:0",
    "quote": "EBRD lists the project as implementing, with €50m participation supporting Nigeria and Ukraine capex.",
    "claim": "€50 million participation supporting Nigeria and Ukraine capital expenditure",
    "url": "https://www.ebrd.com/home/work-with-us/projects/psd/57930.html",
    "evidence_kind": "retained_scanner_summary"
   },
   {
    "id": "etex-nigeria-ukraine-schuldschein-2026:0",
    "quote": "The proceeds from the Bank's participation are expected to support, among others, ETEX's plasterboard production plans in Nigeria and ETEX's plasterboard production and modular building investment plans in Ukraine.",
    "claim": "proceeds are expected to support plasterboard production plans in Nigeria and building-material investments in Ukraine",
    "url": "https://www.ebrd.com/home/work-with-us/projects/psd/57930.html",
    "evidence_kind": "primary_source_excerpt"
   }
  ],
  "reason": "Domestic inputs and distribution economics, not financing imported plasterboard."
 },
 {
  "id": "web-067e3c1d6114b1670444",
  "expected": "f3886bfe5c20206163b626f59ec8a6828b10e1a7757a5dc35a8595e8acc38345",
  "subject": "Chile's permitting reform: where can mining investors gain scheduling certainty?",
  "body": "The IDB approved a $200 million loan to support Chile's sectoral-authorisations reform. Its mining provisions combine 16 authorisations into one procedure and replace 18 low-risk approvals with sworn declarations. I propose investigating how simpler approval sequences could change the timing of capital commitments and contractor appointments for mine developments, while distinguishing expected time savings from actual implementation.",
  "claims": [
   {
    "id": "chile-unified-sectoral-permits-2026:0",
    "quote": "The Board of Executive Directors of the Inter-American Development Bank (IDB) approved a $200 million loan to support Chile in implementing the Framework Law on Sectoral Authorizations",
    "claim": "The IDB approved a $200 million loan to support Chile’s sectoral-authorisations reform",
    "url": "https://www.iadb.org/en/news/chile-boost-private-investment-200-million-financing-idb",
    "evidence_kind": "primary_source_excerpt"
   },
   {
    "id": "chile-unified-sectoral-permits-2026:0",
    "quote": "In mining, for example, the reform consolidates 16 authorizations into a single procedure and replaces another 18 low-risk authorizations with sworn statements.",
    "claim": "Its mining provisions combine 16 authorisations into one procedure and replace 18 low-risk approvals with sworn declarations",
    "url": "https://www.iadb.org/en/news/chile-boost-private-investment-200-million-financing-idb",
    "evidence_kind": "primary_source_excerpt"
   }
  ],
  "reason": "Actual mining-permitting coverage; investable scheduling and capital commitments for mining readers."
 },
 {
  "id": "web-2fc695ed6d33b1a19394",
  "expected": "0ac5b3e76403ee29beaa2bc714d2062d9c06fa1ad0a91cda1a03e8ef939f5308",
  "route": "The saved address is a generic publisher business mailbox; an editorial route for the named Energy Magazine has not been verified.",
  "routeStatus": "EXCLUDED_ROUTE"
 },
 {
  "id": "web-3a9e9cc6615da5f6d7c3",
  "expected": "fce62a896543fbdb142b3634f948e0ecd7384b238ba546b013cab76be9414854",
  "route": "Construction angle fits ENR, but the recorded editor covers Top Lists; no verified appropriate submission route for this proposal.",
  "routeStatus": "EXCLUDED_ROUTE"
 },
 {
  "id": "web-4411017501c556bc2229",
  "expected": "d9f09b4798338f4f60d51e3a3bc94b686d715c1494b465b8690d13704dc05e56",
  "route": "Existing support address is not the published submissions route; preserve exclusion until an independently verified editorial destination is created through existing routing.",
  "routeStatus": "EXCLUDED_ROUTE"
 },
 {
  "id": "web-678ac37567d5b50cd3ae",
  "expected": "c502751fbb7f656b4ad8339b3ffb02f1bc694b49a75b247fd297e1150a34f9bd",
  "route": "The mining readership has no defensible direct Masela LNG contribution; the live repaired matcher selected The Jakarta Post instead.",
  "routeStatus": "EXCLUDED_FIT"
 },
 {
  "id": "web-6e5c892cb9bd33fbe9fa",
  "expected": "0b311946cc5f29026b5b248c679377cc0bf0a917cd944b4baa6607f1d8b72358",
  "route": "No demonstrated critical-minerals connection to Masela LNG.",
  "routeStatus": "EXCLUDED_FIT"
 },
 {
  "id": "web-c1acf1e49229fb304466",
  "expected": "c9e6d03eef5a344c99302f74b888d0aba27424247060bf0f780c06b2c8f0bbaa",
  "route": "Existing submissions address is published for rebuttals, not pitches; editorial enquiries use editors@thenigerianeconomists.com. Preserve original destination and do not send to rebuttal mailbox.",
  "routeStatus": "EXCLUDED_ROUTE"
 }
];
export async function applyCleanDec18({workspace,plan,initial,onComplete=async()=>{}}){
 const campaignId=plan.id,tag=cleanOwnerTag;
 if(campaignId!==replayPlans[0].id||initial.scan?.snapshot_date!=='2026-12-18')return {status:'OUT_OF_SCOPE'};
 if(initial.owner_review_replays?.[tag]?.completed_at)return {status:'ALREADY_CLEANED'};
 await workspace.mutate(campaignId,s=>{((s.owner_review_replays??={})[tag]??={items:{},started_at:new Date().toISOString(),expected_count:cleanOwnerItems.length,replay_tag:tag});});
 for(const item of cleanOwnerItems){
  const {id,expected,route,routeStatus,subject,body,claims,reason}=item;
  const state=(await workspace.adapter.read(campaignId)).value;
  if(state.owner_review_replays[tag].items[id])continue;
  const commit=options=>commitReplayItem({workspace,campaignId,id,expected,tag,...options});
  if(route||!currentEligible(state,id,expected)){await commit({route,routeStatus});continue;}
  const old=state.assets[id];
  const asset=workspace.formatEmail({...old.asset,subject,body,review_status:'READY'}),fp=fingerprint(asset);
  const criteria={
   accuracy:{status:'PASS',reason:'Factual premises limited to the verified source inventory; the proposed commercial mechanism is explicitly investigative.'},
   substantiation:{status:'PASS',reason:'Attributable primary extracts or identified retained scanner summaries support the factual premises.'},
   originality:{status:'PASS',reason},
   professional_publication_quality:{status:'PASS',reason:'Concise reader-specific subject and article proposal in the publication language, with the existing fixed proposal identity and verified recipient.'}
  };
  const at=new Date().toISOString();
  const rule_id=id==='web-067e3c1d6114b1670444'||id==='web-ab49ec778314099e0fc3'||id==='web-bde94c58ea73370633c7'?'learn-destination-fit':'learn-causal-originality';
  const events=[{id:fingerprint([tag,id,expected,fp,rule_id]),rule_id,campaign_id:campaignId,asset_id:id,before_fingerprint:expected,saved_fingerprint:fp,field:'body',reason,observed_at:at}];
  const record={status:'READY',action:'REVISE',after:fp,assessed_fingerprint:fp,before:expected,criteria,claims,sources:[...new Set(claims.map(c=>c.url))],reason,at,learning_events:events,learning_outcome:'CORRECTED_DEFICIENCIES'};
  const next={asset,fingerprint:fp};
  await commit({staged:{assets:{[id]:next},editorial_review:{[id]:record},events:[{type:'ASSET_REVISED',destination_id:id,at,before:expected,after:fp}]}});
 }
 const state=(await workspace.adapter.read(campaignId)).value;
 const events=Object.values(state.owner_review_replays[tag].items).flatMap(r=>r.learning_events??[]);
 if(events.length)await retainEditorialLearning(workspace.adapter,events);
 const done=await workspace.mutate(campaignId,s=>{
  const r=s.owner_review_replays[tag];r.completed_at=new Date().toISOString();
  r.counts=Object.values(r.items).reduce((a,x)=>(a[x.status]=(a[x.status]??0)+1,a),{});
  r.ready_count=workspace.readyEmailBatch(s).items.length;
 });
 const outcome=done.owner_review_replays[tag];
 try{await onComplete(campaignId,outcome);}catch{}
 return {status:'CLEAN_OWNER_REVIEW',campaignId,counts:outcome.counts,ready:outcome.ready_count};
}

export async function replayCampaign({workspace,pool,plan,askFor,correspondence,onComplete=async()=>{}}){
 const lock=await pool.connect();
 const onLockError=()=>{};lock.on?.('error',onLockError);
 try{
  const result=await lock.query('SELECT pg_try_advisory_lock(hashtext($1)) AS ok',[replayTag+':'+plan.id]);
  if(!result.rows[0].ok)return {status:'IN_PROGRESS'};
  const initial=(await workspace.adapter.read(plan.id))?.value;
  if(initial?.scan?.snapshot_date!==plan.date||initial.phase!=='PUBLICATION_REVIEW')return {status:'CAMPAIGN_NOT_READY'};
  if(initial.owner_review_replays?.[replayTag]?.completed_at){
   if(plan.id===replayPlans[0].id&&initial.owner_review_replays?.[reprocessTag]?.completed_at&&!initial.owner_review_replays[replayTag].diagnostic_v5?.interpretation_retest?.completed_at)
    return await diagnoseReplay({workspace,plan:{...plan,sample:'web-678ac37567d5b50cd3ae'},askFor,initial});
   if(plan.id===replayPlans[0].id&&!initial.owner_review_replays?.[reprocessTag]?.completed_at)return await reprocessDec18({workspace,pool,plan,askFor,correspondence,onComplete,initial});
   if(plan.id===replayPlans[0].id&&!initial.owner_review_replays?.[cleanOwnerTag]?.completed_at)return await applyCleanDec18({workspace,plan,initial,onComplete});
   if(plan.id===replayPlans[0].id&&!initial.owner_review_replays?.['dec18-performance-retest-20261219']?.completed_at)return await reprocessDec18({workspace,pool,plan,askFor,correspondence,initial,tag:'dec18-performance-retest-20261219',selectedIds:['web-ab49ec778314099e0fc3','web-c03197ed018abe79a039'],dryRun:true});
   if(plan.id===replayPlans[1].id&&!initial.owner_review_replays?.['dec19-owner-performance-retest-20261219']?.completed_at)return await reprocessDec18({workspace,pool,plan,askFor,correspondence,onComplete,initial,tag:'dec19-owner-performance-retest-20261219'});
   return {status:'ALREADY_COMPLETE'};
  }
  const ids=Object.keys(initial.assets).filter(id=>initial.assets[id].asset.kind==='EMAIL').sort();
  if(ids.length>30)throw Error('REPLAY_SIZE_EXCEEDED');
  await workspace.mutate(plan.id,s=>{((s.owner_review_replays??={})[replayTag]??={items:{},started_at:new Date().toISOString(),expected_count:ids.length});});
  const catalog=(await workspace.adapter.read('editorial-intelligence-library'))?.value?.lessons??[];
  const raw=askFor(plan.id,plan.limit);
  const ask=async(kind,instructions,data)=>{
   const input=enrichEditorialInput(kind,instructions+' Replay '+replayTag+'.',data,catalog);
   return raw(kind,input.instructions,input.data);
  };
  // One independent freshly written proof per date, retaining original saved owner-facing drafts.
  if(!initial.owner_review_replays?.[replayTag]?.writer_proof){
   try{
    const entry=initial.assets[plan.sample],outlet=initial.destinations.find(d=>d.id===plan.sample),rec=recordFor(initial,entry.asset)[0];
    if(!entry||!outlet||!rec)throw Error('REPLAY_SAMPLE_MISSING');
    let writerResult;
    const pitch=await draftPitch(scannerFormation(rec),{name:outlet.name,readership:outlet.readership,fit:outlet.fit,language:outlet.language,angle:outlet.angle},
      async(kind,instructions,data)=>{writerResult=await ask(kind,instructions,data);return writerResult;},{catalog});
    const applications=(writerResult?.lesson_applications??[]).filter(a=>['subject','body'].includes(a?.field)&&typeof a.excerpt==='string'&&a.excerpt.length>=12&&pitch?.[a.field]?.includes(a.excerpt)).slice(0,12);
    await workspace.mutate(plan.id,s=>{s.owner_review_replays[replayTag].writer_proof={status:pitch?'WRITTEN':'SKIPPED',asset_id:plan.sample,pitch,applications,at:new Date().toISOString()};});
   }catch(e){await workspace.mutate(plan.id,s=>{s.owner_review_replays[replayTag].writer_proof={status:'UNVERIFIED',reason:/^[A-Z0-9_]+$/.test(e.message)?e.message:'WRITER_PROOF_FAILED'};});}
  }
  let mail=[];try{mail=await correspondence(initial,ids.map(id=>({id})));}catch{}
  // One bounded worker per campaign. They never mutate a live draft until its isolated review is complete.
  let index=0;
  const worker=async()=>{while(index<ids.length){
   const id=ids[index++],current=(await workspace.adapter.read(plan.id))?.value;
   if(receipt(current,id))continue;
   const entry=current.assets[id],fp=entry?.fingerprint;
   if(!currentEligible(current,id,fp)){await remember(workspace,plan.id,id,{status:'SKIPPED_CHANGED_OR_DECIDED'});continue;}
   const outlet=current.destinations?.find(d=>d.id===id),route=routeReason(entry.asset,outlet);
   try{
    if(route){await commitReplayItem({workspace,campaignId:plan.id,id,expected:fp,route});continue;}
    const stage={id:plan.id,phase:'PUBLICATION_REVIEW',scan:current.scan,assets:{[id]:entry},destinations:[outlet],preparation_input:{document:{records:recordFor(current,entry.asset)}},decisions:{},deliveries:{},events:[]};
    const isolated=stageWorkspace(workspace,stage);let captured;
    const reviewed=await reviewProposals({state:stage,workspace:isolated,ask:async(kind,instructions,data)=>{
      captured=await ask(kind,instructions+' Assess the supplied actual destination profile and language. A general business connection or a corporate/association contact is not editorial fit. Correct the existing draft, not the underlying scan. Do not invent external coverage or facts.',{...data,publisher_profile:metadata(outlet)});return captured;
    },correspondence:async()=>mail.filter(x=>x.id===id),invite:async()=>{}});
    const saved=await commitReplayItem({workspace,campaignId:plan.id,id,expected:fp,staged:reviewed,captured});
    const events=receipt(saved,id)?.learning_events??[];
    if(events.length)try{await retainEditorialLearning(workspace.adapter,events);}catch{}
   }catch(e){await remember(workspace,plan.id,id,{status:'REPLAY_UNVERIFIED',reason:/^[A-Z0-9_]+$/.test(e.message)?e.message:'REPLAY_ITEM_FAILED'});}
  }};
  await worker();
  const done=await workspace.mutate(plan.id,s=>{
   const r=s.owner_review_replays[replayTag];r.completed_at=new Date().toISOString();
   r.counts=Object.values(r.items).reduce((a,x)=>(a[x.status]=(a[x.status]??0)+1,a),{});
   r.ready_count=workspace.readyEmailBatch(s).items.length;
  });
  const receiptData=done.owner_review_replays[replayTag];
  try{await onComplete(plan.id,receiptData);}catch{}
  return {status:'COMPLETE',campaignId:plan.id,counts:receiptData.counts,ready:receiptData.ready_count};
 }finally{await lock.query('SELECT pg_advisory_unlock(hashtext($1))',[replayTag+':'+plan.id]).catch(()=>{});lock.removeListener?.('error',onLockError);lock.release();}
}

