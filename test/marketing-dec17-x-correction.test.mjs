import test from 'node:test';
import assert from 'node:assert/strict';
import {updatedBody,updatedCards,correctDec17X} from '../src/marketing/dec17-x-correction.mjs';

test('the three financing headlines change, while unrelated cards remain identical',()=>{
  const original=[
    {id:'australia-mortlake-energy-hub-financial-close-2026',headline:'Commences Construction',status:'CONFIRMED'},
    {id:'kazakhstan-kfp-bayan-sulu-expansion-2026',headline:'IFC Commits $75m',status:'FORMING'},
    {id:'uzbekistan-artemisya-bess-vat-bridge-2026',headline:'EBRD Provides',status:'INVESTIGATE'},
    {id:'nigeria-desert-to-power-2026',headline:'AfDB approves US$400m',status:'FORMING'}
  ];
  const next=updatedCards(original);
  assert.match(next[0].headline,/A\$729 million debt financing/);
  assert.match(next[1].headline,/first US\$40 million.*up to US\$75 million/);
  assert.match(next[2].headline,/Proposed €8\.2 million.*final review/);
  assert.deepEqual(next[3],original[3]);
  assert.deepEqual(original[0].headline,'Commences Construction');
});
test('editorial copy corrects transaction stages and rejects unknown text versions',()=>{
  const original=[
    'critical details such as full tariff schedules, rules of origin, and ratification timelines remain undisclosed.',
    'formal commencement notices, marking a milestone in state-scale hybrid renewables integration.',
    'financing approval totaling $75 million with an initial $40 million tranche in tenge',
    'Confirmed financing supports industrial modernization, yet disbursement timing,',
    'The EBRD approved a guarantee facility up to €8.2 million to bridge VAT payment obligations'
  ].join(' ');
  const next=updatedBody(original);
  assert.match(next,/published agreement text/);
  assert.match(next,/January 2027/);
  assert.match(next,/first US\$40 million-equivalent tranche committed/);
  assert.match(next,/Passed Final Review/);
  assert.doesNotMatch(next,/formal commencement notices|EBRD approved a guarantee facility/);
  assert.throws(()=>updatedBody('Different draft'),/DEC17_X_BODY_CHANGED/);
});
test('saved revision cannot run without its exact fingerprint and original hold',async()=>{
  let mutations=0;
  const ws={adapter:{read:async()=>({value:{phase:'PUBLICATION_REVIEW',
    scan:{snapshot_date:'2026-12-17'},assets:{x:{fingerprint:'changed',asset:{body:'changed'}}},
    editorial_review:{x:{status:'HOLD'}},decisions:{},deliveries:{}}})},
    mutate:async()=>{mutations++}};
  assert.equal(await correctDec17X(ws),'NOT_ELIGIBLE');
  assert.equal(mutations,0);
});
