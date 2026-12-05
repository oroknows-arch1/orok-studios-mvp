import test from 'node:test';
import assert from 'node:assert/strict';
import {correctCopy} from '../src/marketing/provider.mjs';

const state={
 assets:{draft:{asset:{kind:'EMAIL',subject:'Original',body:'Original body',to:'editor@example.org',formation_ids:[]},fingerprint:'original'}},
 destinations:[{id:'draft',readership:'Industry readers'}],research:{}
};
test('saved editorial correction without notes remains usable',async()=>{
 const result=await correctCopy(state,async()=>({corrections:[{id:'draft',subject:'Corrected',body:'Dear Editor, corrected sourced article offer.',reason:'Clarified premise'}]}),
  asset=>asset,async()=>{throw Error('unexpected graphic')});
 assert.equal(result.changes.length,1);
 assert.equal(result.changes[0].asset.subject,'Corrected');
 assert.deepEqual(result.warnings,[]);
});
test('malformed editorial response is still rejected',async()=>{
 await assert.rejects(()=>correctCopy(state,async()=>({corrections:[],notes:'not a list'}),
  asset=>asset,async()=>{}),/EDITORIAL_RESULT_UNREADABLE/);
});
