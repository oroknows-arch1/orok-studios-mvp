import test from 'node:test';
import assert from 'node:assert/strict';
import {criteria,MarketingWorkspace} from '../src/marketing/x-criteria.mjs';
import {reviewProposals} from '../src/marketing/proposal-review.mjs';
import plans from '../src/marketing/dec17-19-x-assessments.json' with {type:'json'};
import {fingerprint} from '../vendor/emradar-v3-authoritative/clean/workspace.js';

function fixture(){
  const line='The bank approved financing for the factory.';
  const card={id:'factory',headline:line};
  const asset={kind:'X',body:line,formation_ids:['factory'],visual_brief:{cards:[card]}};
  const fp=fingerprint(asset);
  let value={id:'example',phase:'PUBLICATION_REVIEW',assets:{x:{asset,fingerprint:fp}},scan:{},preparation_input:{document:{
    records:[{id:'factory',evidence:[{url:'https://example.org/bank',fact:line}]}]}}};
  const workspace=new MarketingWorkspace({adapter:{read:async()=>({version:1,value}),compareAndSwap:async(_id,_v,next)=>{value=next;return true;}},checkGraphic:()=>{}});
  const answer={id:'x',status:'VERIFIED',reason:'Checked',claims:[{id:'factory:0',quote:line,claim:line}],
    headline_checks:[{...card,status:'VERIFIED',reason:'Exact statement',quote:line,evidence_id:'factory:0'}],
    criteria:structuredClone(plans[0].criteria)};
  return {workspace,answer,run:()=>reviewProposals({workspace,state:value,ask:async()=>answer,correspondence:async()=>[],invite:async()=>{}})};
}
test('X verification requires every finding and saves the exact approved-for-review version',async()=>{
  for(const name of criteria){
    const f=fixture();delete f.answer.criteria[name];
    assert.equal((await f.run()).editorial_review.x.status,'HOLD');
  }
  const f=fixture();f.answer.criteria.originality.status='HOLD';
  assert.equal((await f.run()).editorial_review.x.status,'HOLD');
  const state=await fixture().run();
  assert.equal(state.editorial_review.x.status,'READY');
  assert.equal(state.editorial_review.x.assessed_fingerprint,state.assets.x.fingerprint);
});
test('a direct script cannot write READY or reuse a review from another version',async()=>{
  const {workspace}=fixture();
  for(const criteria of [undefined,plans[0].criteria]){
    await assert.rejects(workspace.mutate('example',s=>{
      s.editorial_review={x:{status:'READY',criteria,after:s.assets.x.fingerprint,assessed_fingerprint:'old'}};
    }),/X_FOUR_CRITERIA_REQUIRED/);
  }
});
