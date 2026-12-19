import test from 'node:test';
import assert from 'node:assert/strict';
import {holdDec17X} from '../src/marketing/dec17-x-hold.mjs';

const id='v3-83a5ae525c64d164843bba7d5b4f736c';
const fp='dbfefaa90454f1a40c6f8ae583e7e9da5d46a88c60b7b6f9864071dc8b10308d';
const make=overrides=>{
  const state={phase:'PUBLICATION_REVIEW',assets:{x:{fingerprint:fp}},decisions:{},deliveries:{},...overrides};
  const changes=[];
  const workspace={adapter:{read:async key=>key===id?{value:state}:null},
    transferEditorial:async(key,batch)=>{changes.push({key,batch});state.editorial_batches={[batch.batchId]:{}};state.editorial_review={x:{status:'HOLD',after:fp}};}};
  return {state,changes,workspace};
};
test('Dec 17 X is held exactly once without a new approval or publishing',async()=>{
 const {workspace,changes,state}=make();
 assert.equal(await holdDec17X(workspace),'HELD');
 assert.equal(changes.length,1);
 assert.equal(changes[0].key,id);
 assert.deepEqual(changes[0].batch.items.map(x=>[x.id,x.action,x.fingerprint]),[['x','HOLD',fp]]);
 assert.equal(state.decisions.x,undefined);
 assert.equal(state.deliveries.x,undefined);
 assert.equal(await holdDec17X(workspace),'ALREADY_HELD');
 assert.equal(changes.length,1);
});
test('Never change changed assets, owner decisions or delivered X',async()=>{
 for(const changed of [{assets:{x:{fingerprint:'updated'}}},{decisions:{x:{decision:'APPROVE'}}},{deliveries:{x:{status:'ACCEPTED'}}},{phase:'CLOSED'}]){
  const {workspace,changes}=make(changed);
  assert.equal(await holdDec17X(workspace),'NOT_ELIGIBLE');
  assert.equal(changes.length,0);
 }
});
