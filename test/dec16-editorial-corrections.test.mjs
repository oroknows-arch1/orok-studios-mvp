import test from 'node:test';
import assert from 'node:assert/strict';
import {applyDec16Corrections,campaignId,commercialIntelligence,intelligenceFor} from '../src/marketing/dec16-editorial-corrections.mjs';
import {Workspace,fingerprint} from '../vendor/emradar-v3-authoritative/clean/workspace.js';

test('recovers retained commercial intelligence across renamed discoveries',()=>{
 assert.equal(intelligenceFor({id:'malawi-kangankunde-first-concentrate-2026'})[0].facts.some(f=>f.includes('Iluka')),true);
 assert.equal(intelligenceFor({id:'usip-uzbekistan-investment-platform-2026'})[0].facts.some(f=>f.includes('40%')),true);
 assert.equal(commercialIntelligence.length,8);
});

test('revises the existing 22 proposals once and leaves approval and delivery empty',async()=>{
 const ids=['web-08579c3e3202b85c1aef','web-380fbc5d433d8ef28b21','web-44e52dbcfd6199a273fd','web-54df0e52a72da747b02b','web-ca756f841c4c84a65b46','web-184190d46ed4e6d65c9b','web-19c635c1ed2fd6f26b07','web-1f569097750a34c5d968','web-1b78d40b9e4c4d277398','web-9e6153b2afcf96fd0f01','web-cf349007c38b029eabf1','web-31f43874a4a910559ffd','web-34517b6897d0567d1c65','web-c294820f9b7ff30e27f7','web-3a9e9cc6615da5f6d7c3','web-46065bdaa1c8014592fa','web-678ac37567d5b50cd3ae','web-4b2a2c7a6262a3487b40','web-64536de3c45d05cdfaf2','web-c3e67ef07dddb55e56fa','web-2fc695ed6d33b1a19394','web-f3de0a205085ed8b6bb0'];
 const assets=Object.fromEntries(ids.map(id=>{const asset={kind:'EMAIL',destination_id:id,to:id+'@example.com',subject:'old',body:'old',review_status:'READY'};return [id,{asset,fingerprint:fingerprint(asset)}];}));
 let value={id:campaignId,phase:'PUBLICATION_REVIEW',assets,destinations:ids.map(id=>({id,destination_class:'EDITORIAL_PUBLICATION',publication_verified:true,contact_verified:true,contact:{email:id+'@example.com'}})),decisions:{},deliveries:{},editorial_review:{},events:[]},version=1;
 const adapter={read:async()=>({value,version}),compareAndSwap:async(_id,expected,next)=>{if(expected!==version)return false;value=next;version++;return true;}};
 const workspace=new Workspace({adapter,formatEmail:a=>a,checkRecipient:()=>{},checkGraphic:()=>{}});
 const result=await applyDec16Corrections({adapter,workspace});
 assert.deepEqual({status:result.status,count:result.count,ready:result.ready},{status:'APPLIED',count:22,ready:22});
 assert.deepEqual(value.decisions,{});assert.deepEqual(value.deliveries,{});
 assert.match(value.assets['web-54df0e52a72da747b02b'].asset.body,/not be described as working capital/i);
 assert.match(value.assets['web-184190d46ed4e6d65c9b'].asset.body,/Iluka/);
 assert.equal((await applyDec16Corrections({adapter,workspace})).status,'ALREADY_APPLIED');
});
