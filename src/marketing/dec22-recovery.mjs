import plan from './dec22-review.json' with {type:'json'};
import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {criteria} from './x-criteria.mjs';
import {proposalCore} from './proposal-review.mjs';
import {renderXGraphic} from './x-graphic.mjs';
export const revisionId='independent-review-20261222-v1';

function verifyState(s){
 if(s.id!==plan.campaign_id||s.phase!=='PUBLICATION_REVIEW'||Object.keys(s.assets).length!==15)throw Error('WRONG_REVIEW');
 const records=s.preparation_input.document.records;
 for(const item of [...plan.items,plan.x]){
  const old=s.assets[item.id];
  if(old?.fingerprint!==item.before||fingerprint(old.asset)!==item.before||s.decisions?.[item.id]||s.deliveries?.[item.id])throw Error('STALE_ASSET_REVISION');
  if(item.id!=='x'){
   const d=s.destinations.find(o=>o.id===item.id),record=records.find(r=>r.id===item.record_id);
   if(d?.name!==item.publisher||!old.asset.formation_ids.includes(item.record_id)||record?.evidence[0]?.url!==plan.primary_evidence[item.record_id]?.source)throw Error('RETAINED_SOURCE_CHANGED');
  }
 }
 const before=s.assets.x.asset.visual_brief;
 if(before.date!==plan.x.visual_brief.date||before.cards.length!==plan.x.visual_brief.cards.length||
 before.cards.some((c,i)=>c.id!==plan.x.visual_brief.cards[i].id))throw Error('STALE_X_BRIEF');
 for(const card of plan.x.visual_brief.cards)if(records.find(r=>r.id===card.id)?.evidence[0]?.url!==plan.primary_evidence[card.id]?.source)throw Error('RETAINED_SOURCE_CHANGED');
}
export async function correctedX(old){
 return {...old,review_status:'READY',body:plan.x.body,visual_brief:plan.x.visual_brief,
 evidence_ids:plan.x.visual_brief.cards.map(c=>c.id+':0'),...await renderXGraphic(plan.x.visual_brief)};
}
export function applyReview(s,workspace,x){
 if(s.editorial_batches?.[revisionId])return;
 verifyState(s);
 const at=new Date().toISOString();
 s.editorial_review??={};s.editorial_history??={};s.editorial_versions??={};s.editorial_batches??={};s.events??=[];
 for(const item of [...plan.items,plan.x]){
  const id=item.id,old=s.assets[id],before=item.before,isX=id==='x',excluded=item.action==='EXCLUDE';
  let findings=structuredClone(item.findings),status=excluded?'EXCLUDED':'READY',reason=excluded?item.reason:Object.values(findings).map(f=>f.reason).join(' ');
  if(!excluded){
   if(!criteria.every(k=>findings[k]?.status==='PASS'))throw Error('INCOMPLETE_EDITORIAL_FINDINGS');
   try{
    if(isX){
     workspace.check(s,id,x);
     (s.editorial_versions[id]??=[]).push(structuredClone(old));
     s.assets[id]={asset:x,fingerprint:fingerprint(x)};
     s.events.push({type:'X_EDITORIAL_CORRECTION',destination_id:id,before,after:s.assets[id].fingerprint,at});
    }else{
     workspace.save(s,id,before,{subject:item.subject,body:item.body},undefined,undefined,[item.record_id+':0']);
     const a=s.assets[id].asset;
     if(proposalCore(a.body)!==item.body||a.subject!==item.subject)throw Error('FINAL_COPY_CHANGED');
     workspace.check(s,id,a);
    }
   }catch(error){
    status='HOLD';reason='Recovery validation: '+String(error.message).slice(0,250);
    findings.professional_publication_quality={status:'HOLD',reason};
    // The existing individual-hold path protects an incomplete or invalid item, without blocking others.
   }
  }
  const after=s.assets[id].fingerprint;
  const evidence=isX?plan.x.visual_brief.cards.map(c=>({id:c.id+':0',url:plan.primary_evidence[c.id].source,fact:plan.primary_evidence[c.id].facts})):
   [{id:item.record_id+':0',url:plan.primary_evidence[item.record_id].source,fact:plan.primary_evidence[item.record_id].facts}];
  const report={batchId:revisionId,before,after,assessed_fingerprint:after,action:status==='HOLD'?'HOLD':excluded?'EXCLUDE':'REVISE',
   status,at,criteria:findings,reason,sources:item.sources,evidence,
   ...(isX?{card_findings:plan.x.visual_brief.cards.map(c=>({id:c.id,headline:c.headline,source:plan.primary_evidence[c.id].source}))}:{})};
  s.editorial_review[id]=report;(s.editorial_history[id]??=[]).push(report);
 }
 const rows=Object.values(s.editorial_review);
 s.campaign_editorial={provider:'Independent primary-source review',verified:rows.filter(r=>r.status==='READY').length,held:rows.filter(r=>r.status==='HOLD').length,excluded:rows.filter(r=>r.status==='EXCLUDED').length,revised:rows.filter(r=>r.before!==r.after).length};
 s.editorial_batches[revisionId]={digest:fingerprint(plan),at,count:rows.length};
}
export async function recover22({workspace,access,integration,origin}){
 const adapter=workspace.adapter;
 let state=(await adapter.read(plan.campaign_id))?.value;
 if(state?.phase!=='PUBLICATION_REVIEW')return;
 if(!state.editorial_batches?.[revisionId]){
  verifyState(state);
  const x=await correctedX(state.assets.x.asset);
  state=await workspace.mutate(plan.campaign_id,s=>applyReview(s,workspace,x));
 }
 const batch=state.editorial_batches[revisionId];
 if(batch.digest!==fingerprint(plan))throw Error('RECOVERY_RECORD_CHANGED');
 if(!batch.notified){
  if(Object.entries(state.assets).some(([id,a])=>state.editorial_review[id]?.after!==a.fingerprint||state.decisions?.[id]||state.deliveries?.[id]))return;
  if(!Object.values(state.editorial_review).some(r=>r.status==='READY'))return;
  await access.issue(plan.campaign_id,{revisionId});
  state=await workspace.mutate(plan.campaign_id,s=>{s.editorial_batches[revisionId].notified=true;});
 }
 const key='review:'+plan.campaign_id,review=(await adapter.read(key))?.value;
 if(review?.revision_id!==revisionId||!['NOTIFIED','CONSUMED'].includes(review.status)||review.mailbox_confirmation?.status==='PASS'||review.mailbox_inspections>=2)return;
 const input={provider_id:review.notification_receipt.provider_id,campaignId:plan.campaign_id,reviewOrigin:origin,token_hash:review.token_hash};
 let proof=await integration.inspectOwnerInvitation(input);
 if(proof.status!=='PASS')proof=await integration.inspectOwnerMailbox(input);
 await access.update(key,r=>r.notification_id===review.notification_id?{...r,mailbox_inspections:(r.mailbox_inspections??0)+1,mailbox_confirmation:proof}:r);
 console.info('DEC22_OWNER_REVIEW',proof.status,proof.reason??'');
}
