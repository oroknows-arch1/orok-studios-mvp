import {Workspace,fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {scannerFormation,draftPitch} from '../../vendor/emradar-v3-authoritative/clean/research.js';
import {reviewProposals} from './proposal-review.mjs';
import {enrichEditorialInput,retainEditorialLearning} from './editorial-learning.mjs';
import {passedXCriteria} from './x-criteria.mjs';

export const replayTag='dec18-19-learning-review-v1';
export const replayPlans=[
 {id:'v3-2a51316985e44d207504a381508185ac',date:'2026-12-18',sample:'web-05b578e090febc0b71f5',limit:36},
 {id:'v3-a9f3c7708e0476a4f0d7dcbe746d1470',date:'2026-12-19',sample:'web-ca756f841c4c84a65b46',limit:38}
];
const knownRoutes={
 'support@finance.ng':'Finance.ng publishes editor@finance.ng for submissions; existing address is the primary media/support contact, not the submission address.',
 'info@ssfa.org.sg':'Generic association contact, not a verified editorial submission channel.',
 'membership@infrapppworld.com':'Membership contact, not a verified editorial submission channel.',
 'bma@bmalaw.com.br':'Law firm client/business contact, not a verified editorial submission channel.',
 'press@gcfund.org':'Institutional press enquiries and interviews, not an editorial submission channel.',
 'events@energynet.co.uk':'Events mailbox; the owner previously excluded this same non-editorial destination.',
 'lingxiao.he@aiib.org':'Institutional media communications officer, not an independently verified editorial recipient.'
};
export function routeReason(asset,outlet){
 const address=String(asset.to??'').toLowerCase();
 const role=String(outlet?.contact?.role??'');
 if(knownRoutes[address])return knownRoutes[address];
 if(/\b(?:press enquiries|press inquiries|membership|advertising sales|event enquiries|corporate communications)\b/i.test(role)&&
    !/\b(?:editorial|editor|submissions)\b/i.test(role))return 'Published contact role is not an editorial submission route.';
 return null;
}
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
export async function commitReplayItem({workspace,campaignId,id,expected,staged,captured,route}){
 return workspace.mutate(campaignId,s=>{
  const replay=((s.owner_review_replays??={})[replayTag]??={items:{}});
  replay.items??={};if(replay.items[id])return;
  const set=(result)=>{replay.items[id]={...result,at:new Date().toISOString()};};
  if(!currentEligible(s,id,expected))return set({status:'SKIPPED_CHANGED_OR_DECIDED'});
  const old=s.assets[id],oldReview=s.editorial_review?.[id];
  const batchId=replayTag+'-'+fingerprint([id,expected]);
  if(route){
   const r={batchId,action:'EXCLUDE',status:'EXCLUDED',reason:route,before:expected,after:expected,at:new Date().toISOString(),sources:[]};
   (s.editorial_review??={})[id]=r;((s.editorial_history??={})[id]??=[]).push(r);
   return set({status:'EXCLUDED_ROUTE',before:expected,after:expected,reason:route});
  }
  const record=staged?.editorial_review?.[id],next=staged?.assets?.[id];
  if(record?.status==='READY'&&next?.fingerprint===fingerprint(next.asset)&&record.assessed_fingerprint===next.fingerprint&&passedXCriteria(record.criteria)&&record.claims?.length){
   if(next.asset.to!==old.asset.to||next.asset.kind!=='EMAIL'||next.asset.destination_id!==old.asset.destination_id||next.asset.campaign_id!==old.asset.campaign_id)throw Error('REPLAY_DESTINATION_CHANGED');
   workspace.check(s,id,next.asset);
   if(next.fingerprint!==expected){
    ((s.editorial_versions??={})[id]??=[]).push(structuredClone(old));
    (s.events??=[]).push(...(staged.events??[]).filter(e=>e.type==='ASSET_REVISED'&&e.destination_id===id));
    s.assets[id]=structuredClone(next);
   }
   const revised=old.asset.body!==next.asset.body||old.asset.subject!==next.asset.subject;
   const r={...record,batchId,before:expected,after:next.fingerprint,assessed_fingerprint:next.fingerprint,action:revised?'REVISE':'PRESERVE',replay:replayTag};
   (s.editorial_review??={})[id]=r;((s.editorial_history??={})[id]??=[]).push(r);
   return set({status:revised?'REVISED':'PRESERVED',before:expected,after:next.fingerprint,criteria:r.criteria,learning_events:r.learning_events??[],claims:r.claims.length});
  }
  if(record?.status==='HOLD'&&captured?.status==='HOLD'&&typeof captured.reason==='string'&&captured.reason.trim()){
   const r={...record,batchId,before:expected,after:expected,reason:captured.reason.slice(0,500),replay:replayTag};
   (s.editorial_review??={})[id]=r;((s.editorial_history??={})[id]??=[]).push(r);
   return set({status:'EDITORIAL_HOLD',before:expected,after:expected,reason:r.reason});
  }
  // A provider or verification failure is not a new editorial judgment. Preserve prior review, flag the replay outcome.
  return set({status:'REPLAY_UNVERIFIED',before:expected,after:expected,reason:record?.reason??'REPLAY_RESULT_UNAVAILABLE',prior_status:oldReview?.status??'UNASSESSED'});
 });
}
export async function replayCampaign({workspace,pool,plan,askFor,correspondence,onComplete=async()=>{}}){
 const lock=await pool.connect();
 const onLockError=()=>{};lock.on?.('error',onLockError);
 try{
  const result=await lock.query('SELECT pg_try_advisory_lock(hashtext($1)) AS ok',[replayTag+':'+plan.id]);
  if(!result.rows[0].ok)return {status:'IN_PROGRESS'};
  const initial=(await workspace.adapter.read(plan.id))?.value;
  if(initial?.scan?.snapshot_date!==plan.date||initial.phase!=='PUBLICATION_REVIEW')return {status:'CAMPAIGN_NOT_READY'};
  if(initial.owner_review_replays?.[replayTag]?.completed_at)return {status:'ALREADY_COMPLETE'};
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
