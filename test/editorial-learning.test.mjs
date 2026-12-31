import test from 'node:test';
import assert from 'node:assert/strict';
import {Workspace,fingerprint} from '../vendor/emradar-v3-authoritative/clean/workspace.js';
import {reviewProposals} from '../src/marketing/proposal-review.mjs';
import {ruleIds,enrichEditorialInput,retainEditorialLearning,reconcileEditorialLearning,validCorrections,classifyOwnerCorrection} from '../src/marketing/editorial-learning.mjs';
function memory(initial={}){
 const rows=new Map(Object.entries(initial).map(([id,value])=>[id,{version:1,value}]));
 return {read:async id=>structuredClone(rows.get(id)??null),compareAndSwap:async(id,version,next)=>{
  if((rows.get(id)?.version??null)!==version)return false;
  rows.set(id,{version:(version??0)+1,value:structuredClone(next)});return true;}};
}
const catalog=[{id:'old-policy-finance',stages:['intelligence','writing'],subjects:['sectoral permits','regulatory reform'],guidance:'Separate funding of policy reform from asset construction.',kind:'inferred_lesson',observed_at:'2026-12-08'},{id:'unrelated',stages:['writing'],subjects:['fishery'],guidance:'irrelevant',observed_at:'2026-12-08'}];
const criteria=Object.fromEntries(['accuracy','substantiation','originality','professional_publication_quality'].map(k=>[k,{status:'PASS',reason:'Supported final wording and reader-specific angle.'}]));
test('historic lessons are retrieved from full evidence, universal doctrine mandatory, X isolated',()=>{
 const input={record:{id:'chile-permits',evidence:[{claim:'Sectoral permits and regulatory reform'}]},outlet:{name:'The Northern Miner'}};
 const enriched=enrichEditorialInput('pitch','Write',input,catalog);
 assert.deepEqual(enriched.data.required_editorial_rules.map(l=>l.id),ruleIds);
 assert.deepEqual(enriched.data.retained_editorial_lessons.map(l=>l.id),['old-policy-finance']);
 assert.match(enriched.instructions,/Apply every applicable/);
 assert.deepEqual(enrichEditorialInput('x-editorial','X',input,catalog),{instructions:'X',data:input});
 assert.deepEqual(enrichEditorialInput('proposal-verification','X',{kind:'X'},catalog),{instructions:'X',data:{kind:'X'}});
});
test('one existing editorial review corrects a false financing premise, stores findings and accumulates deduplicated learning; approval still required',async()=>{
 const id='campaign',assetId='etex',recordId='etex-record',original={kind:'EMAIL',subject:'€700m project',body:'EBRD is financing €700m for Nigeria. The article would investigate local plasterboard supply.',to:'editor@example.com',formation_ids:[recordId],review_status:'READY'};
 const originalFp=fingerprint(original),evidence='EBRD participation amounts to EUR 50 million. Total Schuldschein issuance is EUR 700 million.';
 const state={id,phase:'PUBLICATION_REVIEW',scan:{snapshot_date:'2026-12-18'},assets:{[assetId]:{asset:original,fingerprint:originalFp}},destinations:[{id:assetId,name:'Example',destination_class:'EDITORIAL_PUBLICATION',publication_verified:true,contact_verified:true,contact:{email:original.to,eligible:true}}],preparation_input:{document:{records:[{id:recordId,evidence:[{url:'https://www.ebrd.com/home/work-with-us/projects/psd/57930.html',claim:evidence}]}]}},events:[],decisions:{},deliveries:{}};
 const adapter=memory({[id]:state,'editorial-intelligence-library':{lessons:catalog,receipts:[]}});
 const workspace=new Workspace({adapter,formatEmail:x=>x,checkRecipient:()=>{}});
 let calls=0,invites=0,events=[];
 const fixedBody='EBRD is participating with EUR 50 million in EUR 700 million of debt. The article would investigate local plasterboard supply.';
 const ask=async(kind,instructions,data)=>{calls++;assert.equal(kind,'proposal-verification');assert.match(instructions,/same review/i);return {id:assetId,status:'VERIFIED',reason:'Corrected scope',criteria,revised_subject:'€50m participation',revised_body:fixedBody,claims:[{id:recordId+':0',quote:evidence,claim:'EUR 50 million participation in EUR 700 million debt'}],deficiencies:[{rule_id:'learn-finance-scope-stage',field:'body',before:'EBRD is financing €700m for Nigeria.',after:'EBRD is participating with EUR 50 million in EUR 700 million of debt.',reason:'Lender share conflated with issuance'}]};};
 const result=await reviewProposals({state,workspace,ask,correspondence:async()=>[],invite:async()=>{invites++;},learn:async e=>{events=e;await retainEditorialLearning(adapter,e);}});
 assert.equal(calls,1);assert.equal(invites,1);assert.equal(result.assets[assetId].asset.body,`Dear Example Editorial Team,\n\n${fixedBody}\n\nBest regards,`);
 assert.equal(result.editorial_review[assetId].status,'READY');assert.equal(result.editorial_review[assetId].action,'REVISE');assert.equal(result.editorial_review[assetId].assessed_fingerprint,result.assets[assetId].fingerprint);
 assert.deepEqual(result.editorial_review[assetId].criteria,criteria);assert.equal(result.editorial_review[assetId].learning_events.length,1);
 assert.equal(result.decisions[assetId],undefined);await assert.rejects(workspace.claimDelivery(id,assetId,result.assets[assetId].fingerprint,{readyOnly:true}),/EXACT_APPROVAL_REQUIRED/);
 let library=(await adapter.read('editorial-intelligence-library')).value;
 assert.equal(library.lessons.length,catalog.length+ruleIds.length);assert.equal(library.lessons.find(l=>l.id==='learn-finance-scope-stage').occurrences,1);
 await retainEditorialLearning(adapter,events);
 await reconcileEditorialLearning({query:async sql=>({rows:sql.includes('learning_events')?events.map(incident=>({incident})):[]})},adapter,id);
 library=(await adapter.read('editorial-intelligence-library')).value;
 assert.equal(library.lessons.find(l=>l.id==='learn-finance-scope-stage').occurrences,1);
 const repeated=enrichEditorialInput('pitch','Write',{record:{theme:'New debt financing'}},library.lessons).data.required_editorial_rules.find(l=>l.id==='learn-finance-scope-stage');assert.equal(repeated.observed_recurrences,undefined,'Unverified recurrence counts remain in audit history, not writing context');assert.equal(repeated.verified_example,undefined,'A reviewer edit alone cannot validate a lesson');
 assert.deepEqual(validCorrections([{rule_id:'learn-finance-scope-stage',field:'body',before:'invented quote',after:'debt',reason:'fake'}],original,{body:fixedBody}),[]);
});
test('real unsupported premise stays on existing individual hold rather than invented correction',async()=>{
 const id='bad',a={kind:'EMAIL',subject:'Unsupported premise',body:'Unsupported factual statement.',to:'editor@example.com',formation_ids:['r'],review_status:'READY'};
 const state={id,phase:'PUBLICATION_REVIEW',scan:{snapshot_date:'2026-12-18'},assets:{a:{asset:a,fingerprint:fingerprint(a)}},destinations:[{id:'a'}],preparation_input:{document:{records:[{id:'r',evidence:[{url:'https://example.org',claim:'A genuine retained source passage.'}]}]}},decisions:{},deliveries:{}};
 const adapter=memory({[id]:state}),workspace=new Workspace({adapter,formatEmail:x=>x,checkRecipient:()=>{}});
 const result=await reviewProposals({state,workspace,ask:async()=>({id:'a',status:'VERIFIED',criteria,claims:[{id:'r:0',quote:'A manufactured quote',claim:'fake'}],revised_subject:'',revised_body:'',deficiencies:[]}),correspondence:async()=>[],invite:async()=>assert.fail('no invitation')});
 assert.equal(result.editorial_review.a.status,'HOLD');assert.equal(result.assets.a.asset.body,a.body);
});

test('owner-approved edit categories are derived from changed wording, unchanged copy is not a lesson',()=>{const before={subject:'Debt',body:'A loan financed the full project. Key uncertainties remain.'};const after={subject:'Debt',body:'A loan of up to EUR 20m was approved.'};assert.ok(classifyOwnerCorrection(before,after).includes('learn-finance-scope-stage'));assert.ok(classifyOwnerCorrection(before,after).includes('learn-causal-originality'));assert.deepEqual(classifyOwnerCorrection(before,before),[]);});
