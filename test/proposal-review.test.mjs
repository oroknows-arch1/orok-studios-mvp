import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewProposals} from '../src/marketing/proposal-review.mjs';
import {Workspace,fingerprint} from '../vendor/emradar-v3-authoritative/clean/workspace.js';
import {readFileSync} from 'node:fs';

test('corrects factual holds, preserves unknowns as questions, isolates provider failures and is idempotent',async()=>{
 const passage='The agreement was signed in May.';
 const assets=Object.fromEntries(['a','b','c','d'].map(id=>{
   const asset={kind:'EMAIL',to:id+'@example.org',subject:'Agreement',body:passage,formation_ids:['r'],destination_id:id};
   return [id,{asset,fingerprint:fingerprint(asset)}];
 }));
 let value={id:'test',phase:'PUBLICATION_REVIEW',scan:{},assets,destinations:[{id:'b',destination_class:'EDITORIAL_PUBLICATION',publication_verified:true,contact_verified:true,contact:{email:'b@example.org'}}],decisions:{d:{decision:'REJECT'}},
   preparation_input:{document:{records:[{id:'r',evidence:[{url:'https://example.org/',claim:passage}]}]}}};
 const workspace=new Workspace({adapter:{read:async()=>({value}),compareAndSwap:async(k,v,s)=>{value=s;return true;}},checkRecipient(){},formatEmail:a=>a});
 const events=[];
 const run=()=>reviewProposals({state:value,workspace,correspondence:async()=>[],invite:async()=>{
   if(!events.includes('invite'))assert.equal(value.editorial_review.c.status,'HOLD');events.push('invite');
 },ask:async(kind,_,{id})=>{
   assert.equal(kind,'proposal-verification');events.push(id);if(id==='a')throw Error('RESEARCH_PROVIDER_UNAVAILABLE');
   return {id,status:'VERIFIED',claims:[{id:'r:0',quote:id==='c'?'The project opened yesterday.':passage,claim:passage}]};
 }});
 await run();await run();await run();
 assert.deepEqual(events,['a','b','invite','c','invite']);
 assert.equal(value.editorial_review.a.status,'HOLD');
 assert.equal(value.editorial_review.a.operational_failure,'RESEARCH_PROVIDER_UNAVAILABLE');
 assert.equal(value.proposal_recovery.a.disposition,'RECOVERY_PENDING');
 assert.equal(value.editorial_review.c.status,'READY');
 assert.match(value.assets.c.asset.body,/The agreement was signed in May\./);
 assert.doesNotMatch(value.assets.c.asset.body,/opened yesterday/);
 assert.equal(value.editorial_review.b.status,'READY');
 assert.deepEqual(value.decisions,{d:{decision:'REJECT'}});
 assert.equal(workspace.readyEmailBatch(value).items.length,1);
});

test('discards a held proposal only after retained evidence is exhausted and keeps owner decisions stale-safe',async()=>{
 const asset={kind:'EMAIL',to:'a@example.org',subject:'Exclusive result',body:'Unsupported.',formation_ids:['r'],destination_id:'a'};
 const fp=fingerprint(asset);let value={id:'test',phase:'PUBLICATION_REVIEW',scan:{},assets:{a:{asset,fingerprint:fp}},destinations:[],decisions:{},
   preparation_input:{document:{records:[{id:'r',missing_evidence:['Named award'],evidence:[]}]}}};
 const workspace=new Workspace({adapter:{read:async()=>({value}),compareAndSwap:async(k,v,s)=>{value=s;return true;}},checkRecipient(){},formatEmail:a=>a});
 const args={workspace,correspondence:async()=>[],invite:async()=>{},ask:async()=>assert.fail('no provider call without evidence')};
 await reviewProposals({state:value,...args});
 await reviewProposals({state:value,...args});
 await reviewProposals({state:value,...args});
 assert.equal(value.editorial_review.a.status,'EXCLUDED');
 assert.equal(value.proposal_recovery.a.disposition,'DISCARDED');
 assert.deepEqual(value.decisions,{});
});
test('production cannot call the campaign auditor or the former copy pass',()=>{
 const runtime=readFileSync(new URL('../src/marketing/runtime.mjs',import.meta.url),'utf8');
 assert.doesNotMatch(runtime,/gemini|google\.assess|runDailyEditorialReview|correctCopy|sandbox-campaign-assess/i);
});

test('provider constrains citations to this proposal and reuses the reservation on restart',async()=>{
 const {campaignAsk}=await import('../src/marketing/provider.mjs');
 const value={research_calls:{}},requests=[];
 const ask=campaignAsk({campaignId:'c',adapter:{read:async()=>({value})},workspace:{mutate:async(_,fn)=>fn(value)},
   budget:{reserve:async()=>({}),settle:async()=>{}},openai:{responses:{create:async request=>{
     requests.push(request);return {output_text:'{"id":"a","status":"HOLD","reason":"missing","claims":[]}'};
   }}}});
 const data={id:'a',fingerprint:'version1',evidence:[{id:'record:0'}]};
 await ask('proposal-verification','check',data);
 await ask('proposal-verification','check',{...data,correspondence:[]});
 assert.equal(requests.length,1);
 const format=requests[0].text.format;
 assert.equal(format.strict,true);
 assert.deepEqual(format.schema.properties.claims.items.properties.id.enum,['record:0']);
});
