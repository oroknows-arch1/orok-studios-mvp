import {prepare} from '../../vendor/emradar-v3-authoritative/clean/prepare.js';
import {reviewProposals} from './proposal-review.mjs';
import {campaignAsk} from './provider.mjs';
import {renderXGraphic} from './x-graphic.mjs';

// One bounded real-provider test on a saved, signed Scanner publication.
// A distinct non-campaign key is deliberately outside all owner/distribution routes.
export const liveXProofId='testing-room:live-x-writing-check:2026-12-19-v5';
export const sourceCampaignId='v3-a9f3c7708e0476a4f0d7dcbe746d1470';
const recordIds=[
  'singapore-sembcorp-micron-power-2026',
  'ecuador-energy-resilience-aiib-2026'
];
export function proofReport(state){
 const entry=state?.assets?.x;
 const asset=entry?.asset;
 const status=state?.editorial_review?.x?.status??'UNASSESSED';
 return {status,phase:state?.phase,cards:asset?.visual_brief?.cards?.map(({id,headline})=>({id,headline}))??[],
  visual_sha256:asset?.visual_sha256??null,
  editorial_reason:state?.editorial_review?.x?.reason??null,
  generations:Object.values(state?.research_calls??{}).filter(x=>x.kind==='x-editorial').length,
  verifications:Object.values(state?.research_calls??{}).filter(x=>x.kind==='proposal-verification').length,
  provider_usage:Object.values(state?.research_calls??{}).filter(x=>x.usage).map(x=>({kind:x.kind,usage:x.usage})),
  owner_decisions:Object.keys(state?.decisions??{}).length,
  deliveries:Object.keys(state?.deliveries??{}).length};
}
export async function runLiveXProof({adapter,workspace,openai}){
 const existing=await adapter.read(liveXProofId);
 if(['READY','HOLD'].includes(existing?.value?.editorial_review?.x?.status))
   return {result:'EXISTING_TEST',...proofReport(existing.value)};
 const original=(await adapter.read(sourceCampaignId))?.value;
 if(original?.phase!=='PUBLICATION_REVIEW'||original.scan?.snapshot_date!=='2026-12-19')
   throw Error('X_LIVE_PROOF_SIGNED_SOURCE_UNAVAILABLE');
 const records=original.preparation_input?.document?.records?.filter(r=>recordIds.includes(r.id));
 if(records?.length!==recordIds.length||records.some(r=>!r.evidence?.length))
   throw Error('X_LIVE_PROOF_EVIDENCE_MISSING');
 const scan={...original.scan,source_key:'isolated-live-x-test:'+original.scan.source_key};
 const publication={id:liveXProofId,scan,document:{snapshot_date:scan.snapshot_date,records}};
 const ask=campaignAsk({adapter,workspace,openai,campaignId:liveXProofId});
 let state=await prepare({publication,adapter,workspace,ask,
   findOutlet:async()=>({status:'NO_FIT',reason:'Isolated X test: no outreach',destinations:[]}),
   email:a=>a,graphic:renderXGraphic,lessonOptions:{catalog:[]}});
 if(state.phase!=='PUBLICATION_REVIEW'||!state.assets?.x)
   return {result:'X_WRITING_FAILED',...proofReport(state),warnings:state.preparation_warnings??[]};
 state=await reviewProposals({state,workspace,ask,correspondence:async()=>[],invite:async()=>{}});
 return {result:state.editorial_review?.x?.status==='READY'?'PASS':'FAIL',
   ...proofReport(state)};
}

import {reviseX} from './x-editorial-revision.mjs';
// Use the production X brief, renderer, reviewer and budget. All drafts, learning
// and review changes stay under test keys. No distribution or invitation callbacks.
export async function runFeatureSamples({adapter,workspace,openai,brief,readEvidence,loadLessonOptions}){
 if(Date.now()>=Date.parse('2027-01-01T00:00:00+11:00'))return;
 for(const [source,day] of [['v3-79f651ed8af7983c721f251c7bf2556e','2026-12-31'],[sourceCampaignId,'2026-12-19']]){
  const id='testing-room:x-feature:'+day+':01';
  if(await adapter.read(id))continue;
  const original=(await adapter.read(source))?.value;
  const records=original?.preparation_input?.document?.records;
  if(original?.scan?.snapshot_date!==day||!records?.length||!original.scan.source_key)continue;
  if(!await adapter.compareAndSwap(id+':once',null,{source,day}))continue;
  const publication={id,scan:{...original.scan,source_key:'isolated-live-x-test:'+original.scan.source_key},document:{snapshot_date:day,records}};
  const raw=campaignAsk({adapter,workspace,openai,campaignId:id}), apply=brief(publication);
  const lessonOptions=await loadLessonOptions();
  const ask=async(kind,instructions,data)=>{
   if(!['x-editorial','proposal-verification','owner-revision'].includes(kind))throw Error('X_SAMPLE_ONLY');
   if(kind==='x-editorial'){
    ({instructions,data}=await apply(kind,instructions,data,lessonOptions.catalog));
    await workspace.mutate(id,s=>{s.sample_inputs=data.map(r=>({id:r.id,provenance:r.evidence?.map(e=>e.provenance),earlier:r.earlier_coverage_context_only?.length||0}));});
   }
   return raw(kind,instructions,data);
  };
  try{
   const state=await prepare({publication,adapter,workspace,ask,readEvidence,lessonOptions,graphic:renderXGraphic,email:a=>a,
    findOutlet:async()=>({status:'NO_FIT',reason:'X sample only',destinations:[]})});
   if(!state.assets?.x)continue;
   const isolated={mutate:workspace.mutate.bind(workspace),check:workspace.check.bind(workspace),adapter:{
    read:k=>adapter.read(k),compareAndSwap:async(k,v,value)=>{
     if(k!=='editorial-intelligence-library')throw Error('X_SAMPLE_ONLY');
     return adapter.compareAndSwap(id+':lesson',null,{lesson:value.lessons.at(-1)});
    }}};
   await reviseX({workspace:isolated,campaignId:id,expected:state.assets.x.fingerprint,ask,readEvidence,graphic:renderXGraphic});
  }catch(error){
   await adapter.compareAndSwap(id+':error',null,{reason:String(error.message).slice(0,140)});
  }
 }
}
