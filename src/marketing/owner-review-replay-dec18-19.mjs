import {Workspace,fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {scannerFormation,draftPitch} from '../../vendor/emradar-v3-authoritative/clean/research.js';
import {reviewProposals} from './proposal-review.mjs';
import {enrichEditorialInput,retainEditorialLearning,routeReason} from './editorial-learning.mjs';
import {matchingRecord,compactOutlet,editorialPublisherProfile,directoryAssessmentInstructions} from './provider.mjs';
import {editorialSourceReader} from './source.mjs';
import {passedXCriteria} from './x-criteria.mjs';

export const replayTag='dec18-19-learning-review-v1';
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
export async function reprocessDec18({workspace,pool,plan,askFor,correspondence,onComplete=async()=>{},initial}){
 const campaignId=plan.id,tag=reprocessTag;
 if(initial.owner_review_replays?.[tag]?.completed_at)return {status:'ALREADY_REPROCESSED'};
 const ids=Object.keys(initial.assets).filter(id=>initial.assets[id].asset.kind==='EMAIL').sort();
 if(ids.length>30)throw Error('REPLAY_SIZE_EXCEEDED');
 let state=await workspace.mutate(campaignId,s=>{((s.owner_review_replays??={})[tag]??={
  items:{},matches:{},expected:Object.fromEntries(ids.map(id=>[id,s.assets[id].fingerprint])),expected_count:ids.length,started_at:new Date().toISOString(),replay_tag:tag
 });});
 const expected=state.owner_review_replays[tag].expected;
 const raw=askFor(campaignId,53);
 const catalog=async()=>(await workspace.adapter.read('editorial-intelligence-library'))?.value?.lessons??[];
 const readEditorialEvidence=editorialSourceReader(initial.id===replayPlans[0].id?undefined:async()=>{throw Error('FIXTURE_SOURCE_UNAVAILABLE');});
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
  const commit=options=>commitReplayItem({workspace,campaignId,id,expected:fp,tag,holdFailure:true,...options});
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
   if(events.length)try{await retainEditorialLearning(workspace.adapter,events);}catch{}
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
 try{await onComplete(campaignId,outcome);}catch{}
 return {status:'REPROCESSED',campaignId,counts:outcome.counts,ready:outcome.ready_count};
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
