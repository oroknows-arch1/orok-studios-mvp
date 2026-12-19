import test from 'node:test';
import assert from 'node:assert/strict';
import {Workspace,fingerprint} from '../vendor/emradar-v3-authoritative/clean/workspace.js';
import {replayCampaign,replayTag,routeReason} from '../src/marketing/owner-review-replay-dec18-19.mjs';
function memory(initial){const rows=new Map(Object.entries(initial).map(([k,v])=>[k,{version:1,value:v}]));return {read:async id=>structuredClone(rows.get(id)??null),compareAndSwap:async(id,v,value)=>{if((rows.get(id)?.version??null)!==v)return false;rows.set(id,{version:(v??0)+1,value:structuredClone(value)});return true;}};}
test('scoped replay reviews original drafts, excludes known non-editorial addresses, retains owner decisions and X, and is idempotent',async()=>{
 const id='example',record={id:'r',theme:'Etex debt',location:'Nigeria',status:'FORMING',evidence:[{fact:'EBRD participation of EUR 50 million.',claim:'EBRD participation of EUR 50 million.',url:'https://www.ebrd.com/home/work-with-us/projects/psd/57930.html'}],causal_chain:{connected_companies_and_tickers:[]}};
 const entry=(destination_id,to,kind='EMAIL')=>{const asset={kind,to,campaign_id:id,destination_id,subject:'EUR 700 million from EBRD',body:'EBRD invests EUR 700 million.',formation_ids:['r'],review_status:'READY'};return {asset,fingerprint:fingerprint(asset)};};
 const assets={a:entry('a','editor@example.com'),b:entry('b','events@energynet.co.uk'),c:entry('c','editor2@example.com'),x:entry('x','x','X')};
 const state={id,phase:'PUBLICATION_REVIEW',scan:{snapshot_date:'2026-12-18'},assets,destinations:['a','b','c'].map(k=>({id:k,name:k,record_id:'r',destination_class:'EDITORIAL_PUBLICATION',publication_verified:true,contact_verified:true,contact:{email:assets[k].asset.to,eligible:true}})),preparation_input:{document:{records:[record]}},decisions:{c:{authority:'OWNER',decision:'APPROVE',asset_sha256:assets.c.fingerprint}},deliveries:{},events:[],editorial_review:{a:{status:'READY',after:assets.a.fingerprint},b:{status:'READY',after:assets.b.fingerprint},c:{status:'READY',after:assets.c.fingerprint},x:{status:'READY',after:assets.x.fingerprint}}};
 const adapter=memory({[id]:state,'editorial-intelligence-library':{lessons:[],receipts:[]}});
 const workspace=new Workspace({adapter,formatEmail:a=>a,checkRecipient:()=>{},checkGraphic:()=>{}});
 const pool={connect:async()=>({query:async()=>({rows:[{ok:true}]}),release(){}})};
 let calls=0,notifications=0;
 const criteria=Object.fromEntries(['accuracy','substantiation','originality','professional_publication_quality'].map(k=>[k,{status:'PASS',reason:'Corrected and supported'}]));
 const askFor=()=>async(kind,instruction,data)=>{calls++;assert.ok(data.required_editorial_rules.some(x=>x.id==='learn-finance-scope-stage'));if(kind==='pitch')return {subject:'EUR 50m from EBRD',body:'EBRD participation of EUR 50 million.',lesson_applications:[{lesson_id:'learn-finance-scope-stage',field:'body',excerpt:'EBRD participation of EUR 50 million.',reason:'Lender share distinguished'}]};
 return {id:data.id,status:'VERIFIED',reason:'Corrected',criteria,revised_subject:'EUR 50m from EBRD',revised_body:'EBRD participation of EUR 50 million.',claims:[{id:'r:0',quote:'EBRD participation of EUR 50 million.',claim:'EUR 50 million participation'}],deficiencies:[{rule_id:'learn-finance-scope-stage',field:'body',before:'EBRD invests EUR 700 million.',after:'EBRD participation of EUR 50 million.',reason:'Lender share corrected'}]};};
 const args={workspace,pool,plan:{id,date:'2026-12-18',sample:'a',limit:36},askFor,correspondence:async()=>[],onComplete:async()=>{notifications++}};
 const result=await replayCampaign(args);assert.equal(result.status,'COMPLETE');assert.deepEqual(result.counts,{EXCLUDED_ROUTE:1,SKIPPED_CHANGED_OR_DECIDED:1,REVISED:1});assert.equal(calls,2);assert.equal(notifications,1);
 const saved=(await adapter.read(id)).value;assert.equal(saved.assets.a.asset.body,'EBRD participation of EUR 50 million.');assert.equal(saved.assets.x.fingerprint,assets.x.fingerprint);assert.deepEqual(saved.decisions,state.decisions);assert.equal(saved.editorial_review.b.status,'EXCLUDED');assert.equal(saved.owner_review_replays[replayTag].writer_proof.applications.length,1);assert.equal(saved.owner_review_replays[replayTag].ready_count,2);
 assert.equal((await replayCampaign(args)).status,'ALREADY_COMPLETE');assert.equal(calls,2);assert.equal(notifications,1);
});
test('no inference from a generic publisher contact alone unless exact bad address or clearly non-editorial role',()=>{
 assert.ok(routeReason({to:'events@energynet.co.uk'},{}));assert.equal(routeReason({to:'editor@example.com'},{contact:{role:'Editorial team'}}),null);
});
