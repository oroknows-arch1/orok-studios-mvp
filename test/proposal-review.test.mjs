import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewProposals} from '../src/marketing/proposal-review.mjs';
import {Workspace,fingerprint} from '../vendor/emradar-v3-authoritative/clean/workspace.js';
import {readFileSync} from 'node:fs';

test('one failure, one ready, a fabricated quote and a decided item remain independent on replay',async()=>{
 const passage='The agreement was signed in May.';
 const assets=Object.fromEntries(['a','b','c','d'].map(id=>{
   const asset={kind:'EMAIL',to:id+'@example.org',subject:'Agreement',body:passage,formation_ids:['r'],destination_id:id};
   return [id,{asset,fingerprint:fingerprint(asset)}];
 }));
 let value={id:'test',phase:'PUBLICATION_REVIEW',scan:{},assets,destinations:[{id:'b',destination_class:'EDITORIAL_PUBLICATION',publication_verified:true,contact_verified:true,contact:{email:'b@example.org'}}],decisions:{d:{decision:'REJECT'}},
   preparation_input:{document:{records:[{id:'r',evidence:[{url:'https://example.org/',claim:passage}]}]}}};
 const workspace=new Workspace({adapter:{read:async()=>({value}),compareAndSwap:async(k,v,s)=>{value=s;return true;}},checkRecipient(){}});
 const events=[];
 const run=()=>reviewProposals({state:value,workspace,correspondence:async()=>[],invite:async()=>{
   assert.equal(value.editorial_review.c.status,'HOLD');events.push('invite');
 },ask:async(kind,_,{id})=>{
   assert.equal(kind,'proposal-verification');events.push(id);if(id==='a')throw Error('RESEARCH_PROVIDER_UNAVAILABLE');
   return {id,status:'VERIFIED',claims:[{id:'r:0',quote:id==='c'?'The project opened yesterday.':passage,claim:passage}]};
 }});
 await run();await run();
 assert.deepEqual(events,['a','b','invite','c']);
 assert.equal(value.editorial_review.a.status,'HOLD');
 assert.equal(value.editorial_review.c.status,'HOLD');
 assert.equal(value.editorial_review.b.status,'READY');
 assert.deepEqual(value.decisions,{d:{decision:'REJECT'}});
 assert.equal(workspace.readyEmailBatch(value).items.length,1);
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

test('X image review requires attributable evidence for every displayed card',async()=>{
 const {Workspace,fingerprint}=await import('../vendor/emradar-v3-authoritative/clean/workspace.js');
 const records=['mortlake','kazakhstan'].map(id=>({id,evidence:[{url:'https://example.org/'+id,claim:'Source passage supporting '+id+' finance stage.'}]}));
 const asset={kind:'X',destination_id:'x',body:'Two reported projects.',formation_ids:records.map(r=>r.id),
   visual_brief:{date:'2026-12-17',cards:records.map(r=>({id:r.id,headline:'Financing report for '+r.id,location:r.id,status:'FORMING',actors:[]}))},
   visual_base64:'test-png',evidence_ids:records.map(r=>r.id+':0')};
 let value={id:'x-card-test',phase:'PUBLICATION_REVIEW',scan:{snapshot_date:'2026-12-17'},
   assets:{x:{asset,fingerprint:fingerprint(asset)}},decisions:{},deliveries:{},
   preparation_input:{document:{records}}};
 const workspace=new Workspace({adapter:{read:async()=>({value}),compareAndSwap:async(k,v,s)=>{value=s;return true;}},
   checkRecipient(){},checkGraphic(){}});
 await reviewProposals({state:value,workspace,correspondence:async()=>[],invite:async()=>{},
   ask:async()=>({id:'x',status:'VERIFIED',claims:[{id:'mortlake:0',quote:'Source passage supporting mortlake',claim:'Mortlake finance is supported.'}]})});
 assert.equal(value.editorial_review.x.status,'HOLD');
 assert.equal(Object.keys(value.decisions).length,0);
});
