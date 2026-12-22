// Isolated live test of actual writing and existing editorial review, no production campaign mutation.
import {scannerFormation,draftPitch} from '../../vendor/emradar-v3-authoritative/clean/research.js';
import {fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {campaignAsk,editorialPublisherProfile} from './reliability-provider.mjs';
import {reviewProposals,proposalCore} from './reliability-review.mjs';
import {enrichEditorialInput} from './reliability-candidate.mjs';
import {editorialSourceReader,readSource} from './reliability-source.mjs';
export const probeKey='testing-room:editorial-reliability-20261222-v5';
const cases=[
 ['v3-2a51316985e44d207504a381508185ac','web-13d05e6302aa9746dc21'],
 ['v3-a9f3c7708e0476a4f0d7dcbe746d1470','web-9532986bdfe06dcb3fc1'],
 ['v3-b021017eb2e7e019f4ddfcdd82525129','web-4bf259895d687767fdfb'],
 ['v3-b021017eb2e7e019f4ddfcdd82525129','web-14c466ae38a7286ea7d5'],
 ['v3-b021017eb2e7e019f4ddfcdd82525129','web-fa58a91d82bad969d2a8']
];
export async function runReliabilityProbe({adapter,workspace,openai,formatEmail}){
 if(await adapter.read(probeKey))return;
 const sources=[],destinations=[];
 for(const [cid,id] of cases){
  const state=(await adapter.read(cid))?.value;
  const dest=state?.destinations.find(d=>d.id===id);
  const record=state?.preparation_input.document.records.find(r=>r.id===dest?.record_id);
  if(!dest?.contact_verified||!dest?.publication_verified||!record)throw Error('TEST_SOURCE_MISSING');
  const profile=editorialPublisherProfile(id,dest);
  sources.push(record);
  destinations.push({...dest,publisher_profile:{readership:profile.readership,language:profile.language,coverage_url:profile.coverage_url,coverage_evidence:profile.coverage_evidence},readership:profile.readership,language:profile.language,story_match:undefined,angle:undefined,fit:undefined});
 }
 const scan={snapshot_date:'2026-12-22',source_key:probeKey};
 const initial={id:probeKey,phase:'PUBLICATION_REVIEW',scan,preparation_input:{document:{records:sources}},destinations,assets:{},decisions:{},deliveries:{},events:[],probe:{status:'RUNNING',cases,started_at:new Date().toISOString(),candidate:'0ff1f08b21fb9850633b7b6616656812d4953130',trace:[],skipped:[],errors:[]}};
 if(!await adapter.compareAndSwap(probeKey,null,initial))return;
 const raw=campaignAsk({adapter,workspace,openai,campaignId:probeKey}),reader=editorialSourceReader(readSource);
 const catalog=(await adapter.read('editorial-intelligence-library'))?.value?.lessons??[];
 const ask=async(kind,instructions,data)=>{
  if(kind==='pitch'){
   const rec=sources.find(r=>r.id===data.record?.id);
   if(rec)data={...data,source_evidence:await reader(rec)};
   const dest=destinations.find(d=>d.record_id===data.record?.id&&d.name===data.outlet?.name);
   if(dest){const profile=editorialPublisherProfile(dest.id,dest);data={...data,outlet:{name:profile.name,readership:profile.readership,language:profile.language,coverage_url:profile.coverage_url,coverage_evidence:profile.coverage_evidence}};}
  }
  ({instructions,data}=enrichEditorialInput(kind,instructions,data,catalog));
  // Save exactly what the actual model receives, as an isolated test artifact.
  await workspace.mutate(probeKey,s=>s.probe.trace.push({kind,instructions,data}));
  return raw(kind,instructions,data);
 };
 try{
  for(const d of destinations){
   const rec=sources.find(r=>r.id===d.record_id),f=scannerFormation(rec);
   try{
    const draft=await draftPitch(f,{name:d.name,readership:d.readership,language:d.language,fit:d.fit,angle:d.angle},ask,{catalog});
    if(!draft){await workspace.mutate(probeKey,s=>s.probe.skipped.push(d.id));continue;}
    const asset=formatEmail({kind:'EMAIL',campaign_id:probeKey,destination_id:d.id,to:d.contact.email,formation_ids:[rec.id],evidence_ids:f.facts.map(x=>x.evidence_id),review_status:'READY',...draft});
    await workspace.mutate(probeKey,s=>{s.assets[d.id]={asset,fingerprint:fingerprint(asset)};});
   }catch(error){await workspace.mutate(probeKey,s=>s.probe.errors.push({id:d.id,reason:String(error.message).slice(0,200)}));}
  }
  const before=(await adapter.read(probeKey)).value;
  const after=await reviewProposals({state:before,workspace,ask,readEvidence:reader,correspondence:async()=>[],invite:async()=>{},learn:async()=>{}});
  await workspace.mutate(probeKey,s=>{s.probe.status='OUTPUTS_READY_FOR_INDEPENDENT_ASSESSMENT';s.probe.finished_at=new Date().toISOString();s.probe.outputs=Object.entries(after.assets).map(([id,a])=>({id,subject:a.asset.subject,body:proposalCore(a.asset.body),fingerprint:a.fingerprint,review:after.editorial_review?.[id]}));});
 }catch(error){await workspace.mutate(probeKey,s=>{s.probe.status='FAILED';s.probe.error=String(error.message).slice(0,300);});}
}
