import test from 'node:test';
import assert from 'node:assert/strict';
import {prepare} from '../vendor/emradar-v3-authoritative/clean/prepare.js';
import {editorialLessons} from '../vendor/emradar-v3-authoritative/clean/editorial-lessons.js';
import {MarketingWorkspace,criteria} from '../src/marketing/x-criteria.mjs';
import {reviewProposals} from '../src/marketing/proposal-review.mjs';
import {enrichEditorialInput} from '../src/marketing/editorial-learning.mjs';

const catalog=['EMAIL','X','SHARED'].map(channel=>({id:'lesson-'+channel,channel,stages:['writing'],kind:'inferred_lesson',subjects:['port'],guidance:channel+'-only-example',observed_at:'2026-12-18'}));
const record={id:'port',theme:'Port expansion',location:'Country',status:'FORMING',evidence:[{fact:'Earlier summary',url:'https://example.org/early'}],causal_chain:{connected_companies_and_tickers:['Authority']}};
const quote='The authority approved a port plan.';
const evidence={id:'port:verified',url:'https://example.org/verified',passages:[quote],supersedes_retained_summary:true};
const readEvidence=async()=>[evidence];
const outlet={id:'journal',name:'Journal',record_id:'port',contact:{email:'desk@example.org',eligible:true},contact_verified:true,publication_verified:true,destination_class:'EDITORIAL_PUBLICATION'};
const headline='Authority approves port plan';
async function run(failure){
 let row=null,invites=0;
 const adapter={read:async()=>structuredClone(row),compareAndSwap:async(_,v,value)=>{
  if((row?.version??null)!==v)return false;row={version:(v??0)+1,value:structuredClone(value)};return true;
 }};
 const workspace=new MarketingWorkspace({adapter,formatEmail:a=>a,checkGraphic:()=>{},checkRecipient:()=>{}});
 const calls=[];
 async function ask(kind,instructions,data){
  if(kind==='pitch')data={...data,source_evidence:await readEvidence()};
  const input=enrichEditorialInput(kind,instructions,data,catalog);
  calls.push({kind,...input});
  if(kind===failure)throw Error('FIXTURE_FAILURE');
  if(kind==='pitch')return {subject:'Port plan and terminal operators',body:'The authority approved a port plan. How could it affect cargo handling contracts?'};
  if(kind==='x-editorial')return {lead:'Port update',follow:'More from EMRADAR',stories:[{id:'port',headline,commentary:'A port plan has received approval.',sources:[evidence.id]}]};
  if(data.kind===failure)throw Error('FIXTURE_REVIEW_FAILED');
  return {id:data.id,status:'VERIFIED',reason:'Supported',claims:[{id:evidence.id,claim:quote,quote}],
   criteria:Object.fromEntries(criteria.map(k=>[k,{status:'PASS',reason:'Fixture'}])),
   headline_checks:[{id:'port',headline,status:'VERIFIED',evidence_id:evidence.id,quote,reason:'Supported'}]};
 }
 let state=await prepare({publication:{id:'fixture',scan:{source_key:'fixture'},document:{records:[record]}},workspace,adapter,ask,
   email:a=>a,graphic:async()=>({}),findOutlet:async()=>({status:'MATCHED',destinations:[outlet]}),lessonOptions:{catalog},readEvidence});
 state=await reviewProposals({state,workspace,readEvidence,ask,invite:async()=>invites++,correspondence:async()=>[{id:'journal',body:'Publisher-only note'}]});
 assert.equal(invites,1);assert.equal(state.phase,'PUBLICATION_REVIEW');assert.deepEqual(state.decisions,{});assert.deepEqual(state.deliveries,{});
 assert.equal(state.preparation_input.document.records[0].evidence[0].fact,'Earlier summary');
 return {state,calls};
}
test('one campaign, separate prompts and lessons, one corrected evidence source and one invitation',async()=>{
 const {state,calls}=await run();
 assert.equal(calls.length,4);
 for(const r of Object.values(state.editorial_review))assert.equal(r.status,'READY');
 assert.equal(workspaceCount(state),1);
 assert.match(state.assets.x.asset.body,/example.org\/verified/);
 const social=calls.find(x=>x.kind==='x-editorial'),pitch=calls.find(x=>x.kind==='pitch');
 assert.doesNotMatch(social.instructions,/investigate the event|overlooked fact|pitch|commercial mechanism/i);
 assert.match(social.data[0].evidence[0].statement,/authority approved/);
 assert.doesNotMatch(pitch.instructions,/commercial mechanism|one or two directly attributable facts/);
 assert.doesNotMatch(JSON.stringify(social.data),/EMAIL-only/);
 assert.doesNotMatch(JSON.stringify(pitch.data),/X-only/);
 for(const item of [social,pitch])assert.match(JSON.stringify(item.data),/SHARED-only/);
 const reviews=calls.filter(x=>x.kind==='proposal-verification');
 assert.equal(reviews.length,2);
 for(const r of reviews)assert.deepEqual(r.data.evidence,[evidence]);
 const x=reviews.find(r=>r.data.kind==='X');
 assert.doesNotMatch(JSON.stringify(x),/Publisher-only|readership|pitch|commercial mechanism|EMAIL-only/i);
 assert.match(x.instructions,/factual headline is sufficient/i);
 assert.match(JSON.stringify(reviews.find(r=>r.data.kind==='EMAIL')),/Publisher-only/);
});
function workspaceCount(state){return new MarketingWorkspace({checkRecipient:()=>{}}).readyEmailBatch(state).items.length;}
for(const [failure,other] of [['pitch','x'],['x-editorial','journal'],['EMAIL','x'],['X','journal']]){
 test(failure+' failure leaves the other channel ready',async()=>{
  const {state}=await run(failure);assert.equal(state.editorial_review[other].status,'READY');
  if(['X','EMAIL'].includes(failure))assert.equal(state.editorial_review[failure==='X'?'x':'journal'].status,'HOLD');
 });
}
test('legacy proposal lessons and feedback stay private while verified shared guidance reaches both',()=>{
 const entries=[{...catalog[0],channel:undefined,id:'publisher-fit-requires-editorial-channel'},{...catalog[1],channel:undefined,id:'benpro-financing-scope'},{...catalog[2],kind:'publisher_feedback',id:'feedback'}];
 const ids=channel=>editorialLessons('writing',{catalog:entries,channel,record}).map(l=>l.id);
 assert.deepEqual(ids('X'),['benpro-financing-scope']);assert.ok(ids('EMAIL').includes('feedback'));
});

import {verifyRevisionLearning,verifyXPreparationLearning} from '../src/marketing/revision-learning-proof.mjs';
import {createHash} from 'node:crypto';
test('both production learning controls can run twice without contacting providers',async()=>{
 const rows=new Map();
 const adapter={read:async id=>structuredClone(rows.get(id)),compareAndSwap:async(id,v,value)=>{
  if((rows.get(id)?.version??null)!==v)return false;
  rows.set(id,{version:(v??0)+1,value:structuredClone(value)});return true;
 }};
 const workspace=new MarketingWorkspace({adapter,formatEmail:a=>a,checkGraphic:()=>{},checkRecipient:()=>{}});
 const lessonOptions={catalog:[{...catalog[2],id:'benpro-financing-scope',channel:undefined,subjects:['BENPRO']}]};
 const graphic=async()=>({visual_base64:Buffer.from('fixture').toString('base64'),visual_sha256:createHash('sha256').update('fixture').digest('hex')});
 for(let n=0;n<2;n++){
  await verifyRevisionLearning({workspace,lessonOptions});
  await verifyXPreparationLearning({workspace,lessonOptions,graphic});
 }
});
