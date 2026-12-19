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
 const raw=askFor(campaignId,dryRun?58:53);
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
const clean19Tag='dec19-clean-owner-review-20261219';
const clean19Items=[
 {
  "id": "web-34517b6897d0567d1c65",
  "expected": "398de55818d87f86055ecc4d7838600f285b09432060a303947a919a111cc580",
  "subject": "AXIAN Energy: where could local suppliers enter a growing renewables portfolio?",
  "body": "EAAIF has provided AXIAN Energy with a follow-on secured facility of up to US$50 million to develop and acquire renewable-energy assets in sub-Saharan Africa.\n\nI propose examining how developing new projects alongside buying operating assets could change demand for local engineering, maintenance and specialist service businesses. The article would distinguish opportunities created by construction from those arising through ongoing operations, including how local firms might qualify for work across a multi-country portfolio.",
  "claims": [
   {
    "id": "africa-axian-eaaif-renewables-2026:verified-primary",
    "url": "https://eaaif.com/eaaif-commits-additional-usd-50-million-to-accelerate-axian-energys-renewable-energy-expansion-across-africa/",
    "quote": "EAAIF provided a follow-on senior secured loan facility of up to USD 50 million to AXIAN Energy for developing and acquiring renewable energy assets across sub-Saharan Africa.",
    "claim": "EAAIF has provided AXIAN Energy with a follow-on secured facility of up to US$50 million to develop and acquire renewable-energy assets in sub-Saharan Africa.",
    "evidence_kind": "independently_verified_primary_source_summary"
   },
   {
    "id": "africa-axian-eaaif-renewables-2026:verified-primary",
    "url": "https://eaaif.com/eaaif-commits-additional-usd-50-million-to-accelerate-axian-energys-renewable-energy-expansion-across-africa/",
    "quote": "The follow-on facility is structured to support new development and acquisition of operating renewable energy assets. A first corporate financing facility of USD 30 million was provided in 2023.",
    "claim": "EAAIF has provided AXIAN Energy with a follow-on secured facility of up to US$50 million to develop and acquire renewable-energy assets in sub-Saharan Africa.",
    "evidence_kind": "independently_verified_primary_source_summary"
   }
  ],
  "reason": "SME supplier and service opportunities across development versus acquired operations, not a generic financing pitch."
 },
 {
  "id": "web-4fe1ea184afb54885d7c",
  "expected": "78e093843cf705940f41744d381b1c207596f63be6c003e26fb675c7510f9644",
  "subject": "Egypt’s renewable power targets: implications for gas transport demand",
  "body": "The African Development Bank approved a US$500 million concessional budget-support loan for Egypt. The programme aims to raise renewables from 13% to 35% of installed electricity capacity by 2028/29.\n\nI propose examining how an evolving generation mix could change the daily and seasonal gas delivery requirements of power stations, with implications for network planning and capacity utilisation. The article would distinguish the share of installed generating capacity from the actual electricity produced and the associated gas demand.",
  "claims": [
   {
    "id": "egypt-resilience-reform-loan-2026:verified-primary",
    "url": "https://www.afdb.org/en/news-and-events/press-releases/egypt-african-development-bank-approves-500-99527",
    "quote": "The AfDB approved a USD 500 million concessional loan on 15 December 2026 for the first phase of Egypt's Private Sector Development and Economic Resilience Support Program, a two-year general budget-support programme.",
    "claim": "The African Development Bank approved a US$500 million concessional budget-support loan for Egypt. The programme aims to raise renewables from 13% to 35% of installed electricity capacity by 2028/29.",
    "evidence_kind": "independently_verified_primary_source_summary"
   },
   {
    "id": "egypt-resilience-reform-loan-2026:verified-primary",
    "url": "https://www.afdb.org/en/news-and-events/press-releases/egypt-african-development-bank-approves-500-99527",
    "quote": "The programme targets raising renewables from 13% to 35% of Egypt's installed electricity capacity by 2028/29 and raising fertiliser savings from 200,000 to one million tonnes through improved targeting and use.",
    "claim": "The African Development Bank approved a US$500 million concessional budget-support loan for Egypt. The programme aims to raise renewables from 13% to 35% of installed electricity capacity by 2028/29.",
    "evidence_kind": "independently_verified_primary_source_summary"
   }
  ],
  "reason": "Gas-transport capacity and utilisation mechanism for a midstream reader; no claim of committed infrastructure projects."
 },
 {
  "id": "web-5ed63727d43549481001",
  "expected": "60827ee5c6c199be254031662fbda7101a2f19f3137024b2fe5d086e7451b092",
  "subject": "Malawi’s digital farm-input contributions: lessons for subsidy programme design",
  "body": "Malawi’s African Development Fund grant of US$30 million supports the 2026/27 farm season. The accompanying reforms replace cash contributions from beneficiaries of the national farm-input subsidy programme with digital payments.\n\nI propose an explainer on how the design of digital contribution systems could influence access to subsidised inputs, payment reconciliation and accountability. The article would examine conditions under which this approach could be transferable to agricultural programmes in Asia and the Pacific, without presenting unmeasured results as proven outcomes.",
  "claims": [
   {
    "id": "malawi-agriculture-shock-grant-2026:verified-primary",
    "url": "https://www.afdb.org/en/news-and-events/african-development-fund-grants-malawi-us30-99554",
    "quote": "The African Development Fund approved a USD 30 million single-tranche budget-support grant for Malawi's 2026/27 agricultural season.",
    "claim": "Malawi’s African Development Fund grant of US$30 million supports the 2026/27 farm season. The accompanying reforms replace cash contributions from beneficiaries of the national farm-input subsidy programme with digital payments.",
    "evidence_kind": "independently_verified_primary_source_summary"
   },
   {
    "id": "malawi-agriculture-shock-grant-2026:verified-primary",
    "url": "https://www.afdb.org/en/news-and-events/african-development-fund-grants-malawi-us30-99554",
    "quote": "The National Farm Input Subsidy Programme reforms replace cash beneficiary contributions with digital payments, introduce soil-health measures and strengthen programme governance. This is digitisation of farmer contributions, not necessarily direct grant payments to farmers.",
    "claim": "Malawi’s African Development Fund grant of US$30 million supports the 2026/27 farm season. The accompanying reforms replace cash contributions from beneficiaries of the national farm-input subsidy programme with digital payments.",
    "evidence_kind": "independently_verified_primary_source_summary"
   }
  ],
  "reason": "Concrete policy-design explainer for a cross-region knowledge platform that explicitly welcomes external solutions; distinguishes farmer contributions from grant disbursement."
 },
 {
  "id": "web-7f723edc3c3f3d80fac8",
  "expected": "063c40c3b8caf36d0dda7c6c1482eb5c070c1aa93ab0b35d3c986da1a5a81ec9",
  "subject": "How portfolio development capital could shape solar and storage project delivery",
  "body": "EAAIF’s follow-on facility of up to US$50 million supports AXIAN Energy’s renewable development and acquisition strategy. Its advanced development pipeline includes approximately 430 MW of solar PV and 60 MWh of battery storage in planned capacity.\n\nI propose examining where portfolio-level funding can help developers undertake the technical and commercial work needed before individual solar and storage projects reach financial close. The article would investigate whether coordinating procurement and grid studies across several projects improves delivery economics without assuming every project has reached construction.",
  "claims": [
   {
    "id": "africa-axian-eaaif-renewables-2026:verified-primary",
    "url": "https://eaaif.com/eaaif-commits-additional-usd-50-million-to-accelerate-axian-energys-renewable-energy-expansion-across-africa/",
    "quote": "EAAIF provided a follow-on senior secured loan facility of up to USD 50 million to AXIAN Energy for developing and acquiring renewable energy assets across sub-Saharan Africa.",
    "claim": "EAAIF’s follow-on facility of up to US$50 million supports AXIAN Energy’s renewable development and acquisition strategy. Its advanced development pipeline includes approximately 430 MW of solar PV and 60 MWh of battery storage in planned capacity.",
    "evidence_kind": "independently_verified_primary_source_summary"
   },
   {
    "id": "africa-axian-eaaif-renewables-2026:verified-primary",
    "url": "https://eaaif.com/eaaif-commits-additional-usd-50-million-to-accelerate-axian-energys-renewable-energy-expansion-across-africa/",
    "quote": "The advanced development pipeline comprises six solar and battery storage projects with approximately 430 MW of solar PV and 60 MWh of battery storage in planned capacity; the facility supports development and investment as projects progress toward financial close.",
    "claim": "EAAIF’s follow-on facility of up to US$50 million supports AXIAN Energy’s renewable development and acquisition strategy. Its advanced development pipeline includes approximately 430 MW of solar PV and 60 MWh of battery storage in planned capacity.",
    "evidence_kind": "independently_verified_primary_source_summary"
   }
  ],
  "reason": "Technical preparation and deployment economics for cleantech practitioners, distinct from Daily Entrepreneur’s supplier opportunities."
 },
 {
  "id": "web-9532986bdfe06dcb3fc1",
  "expected": "b7ebda65e16e39811e9aa3c3ed005b75f7c90d5dc75e4c669211f089b73dc637",
  "subject": "Singapore’s semiconductor power demand: supply contracts before new generation",
  "body": "Sembcorp has signed a retail power agreement to supply Micron with up to 700 MW from 2028 through 2042. Separately, its associate Senoko Energy plans approximately 1 GW of new generating capacity at its existing Singapore power station, targeting commercial operations in 2030, subject to approvals.\n\nI propose examining how the gap between the contract’s start and the generation project’s target operational date could shape electricity procurement and investment sequencing for Southeast Asian industrial hubs. The article would investigate how utilities can serve growing manufacturing demand while bringing new capacity online.",
  "claims": [
   {
    "id": "singapore-sembcorp-micron-power-2026:verified-primary",
    "url": "https://www.sembcorp.com/sg/news-and-insights/news/2026/sembcorp-strengthens-singapore-portfolio-with-new-power-investments-and-long-term-power-purchase-agreements/",
    "quote": "On 18 December 2026 Sembcorp announced that its associate Senoko Energy, subject to regulatory approvals, would develop two combined-cycle gas turbine units at its existing northern Singapore power station, adding approximately 1 GW of capacity and targeting commercial operations in 2030.",
    "claim": "Sembcorp has signed a retail power agreement to supply Micron with up to 700 MW from 2028 through 2042. Separately, its associate Senoko Energy plans approximately 1 GW of new generating capacity at its existing Singapore power station, targeting commercial operations in 2030, subject to approvals.",
    "evidence_kind": "independently_verified_primary_source_summary"
   },
   {
    "id": "singapore-sembcorp-micron-power-2026:verified-primary",
    "url": "https://www.sembcorp.com/sg/news-and-insights/news/2026/sembcorp-strengthens-singapore-portfolio-with-new-power-investments-and-long-term-power-purchase-agreements/",
    "quote": "Separately, Sembcorp signed a retail power purchase agreement to supply Micron with up to 700 MW of electricity from 2028 through 2042. The announced PPA starts before the new Senoko units' target operational date and is not announced as a dedicated supply agreement from those units.",
    "claim": "Sembcorp has signed a retail power agreement to supply Micron with up to 700 MW from 2028 through 2042. Separately, its associate Senoko Energy plans approximately 1 GW of new generating capacity at its existing Singapore power station, targeting commercial operations in 2030, subject to approvals.",
    "evidence_kind": "independently_verified_primary_source_summary"
   }
  ],
  "reason": "Power procurement and generation sequencing; corrects false dedicated-plant and start-date premise."
 },
 {
  "id": "web-a69cde3f3ba0ba9e111c",
  "expected": "ce705d48b9da387ce2fdc4a9a88eaf9be8e48861059a7ca80f08882dc6100ed0",
  "subject": "Ecuador: qué puede cambiar el financiamiento de reformas para la inversión eléctrica",
  "body": "El Banco Asiático de Inversión en Infraestructura aprobó el 17 de diciembre un financiamiento soberano de 100 millones de dólares para apoyar reformas de transición energética y resiliencia económica en Ecuador. Se trata de financiamiento basado en políticas, no de una partida destinada directamente a construir centrales eléctricas.\n\nPropongo un artículo sobre cómo las medidas para fomentar la inversión privada en generación podrían modificar las decisiones de las empresas eléctricas. El análisis distinguiría los cambios de política que favorecen la inversión de los contratos y proyectos que posteriormente puedan materializarse.",
  "claims": [
   {
    "id": "ecuador-energy-resilience-aiib-2026:verified-primary",
    "url": "https://www.aiib.org/en/projects/details/2026/approved/ecuador-energy-transition-and-economic-resilience-project.html",
    "quote": "AIIB's project-specific approved page lists USD 100 million sovereign policy-based financing, approved on 17 December 2026, for Ecuador's Energy Transition and Economic Resilience Project.",
    "claim": "El Banco Asiático de Inversión en Infraestructura aprobó el 17 de diciembre un financiamiento soberano de 100 millones de dólares para apoyar reformas de transición energética y resiliencia económica en Ecuador. Se trata de financiamiento basado en políticas, no de una partida destinada directamente a construir centrales eléctricas.",
    "evidence_kind": "independently_verified_primary_source_summary"
   },
   {
    "id": "ecuador-energy-resilience-aiib-2026:verified-primary",
    "url": "https://www.aiib.org/en/projects/details/2026/approved/ecuador-energy-transition-and-economic-resilience-project.html",
    "quote": "The loan cofinances the World Bank's development policy financing, supports eight of nine prior actions, and aims to promote private investment in electricity generation, manage energy-price and commodity risks and improve fiscal resilience; it is not direct financing for new generation assets.",
    "claim": "El Banco Asiático de Inversión en Infraestructura aprobó el 17 de diciembre un financiamiento soberano de 100 millones de dólares para apoyar reformas de transición energética y resiliencia económica en Ecuador. Se trata de financiamiento basado en políticas, no de una partida destinada directamente a construir centrales eléctricas.",
    "evidence_kind": "independently_verified_primary_source_summary"
   }
  ],
  "reason": "Spanish investigative core distinguishes policy finance from individual electricity assets; restores previously held genuine Ecuador news outlet."
 },
 {
  "id": "web-cf33d4b5562dc9bfc1f3",
  "expected": "d57c0712c72cfbb944b3de31b89ad09c7c2bd1cceee1fc718e50f85fcce15fb7",
  "subject": "Karakalpak Sement: recovering energy from the existing cement plant",
  "body": "The EBRD’s project disclosure lists a proposed US$27 million loan package for Karakalpak Sement, including clinker-line upgrades and waste-heat recovery. The project is exploratory; the disclosure distinguishes the EBRD’s own financing component from proposed concessional co-financing.\n\nI propose examining how recovering heat from the existing kiln and clinker cooler to generate on-site power could change electricity purchasing and production costs at the plant. The article would distinguish the expected operating benefits of the equipment from the proposed financing package.",
  "claims": [
   {
    "id": "uzbekistan-karakalpak-sement-ebrd-2026:verified-primary",
    "url": "https://www.ebrd.com/home/work-with-us/projects/psd/57371.html",
    "quote": "The project summary for Karakalpak Sement, project ID 57371, disclosed 18 December 2026, lists status Exploratory and approval date 19 January 2027.",
    "claim": "The EBRD’s project disclosure lists a proposed US$27 million loan package for Karakalpak Sement, including clinker-line upgrades and waste-heat recovery. The project is exploratory; the disclosure distinguishes the EBRD’s own financing component from proposed concessional co-financing.",
    "evidence_kind": "independently_verified_primary_source_summary"
   },
   {
    "id": "uzbekistan-karakalpak-sement-ebrd-2026:verified-primary",
    "url": "https://www.ebrd.com/home/work-with-us/projects/psd/57371.html",
    "quote": "The proposed USD 27 million senior secured loan supports clinker-line upgrades, waste heat recovery and related working capital. The EBRD finance summary is USD 20.25 million, with up to USD 6.75 million GCF concessional cofinancing; total project cost is USD 33 million.",
    "claim": "The EBRD’s project disclosure lists a proposed US$27 million loan package for Karakalpak Sement, including clinker-line upgrades and waste-heat recovery. The project is exploratory; the disclosure distinguishes the EBRD’s own financing component from proposed concessional co-financing.",
    "evidence_kind": "independently_verified_primary_source_summary"
   },
   {
    "id": "uzbekistan-karakalpak-sement-ebrd-2026:verified-primary",
    "url": "https://www.ebrd.com/home/work-with-us/projects/psd/57371.html",
    "quote": "The waste heat recovery system would recover heat from the existing clinker cooler and kiln to generate on-site electricity without additional fuel combustion, reducing reliance on grid power.",
    "claim": "The EBRD’s project disclosure lists a proposed US$27 million loan package for Karakalpak Sement, including clinker-line upgrades and waste-heat recovery. The project is exploratory; the disclosure distinguishes the EBRD’s own financing component from proposed concessional co-financing.",
    "evidence_kind": "independently_verified_primary_source_summary"
   }
  ],
  "reason": "On-site generation from existing plant heat and operating cost mechanism; correct project record and financing components."
 },
 {
  "id": "web-fa58a91d82bad969d2a8",
  "expected": "4e12a9d2893288b1c8ce43d224bdd6aef41136fa92e152300e1a1f0ebe1e2f4d",
  "subject": "Egypt’s fertiliser efficiency reforms: what could change for gas-intensive producers?",
  "body": "The African Development Bank approved a US$500 million concessional loan for general budget support in Egypt. The programme targets increased fertiliser savings through improved distribution and more efficient use.\n\nI propose examining how better targeting of fertiliser demand might affect production planning and natural gas requirements for Egypt’s fertiliser manufacturers. The article would explore the relationship between agricultural distribution, factory utilisation and gas feedstock demand without assuming that the policy target has already changed production.",
  "claims": [
   {
    "id": "egypt-resilience-reform-loan-2026:verified-primary",
    "url": "https://www.afdb.org/en/news-and-events/press-releases/egypt-african-development-bank-approves-500-99527",
    "quote": "The AfDB approved a USD 500 million concessional loan on 15 December 2026 for the first phase of Egypt's Private Sector Development and Economic Resilience Support Program, a two-year general budget-support programme.",
    "claim": "The African Development Bank approved a US$500 million concessional loan for general budget support in Egypt. The programme targets increased fertiliser savings through improved distribution and more efficient use.",
    "evidence_kind": "independently_verified_primary_source_summary"
   },
   {
    "id": "egypt-resilience-reform-loan-2026:verified-primary",
    "url": "https://www.afdb.org/en/news-and-events/press-releases/egypt-african-development-bank-approves-500-99527",
    "quote": "The programme targets raising renewables from 13% to 35% of Egypt's installed electricity capacity by 2028/29 and raising fertiliser savings from 200,000 to one million tonnes through improved targeting and use.",
    "claim": "The African Development Bank approved a US$500 million concessional loan for general budget support in Egypt. The programme targets increased fertiliser savings through improved distribution and more efficient use.",
    "evidence_kind": "independently_verified_primary_source_summary"
   }
  ],
  "reason": "Domestic fertiliser and gas feedstock mechanism, relevant to Egyptian oil and gas trade coverage."
 },
 {
  "id": "web-107b8dd203b4bc2aa8df",
  "expected": "018efd5c470e9448a82bafc3eef002ed21e4d20a7ce6bf8dd3ae3a092776aaf1",
  "route": "Law firm client/business contact, not an editorial publication.",
  "routeStatus": "EXCLUDED_ROUTE"
 },
 {
  "id": "web-2fc695ed6d33b1a19394",
  "expected": "64eb8dcfb6519e7d6d53ba95ab9d10e17b2d23b8708355626807b16ae3756173",
  "route": "The named Energy Magazine has no verified editorial route at the saved generic publisher mailbox.",
  "routeStatus": "EXCLUDED_ROUTE"
 },
 {
  "id": "web-380fbc5d433d8ef28b21",
  "expected": "d9709c6bbd8d49a799bb2277d6cca1536768b03db4b79b160868d4b079b9265f",
  "route": "AIIB institutional communications, not independent publisher submission.",
  "routeStatus": "EXCLUDED_ROUTE"
 },
 {
  "id": "web-7eff5ce400e738f895eb",
  "expected": "aeddb8bcb1f7fcb3a6ae1acaf914813d43cb36769e821b59de9b3c43af489637",
  "route": "The publication covers bioenergy and its associated markets; the road concession contains no demonstrated bioenergy connection.",
  "routeStatus": "EXCLUDED_FIT"
 },
 {
  "id": "web-88e37594305568f2b08d",
  "expected": "43f3463cf332c87d86f6b1d9e602f69896471dcb3d25cf526f9fcd2f287bdc56",
  "route": "Membership contact, not editorial submission.",
  "routeStatus": "EXCLUDED_ROUTE"
 },
 {
  "id": "web-9963469c95a76b59ee76",
  "expected": "1d6acbef426db3efae1a15f8edb7990cd3e3131b8995ec63fc4817e428608578",
  "route": "Events mailbox; previously excluded by owner.",
  "routeStatus": "EXCLUDED_ROUTE"
 },
 {
  "id": "web-bf1b645045279be22a45",
  "expected": "fcf2fd6bf54ecab470b56f12fda1dbe691423b0935b27abdc0664a744b36ceca",
  "route": "Solar Power World explicitly serves US solar installers and contractors; no demonstrated direct US market connection to the Bolivia financing legislation.",
  "routeStatus": "EXCLUDED_FIT"
 },
 {
  "id": "web-ca756f841c4c84a65b46",
  "expected": "ea0f0e8fe017a9a9a0335a78434d3064fef21ac22c3788d8d181a703260d4c9d",
  "route": "This TXF address is published for commercial access and subscription enquiries, not editorial submissions.",
  "routeStatus": "EXCLUDED_ROUTE"
 },
 {
  "id": "web-efe140782d41765f9c4c",
  "expected": "cf024bd6a410d9167fe02398d4792db441996713c7a663300a9f2b9a3935bca9",
  "route": "Institutional press enquiries, not independent editorial submission.",
  "routeStatus": "EXCLUDED_ROUTE"
 },
 {
  "id": "web-f0bf4294532eb166fc21",
  "expected": "1251f101387d2d754c0d86e57b5d09283649aa01e847f382a80466f33d9e3c75",
  "route": "Generic association contact, not verified editorial submission.",
  "routeStatus": "EXCLUDED_ROUTE"
 }
];
export async function applyCleanDec18({workspace,plan,initial,onComplete=async()=>{}}){
 const campaignId=plan.id,is19=campaignId===replayPlans[1].id,tag=is19?clean19Tag:cleanOwnerTag,cleanItems=is19?clean19Items:cleanOwnerItems;
 if(!replayPlans.some(p=>p.id===campaignId&&p.date===initial.scan?.snapshot_date))return {status:'OUT_OF_SCOPE'};
 if(initial.owner_review_replays?.[tag]?.completed_at)return {status:'ALREADY_CLEANED'};
 await workspace.mutate(campaignId,s=>{((s.owner_review_replays??={})[tag]??={items:{},started_at:new Date().toISOString(),expected_count:cleanItems.length,replay_tag:tag});});
 for(const item of cleanItems){
  const {id,expected:originalExpected,route,routeStatus,subject,body,claims,reason}=item;
  const state=(await workspace.adapter.read(campaignId)).value;
  // Accept only the independently inspected historical version, or the exact saved output of the authorised performance run. Never overwrite an owner's later edit or decision.
  const previous=is19?state.owner_review_replays?.['dec19-owner-performance-retest-20261219']?.items?.[id]:null;
  const expected=previous?.before===originalExpected&&previous.after===state.assets[id]?.fingerprint?previous.after:originalExpected;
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
  const rule_id=is19?(['web-9532986bdfe06dcb3fc1','web-34517b6897d0567d1c65','web-7f723edc3c3f3d80fac8','web-cf33d4b5562dc9bfc1f3','web-5ed63727d43549481001'].includes(id)?'learn-source-precision':'learn-causal-originality'):id==='web-067e3c1d6114b1670444'||id==='web-ab49ec778314099e0fc3'||id==='web-bde94c58ea73370633c7'?'learn-destination-fit':'learn-causal-originality';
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
  let result=await lock.query('SELECT pg_try_advisory_lock(hashtext($1)) AS ok',[replayTag+':'+plan.id]);
  // A retiring deployment may still hold the existing historical replay lock. Wait briefly, without concurrent writes or provider calls.
  for(let attempt=0;!result.rows[0].ok&&attempt<6;attempt++){await new Promise(resolve=>setTimeout(resolve,10000));result=await lock.query('SELECT pg_try_advisory_lock(hashtext($1)) AS ok',[replayTag+':'+plan.id]);}
  if(!result.rows[0].ok)return {status:'IN_PROGRESS'};
  const initial=(await workspace.adapter.read(plan.id))?.value;
  if(initial?.scan?.snapshot_date!==plan.date||initial.phase!=='PUBLICATION_REVIEW')return {status:'CAMPAIGN_NOT_READY'};
  if(initial.owner_review_replays?.[replayTag]?.completed_at){
   if(plan.id===replayPlans[0].id&&initial.owner_review_replays?.[reprocessTag]?.completed_at&&!initial.owner_review_replays[replayTag].diagnostic_v5?.interpretation_retest?.completed_at)
    return await diagnoseReplay({workspace,plan:{...plan,sample:'web-678ac37567d5b50cd3ae'},askFor,initial});
   if(plan.id===replayPlans[0].id&&!initial.owner_review_replays?.[reprocessTag]?.completed_at)return await reprocessDec18({workspace,pool,plan,askFor,correspondence,onComplete,initial});
   if(plan.id===replayPlans[0].id&&!initial.owner_review_replays?.[cleanOwnerTag]?.completed_at)return await applyCleanDec18({workspace,plan,initial,onComplete});
   if(plan.id===replayPlans[0].id&&!initial.owner_review_replays?.['dec18-performance-retest-20261219']?.completed_at)return await reprocessDec18({workspace,pool,plan,askFor,correspondence,initial,tag:'dec18-performance-retest-20261219',selectedIds:['web-ab49ec778314099e0fc3','web-c03197ed018abe79a039'],dryRun:true});
   if(plan.id===replayPlans[0].id&&!initial.owner_review_replays?.['dec18-source-retest-20261219']?.completed_at)return await reprocessDec18({workspace,pool,plan,askFor,correspondence,initial,tag:'dec18-source-retest-20261219',selectedIds:['web-c03197ed018abe79a039'],dryRun:true});
   if(plan.id===replayPlans[1].id){
    if(!initial.owner_review_replays?.[clean19Tag]?.completed_at){
      await applyCleanDec18({workspace,plan,initial,onComplete});
      const after=(await workspace.adapter.read(plan.id)).value;
      if(!after.owner_review_replays?.['dec19-source-performance-retest-20261219']?.completed_at)return await reprocessDec18({workspace,pool,plan,askFor,correspondence,initial:after,tag:'dec19-source-performance-retest-20261219',selectedIds:['web-9532986bdfe06dcb3fc1','web-cf33d4b5562dc9bfc1f3'],dryRun:true});
    }else if(!initial.owner_review_replays?.['dec19-source-performance-retest-20261219']?.completed_at)return await reprocessDec18({workspace,pool,plan,askFor,correspondence,initial,tag:'dec19-source-performance-retest-20261219',selectedIds:['web-9532986bdfe06dcb3fc1','web-cf33d4b5562dc9bfc1f3'],dryRun:true});
   }
   // Owner-authorised demonstration after the quantity-scope repair. Use the existing
   // writer/matcher/editor on retained discoveries; never replace or distribute the live drafts.
   if(plan.id===replayPlans[0].id&&!initial.owner_review_replays?.['dec18-final-demonstration-20261219']?.completed_at)
    return await reprocessDec18({workspace,pool,plan,askFor,correspondence,initial,tag:'dec18-final-demonstration-20261219',selectedIds:['web-c03197ed018abe79a039'],dryRun:true});
   if(plan.id===replayPlans[1].id&&!initial.owner_review_replays?.['dec19-final-demonstration-20261219']?.completed_at)
    return await reprocessDec18({workspace,pool,plan,askFor,correspondence,initial,tag:'dec19-final-demonstration-20261219',selectedIds:['web-34517b6897d0567d1c65','web-5ed63727d43549481001','web-9532986bdfe06dcb3fc1'],dryRun:true});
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

