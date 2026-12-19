import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';

const campaignId='v3-83a5ae525c64d164843bba7d5b4f736c';
const expected='6206e5c2cb966aace91784129ea7a8936c19c76ee1b0e60dd5089b39912404f4';
const batchId='dec17-x-image-only-20261219';

export async function makeDec17XImageOnly(workspace){
 const row=await workspace.adapter.read(campaignId);
 if(!row)return 'CAMPAIGN_ABSENT';
 const s=row.value;
 if(s.editorial_batches?.[batchId])return 'ALREADY_IMAGE_ONLY';
 if(s.phase!=='PUBLICATION_REVIEW'||s.assets?.x?.fingerprint!==expected||
    fingerprint(s.assets.x.asset)!==expected||
    s.editorial_review?.x?.status!=='HOLD'||
    s.editorial_review?.x?.batchId!=='dec17-verified-x-correction-20261219'||
    s.decisions?.x||s.deliveries?.x)return 'NOT_ELIGIBLE';
 return workspace.mutate(campaignId,live=>{
   if(live.editorial_batches?.[batchId])return;
   const prior=live.assets?.x;
   if(live.phase!=='PUBLICATION_REVIEW'||prior?.fingerprint!==expected||
      fingerprint(prior.asset)!==expected||live.decisions?.x||live.deliveries?.x)
      throw Error('DEC17_IMAGE_ONLY_STALE');
   const asset={...prior.asset,x_media_only:true};
   const next=fingerprint(asset);
   ((live.editorial_versions??={}).x??=[]).push(structuredClone(prior));
   live.assets.x={asset,fingerprint:next};
   const old=live.editorial_review.x;
   const record={...old,batchId,action:'REVISE',before:expected,after:next,at:new Date().toISOString(),
      status:'HOLD',pending:true,reason:'Exact corrected image only for X; retain the full research narrative privately in Owner Review. No owner decision or publication.'};
   live.editorial_review.x=record;
   ((live.editorial_history??={}).x??=[]).push(record);
   (live.editorial_batches??={})[batchId]={digest:fingerprint([expected,next]),count:1};
   (live.events??=[]).push({type:'X_IMAGE_ONLY_PREPARATION',destination_id:'x',before:expected,after:next,at:record.at});
 }).then(()=> 'IMAGE_ONLY_PENDING_REVIEW');
}
