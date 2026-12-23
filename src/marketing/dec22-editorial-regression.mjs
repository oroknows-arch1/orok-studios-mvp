import {Workspace,fingerprint} from '../../vendor/emradar-v3-authoritative/clean/workspace.js';
import {draftPitch,scannerFormation} from '../../vendor/emradar-v3-authoritative/clean/research.js';
import {campaignAsk,editorialPublisherProfile} from './provider.mjs';
import {enrichEditorialInput} from './editorial-learning.mjs';
import {editorialSourceReader} from './source.mjs';
import {reviewProposals} from './proposal-review.mjs';
import {courtesyComplete} from './proposal-courtesy.mjs';
import {spending} from './budget.mjs';

const sourceId='v3-b021017eb2e7e019f4ddfcdd82525129';
const firstTestKey='testing-room:dec22-editorial-regression:b310e92f-v1';
const retestKey='testing-room:dec22-editorial-regression:topic-and-remit-v2';
const scopeKey='testing-room:dec22-editorial-regression:milestone-scope-v3';
const selected=new Set(['web-08579c3e3202b85c1aef','web-1b78d40b9e4c4d277398','web-6dc580afc05eefce476b','web-6e5c892cb9bd33fbe9fa','web-bbd043666a5014a08814','web-d90f7905b7b92e1df791']);
const reason=e=>/^[A-Z0-9_]{3,100}$/.test(e?.message)?e.message:'REGRESSION_ITEM_FAILED';
export async function runDec22Regression({adapter,workspace,pool,openai,retest=false,scope=false}){
 const testKey=scope?scopeKey:retest?retestKey:firstTestKey;
 const lock=await pool.connect();
 try{
  if(!(await lock.query('SELECT pg_try_advisory_lock(hashtext($1)) AS ok',[testKey])).rows[0].ok)return {status:'RUNNING'};
  const prior=await adapter.read(testKey);
  if(prior?.value?.completed_at)return {status:'ALREADY_COMPLETE',counts:prior.value.counts};
  const source=await adapter.read(sourceId),historical=source?.value;
  if(historical?.scan?.snapshot_date!=='2026-12-22')throw Error('REGRESSION_SOURCE_MISSING');
  const ids=Object.keys(historical.assets).filter(id=>historical.assets[id].asset.kind==='EMAIL'&&(scope?id==='web-4bf259895d687767fdfb':!retest||selected.has(id))).sort();
  if(ids.length!==(scope?1:retest?6:14))throw Error('REGRESSION_EXPECTED_14');
  const guarded={read:async key=>{if(key!==testKey)throw Error('REGRESSION_SCOPE');return adapter.read(key);},compareAndSwap:async(key,v,next)=>{if(key!==testKey)throw Error('REGRESSION_SCOPE');return adapter.compareAndSwap(key,v,next);}};
  const testWorkspace=new Workspace({adapter:guarded,formatEmail:workspace.formatEmail,checkRecipient:workspace.checkRecipient,checkGraphic:workspace.checkGraphic});
  if(!prior)await guarded.compareAndSwap(testKey,null,{id:testKey,scan:historical.scan,source_id:sourceId,source_version:source.version,evidence_mode:(retest||scope)?'retained-source-direct-passage-recovery':'retained-only',source_fingerprints:Object.fromEntries(ids.map(id=>[id,historical.assets[id].fingerprint])),items:{},research_calls:{},distribution_performed:false,started_at:new Date().toISOString()});
  const catalog=(await adapter.read('editorial-intelligence-library'))?.value?.lessons??[];
  // No fresh source lookups. The established source reader preserves retained excerpts and verified summaries.
  const readEvidence=editorialSourceReader((retest||scope)?undefined:async()=>{throw Error('RETAINED_EVIDENCE_ONLY');});
  const askRaw=campaignAsk({adapter:guarded,workspace:testWorkspace,openai,campaignId:testKey,budget:spending(adapter)});
  const records=historical.preparation_input?.document?.records??[];
  const completed=(await guarded.read(testKey)).value.items;
  const queue=ids.filter(id=>!completed[id]);
  async function process(id){
   const original=historical.assets[id],dest=historical.destinations.find(d=>d.id===id),profile=editorialPublisherProfile(id,dest);
   const rec=records.find(r=>original.asset.formation_ids?.includes(r.id));
   let result={id,publisher:profile?.name,language:profile?.language,readership:profile?.readership,source_record:rec?.id,original_fingerprint:original.fingerprint};
   try{
    if(!rec||!dest)throw Error('REGRESSION_INPUT_MISSING');
    const evidence=await readEvidence(rec);result.evidence=evidence;
    const ask=async(kind,instructions,data)=>{
     if(kind==='pitch')data={...data,source_evidence:evidence,outlet:{name:profile.name,readership:profile.readership,language:profile.language,coverage_url:profile.coverage_url,coverage_evidence:profile.coverage_evidence}};
     const enriched=enrichEditorialInput(kind,instructions,data,catalog);
     return askRaw(kind,enriched.instructions,enriched.data);
    };
    let raw;
    const pitch=await draftPitch(scannerFormation(rec),profile,async(...args)=>{raw=await ask(...args);return raw;},{catalog});
    result.writer_response=raw;
    if(!pitch){result.status=raw?.skip?'WRITER_SKIPPED':'WRITER_INCOMPLETE';}
    else{
     const asset=workspace.formatEmail({...original.asset,...pitch,review_status:'READY'});
     result.writer={subject:asset.subject,body:asset.body,courtesy:courtesyComplete(asset.body)};
     const stage={id:sourceId,phase:'PUBLICATION_REVIEW',scan:historical.scan,assets:{[id]:{asset,fingerprint:fingerprint(asset)}},destinations:[dest],preparation_input:{document:{records:[rec]}},decisions:{},deliveries:{},events:[]};
     let row={version:1,value:structuredClone(stage)};
     const memory={read:async key=>key===sourceId?structuredClone(row):null,compareAndSwap:async(key,v,next)=>{if(key!==sourceId||row.version!==v)return false;row={version:v+1,value:structuredClone(next)};return true;}};
     const isolated=new Workspace({adapter:memory,formatEmail:workspace.formatEmail,checkRecipient:workspace.checkRecipient,checkGraphic:workspace.checkGraphic});
     const replies=[];
     const reviewed=await reviewProposals({state:stage,workspace:isolated,ask:async(...args)=>{const reply=await ask(...args);replies.push(reply);return reply;},readEvidence,correspondence:async()=>[],invite:async()=>{},learn:async()=>{}});
     const final=reviewed.assets[id].asset;
     result.final={subject:final.subject,body:final.body,courtesy:courtesyComplete(final.body),fingerprint:reviewed.assets[id].fingerprint};
     result.review=reviewed.editorial_review[id];result.reviewer_responses=replies;result.status=result.review?.status??'REVIEW_INCOMPLETE';
    }
   }catch(error){result.status='FAILED';result.reason=reason(error);}
   await testWorkspace.mutate(testKey,s=>{s.items[id]??=result;});
   console.info('MARKETING_DEC22_REGRESSION_ITEM',JSON.stringify({id,status:result.status,publisher:result.publisher}));
  }
  // Only the isolated provider calls and test results are persisted; no owner links or live campaign mutations.
  await Promise.all(Array.from({length:3},async()=>{while(queue.length)await process(queue.shift());}));
  const saved=await testWorkspace.mutate(testKey,s=>{s.counts=Object.values(s.items).reduce((a,x)=>(a[x.status]=(a[x.status]??0)+1,a),{});s.completed_at=new Date().toISOString();});
  return {status:'COMPLETE',counts:saved.counts};
 }finally{await lock.query('SELECT pg_advisory_unlock(hashtext($1))',[testKey]).catch(()=>{});lock.release();}
}
