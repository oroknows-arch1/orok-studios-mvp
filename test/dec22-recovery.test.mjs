import test from 'node:test';
import assert from 'node:assert/strict';
import plan from '../src/marketing/dec22-review.json' with {type:'json'};
import {applyReview,correctedX,recover22} from '../src/marketing/dec22-recovery.mjs';
test('recovery is restricted to exact original campaign and version and cannot issue on mismatch',async()=>{
 const stale={id:plan.campaign_id,phase:'PUBLICATION_REVIEW',assets:Object.fromEntries([...plan.items,plan.x].map(i=>[i.id,{fingerprint:'stale',asset:{}}])),preparation_input:{document:{records:[]}}};
 assert.throws(()=>applyReview(stale,{},{}),/STALE_ASSET_REVISION/);
 let calls=0;
 await assert.rejects(recover22({workspace:{adapter:{read:async()=>({value:stale})},mutate:()=>{calls++}},access:{issue:()=>{calls++}}}),/STALE_ASSET_REVISION/);
 assert.equal(calls,0);
});
test('corrected digest uses existing renderer and exact eight source-linked headlines',async()=>{
 const x=await correctedX({kind:'X',review_status:'NEEDS_REVISION'});
 assert.equal(x.review_status,'READY');
 assert.equal(x.visual_brief.cards.length,8);
 assert.equal(x.evidence_ids.length,8);
 assert.equal(x.visual_mime,'image/png');
 assert.equal(Buffer.from(x.visual_base64,'base64').subarray(1,4).toString(),'PNG');
 assert.equal(plan.items.filter(i=>i.action==='REVISE').length,12);
 assert.equal(plan.items.filter(i=>i.action==='EXCLUDE').length,2);
});
