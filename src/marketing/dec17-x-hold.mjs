// One-time, fingerprint-bound hold of the 17 December graphic reported by the owner.
// Never alters the Scanner, unrelated campaigns, approvals, deliveries or saved image.
const campaignId='v3-83a5ae525c64d164843bba7d5b4f736c';
const fingerprint='dbfefaa90454f1a40c6f8ae583e7e9da5d46a88c60b7b6f9864071dc8b10308d';
const batchId='dec17-x-headline-source-hold-20261219';

export async function holdDec17X(workspace){
  const row=await workspace.adapter.read(campaignId);
  if(!row)return 'CAMPAIGN_ABSENT';
  const state=row.value;
  if(state.editorial_batches?.[batchId])return 'ALREADY_HELD';
  if(state.phase!=='PUBLICATION_REVIEW'||state.assets?.x?.fingerprint!==fingerprint||
    state.decisions?.x||state.deliveries?.x)return 'NOT_ELIGIBLE';
  await workspace.transferEditorial(campaignId,{batchId,items:[{
    id:'x',fingerprint,action:'HOLD',
    reason:'Owner held the X-only image: Australia, Kazakhstan and Uzbekistan financing-stage headlines require source-calibrated correction; accompanying-post footer must be removed. No publishing authorised.'
  }]});
  return 'HELD';
}
