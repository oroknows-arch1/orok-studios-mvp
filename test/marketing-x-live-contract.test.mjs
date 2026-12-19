import test from 'node:test';
import assert from 'node:assert/strict';
import {verificationFormat} from '../src/marketing/provider.mjs';
import {verifyXHeadlineChecks} from '../src/marketing/proposal-review.mjs';
import {liveXProofId,proofReport} from '../src/marketing/live-x-proof.mjs';

const evidence=[{id:'ecuador:0',passages:['AIIB approved US$100 million for energy and resilience reform.']}];
const card={id:'ecuador',headline:'AIIB approves US$100 million reform loan'};
const base={id:'x',kind:'X',evidence,visual:{cards:[card]}};
test('live provider strict format must include headline checks for X and not EMAIL',()=>{
 const x=verificationFormat(base);
 assert.deepEqual(x.schema.required.sort(),['id','status','reason','claims','headline_checks','criteria'].sort());
 assert.equal(x.schema.properties.headline_checks.items.properties.id.enum[0],card.id);
 assert.equal(x.schema.properties.headline_checks.items.properties.headline.enum[0],card.headline);
 assert.equal(x.schema.properties.headline_checks.items.properties.evidence_id.enum[0],'ecuador:0');
 assert.equal(x.schema.additionalProperties,false);
 const email=verificationFormat({...base,kind:'EMAIL'});
 assert.ok(!('headline_checks' in email.schema.properties));
});
test('new provider response can pass exact-card gate, unsupported commitment cannot',()=>{
 const check={id:card.id,headline:card.headline,status:'VERIFIED',
 evidence_id:'ecuador:0',quote:'AIIB approved US$100 million for energy',reason:'Approved, not committed.'};
 assert.equal(verifyXHeadlineChecks({headline_checks:[check]},evidence,{kind:'X',visual_brief:{cards:[card]}}),true);
 assert.equal(verifyXHeadlineChecks({headline_checks:[{...check,headline:'AIIB commits US$100 million'}]},evidence,{kind:'X',visual_brief:{cards:[card]}}),false);
});
test('live test remains isolated, reports no approval or distribution',()=>{
 assert.match(liveXProofId,/^testing-room:/);
 const state={phase:'PUBLICATION_REVIEW',assets:{x:{asset:{visual_sha256:'sha',visual_brief:{cards:[card]}}}},
  editorial_review:{x:{status:'READY',reason:'Verified.'}},research_calls:{a:{kind:'x-editorial'},b:{kind:'proposal-verification'}},
  decisions:{},deliveries:{}};
 const r=proofReport(state);
 assert.equal(r.status,'READY');
 assert.equal(r.generations,1);
 assert.equal(r.verifications,1);
 assert.equal(r.owner_decisions,0);
 assert.equal(r.deliveries,0);
});
