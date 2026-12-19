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
