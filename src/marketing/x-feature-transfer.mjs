import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {passedXCriteria} from './x-criteria.mjs';
import {revisionWorkflow} from './x-editorial-revision.mjs';

// The signed editorial bridge stages large PNGs under private, content-addressed
// keys. Only an existing, undecided X draft can receive a reviewed replacement.
export async function transferXFeature(workspace,{campaignId,batchId,feature}){
 if(!/^v3-[a-f0-9]{32}$/.test(campaignId)||!/^x-feature-[a-f0-9]{32}$/.test(batchId))throw Error('INVALID_X_BATCH');
 const {expected,recordId,title,body,source,sha256,parts,criteria,assessment,reason}=feature;
 if(!/^[a-f0-9]{64}$/.test(sha256)||!Number.isInteger(parts)||parts<1||parts>12||
   typeof title!=='string'||!title.trim()||title.length>140||typeof body!=='string'||!body.trim()||body.length>12000||
   typeof reason!=='string'||!reason.trim()||!passedXCriteria(criteria)||typeof source!=='string'||!source.startsWith('https://')||
   body.split(/\s+/).filter(w=>/^https?:/i.test(w)).join(' ')!==source||
   assessment!==fingerprint({body,title,recordId,source,sha256}))throw Error('INVALID_X_FEATURE');
 const base='testing-room:cover:'+sha256+':';
 const image=(await Promise.all(Array.from({length:parts},async(_,i)=>{
   const chunk=(await workspace.adapter.read(base+i))?.value?.chunk;
   if(typeof chunk!=='string'||!chunk||chunk.length>800000)throw Error('X_MEDIA_MISSING');
   return chunk;
 }))).join('');
 const digest=fingerprint(feature);
 const saved=await workspace.mutate(campaignId,state=>{
   const prior=state.editorial_batches?.[batchId];
   if(prior){if(prior.digest!==digest||state.assets?.x?.fingerprint!==prior.after)throw Error('EDITORIAL_BATCH_CONFLICT');return;}
   const old=state.assets?.x,asset=old?.asset;
   if(state.phase!=='PUBLICATION_REVIEW'||state.id!==campaignId||asset?.kind!=='X'||asset.destination_id!=='x'||old.fingerprint!==expected||
     fingerprint(asset)!==expected||state.decisions?.x||state.deliveries?.x||state.editorial_review?.x?.pending)throw Error('STALE_ASSET_REVISION');
   const record=state.preparation_input?.document?.records?.find(r=>r.id===recordId);
   const index=record?.evidence?.findIndex(e=>e.url===source);
   const card=asset.visual_brief?.cards?.find(c=>c.id===recordId);
   if(!card||!(index>=0)||!asset.formation_ids?.includes(recordId)||body===asset.body)throw Error('X_FEATURE_SOURCE_REQUIRED');
   const graphic={visual_brief:{date:state.scan.snapshot_date,cards:[{...card,headline:title}]},formation_ids:[recordId],
     visual_mime:'image/png',visual_base64:image,visual_sha256:sha256,visual_brand_version:'emradar-single-feature-v1',x_media_only:false};
   const at=new Date().toISOString(),claims=[{id:recordId+':'+index,url:source}];
   workspace.save(state,'x',expected,{body},{kind:'REVISE',summary:reason,sources:claims,workflow:revisionWorkflow},graphic,[claims[0].id]);
   const after=state.assets.x.fingerprint;
   workspace.check(state,'x',state.assets.x.asset);
   const entry={batchId,workflow:revisionWorkflow,before:expected,after,assessed_fingerprint:after,at,action:'REVISE',status:'READY',criteria,reason,claims};
   (state.editorial_review??={}).x=entry;
   ((state.editorial_history??={}).x??=[]).push(entry);
   (state.editorial_batches??={})[batchId]={digest,after,at};
 });
 return {campaignId,batchId,fingerprint:saved.assets.x.fingerprint,status:saved.editorial_review.x.status};
}
