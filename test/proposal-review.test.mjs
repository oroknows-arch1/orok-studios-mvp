import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewProposals,emailJudgementIssues} from '../src/marketing/proposal-review.mjs';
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
 const workspace=new Workspace({adapter:{read:async()=>({value}),compareAndSwap:async(k,v,s)=>{value=s;return true;}},formatEmail:asset=>asset,checkRecipient(){}});
 const events=[];
 const run=()=>reviewProposals({state:value,workspace,correspondence:async()=>[],invite:async()=>{
   assert.equal(value.editorial_review.c.status,'HOLD');events.push('invite');
 },ask:async(kind,_,{id})=>{
   assert.equal(kind,'proposal-verification');events.push(id);if(id==='a')throw Error('RESEARCH_PROVIDER_UNAVAILABLE');
   const criteria=Object.fromEntries(['accuracy','substantiation','originality','professional_publication_quality'].map(key=>[key,{status:'PASS',reason:'Fixture finding'}]));
   return {id,status:'VERIFIED',criteria,claims:[{id:'r:0',quote:id==='c'?'The project opened yesterday.':passage,claim:passage}]};
 }});
 await run();
 assert.deepEqual(events,['a','b','invite','c','c']); // One bounded correction attempt for the fabricated citation.
 await run();
 assert.deepEqual(events,['a','b','invite','c','c']);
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
 await ask('proposal-verification','check',{...data,correspondence:[{id:'a',body:'Updated editorial request'}]});
 assert.equal(requests.length,2);
 const format=requests[0].text.format;
 assert.equal(format.strict,true);
 assert.deepEqual(format.schema.properties.claims.items.properties.id.enum,['record:0']);
});


test('proposal numerical verification matches spelled-out units and preserves near and approximate limits',()=>{
 const claims=[{claim:'The line has expected transmission and renewable connection capacities.',quote:'The line would add 2,500 megawatts and enable nearly 2,000 megawatts.'},{claim:'The station would add approximately 1 GW.',quote:'The station would add approximately 1,000 megawatts.'}];
 assert.deepEqual(emailJudgementIssues({subject:'A planned 2,500-MW line',body:'The line would enable nearly 2,000 MW. The station would add approximately 1 GW.'},claims,'English'),[]);
 assert.ok(emailJudgementIssues({subject:'The line would enable 2,000 MW',body:'The station would add 1 GW.'},claims,'English').length>=2);
});


test('hyphenated ceiling is equivalent to its ordinary source wording',()=>{
 const claims=[{claim:'The power contract has a maximum supply commitment.',quote:'The contract would supply up to 700 MW.'}];
 assert.deepEqual(emailJudgementIssues({subject:'An up-to-700 MW contract',body:'The contract would supply up to 700 MW.'},claims,'English'),[]);
 assert.ok(emailJudgementIssues({subject:'A 700 MW contract',body:'The contract would supply up to 700 MW.'},claims,'English').length);
});
