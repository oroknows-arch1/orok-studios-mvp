'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {tweetPayload}=require('../src/emradar-v3-x.cjs');
test('image-only asset omits long-form prose from X request without losing saved research',()=>{
 const asset={body:'Private long-form evidence and supporting source URLs',x_media_only:true};
 assert.deepEqual(tweetPayload(asset,'123'),{media:{media_ids:['123']}});
 assert.equal(asset.body,'Private long-form evidence and supporting source URLs');
});
test('other approved X campaigns keep existing text plus graphic',()=>{
 assert.deepEqual(tweetPayload({body:'Public text'},'456'),{text:'Public text',media:{media_ids:['456']}});
});
