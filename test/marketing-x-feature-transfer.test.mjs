import test from 'node:test';
import assert from 'node:assert/strict';
import {fingerprint} from '../vendor/emradar-v3-authoritative/clean/workspace.js';
import {MarketingWorkspace,criteria} from '../src/marketing/x-criteria.mjs';
import {transferXFeature} from '../src/marketing/x-feature-transfer.mjs';
import x from '../src/emradar-v3-x.cjs';
import {createHash} from 'node:crypto';
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
function setup(){
 const id='v3-'+'a'.repeat(32),source='https://example.org/source',recordId='example';
 const asset={kind:'X',destination_id:'x',body:'prior',visual_brief:{cards:[{id:recordId},{id:'other'}]},formation_ids:[recordId,'other']};
 const expected=fingerprint(asset),email={fingerprint:'unchanged'};
 let state={id,phase:'PUBLICATION_REVIEW',scan:{snapshot_date:'2026-12-31'},assets:{x:{asset,fingerprint:expected},email},preparation_input:{document:{records:[{id:recordId,evidence:[{url:source}]},{id:'other'}]}}};
 const adapter={read:async k=>({version:1,value:k===id?state:{chunk:png}}),compareAndSwap:async(k,v,next)=>{state=next;return true;}};
 const workspace=new MarketingWorkspace({adapter,checkGraphic:x.graphic});
 const fields={recordId,title:'Story',source,body:'Story\n'+source,sha256:createHash('sha256').update(Buffer.from(png,'base64')).digest('hex')};
 const feature={...fields,parts:1,expected,reason:'Checked',criteria:Object.fromEntries(criteria.map(k=>[k,{status:'PASS',reason:'verified'}])),assessment:fingerprint(fields)};
 return {feature,state:()=>state,run:()=>transferXFeature(workspace,{campaignId:id,batchId:'x-feature-'+'1'.repeat(32),feature})};
}
test('one X revision keeps email, scan, history and owner authority',async()=>{
 const {run,state}=setup(),before=structuredClone(state());await run();await run();
 assert.deepEqual(state().assets.email,before.assets.email);assert.deepEqual(state().preparation_input,before.preparation_input);
 assert.deepEqual(state().editorial_versions.x,[before.assets.x]);assert.deepEqual(state().assets.x.asset.formation_ids,['example']);
 assert.equal(state().decisions?.x,undefined);assert.equal(state().editorial_review.x.after,state().assets.x.fingerprint);
});
test('no overwrite after decision, delivery, stale version or unmatched assessment',async()=>{
 for(const field of ['decisions','deliveries','expected','assessment','criteria']){
 const {run,state,feature}=setup();if(['decisions','deliveries'].includes(field))state()[field]={x:{}};else feature[field]='mismatch';
 await assert.rejects(run);assert.equal(state().assets.x.asset.body,'prior');
 }
});
