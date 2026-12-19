import test from 'node:test';
import assert from 'node:assert/strict';
import {verifyXHeadlineChecks} from '../src/marketing/proposal-review.mjs';

const headline='IFC commits first US$40m under an approved US$75m package';
const evidence=[{id:'kazakhstan:0',passages:['IFC approved up to US$75m, with a first US$40m tranche committed.']}];
const asset={kind:'X',visual_brief:{cards:[{id:'kazakhstan',headline}]}};
const check={id:'kazakhstan',headline,status:'VERIFIED',evidence_id:'kazakhstan:0',
 quote:'first US$40m tranche committed',reason:'First committed tranche is distinguished from package ceiling.'};
test('no X graphic is ready without individual exact-card evidence checks',()=>{
 assert.equal(verifyXHeadlineChecks({headline_checks:[check]},evidence,asset),true);
 assert.equal(verifyXHeadlineChecks({headline_checks:[]},evidence,asset),false);
 assert.equal(verifyXHeadlineChecks({headline_checks:[{...check,headline:'IFC commits US$75m'}]},evidence,asset),false);
 assert.equal(verifyXHeadlineChecks({headline_checks:[{...check,status:'HOLD'}]},evidence,asset),false);
 assert.equal(verifyXHeadlineChecks({headline_checks:[{...check,quote:'Unsupported source text exceeds 12 chars'}]},evidence,asset),false);
 assert.equal(verifyXHeadlineChecks({headline_checks:[{...check,evidence_id:'different:0'}]},evidence,asset),false);
 assert.equal(verifyXHeadlineChecks({headline_checks:[check,check]},evidence,asset),false);
});
test('every card must be reviewed; unrelated email approvals remain unchanged',()=>{
 const extra={id:'uzbekistan',headline:'EBRD facility passes final review'};
 const extraEvidence={id:'uzbekistan:0',passages:['The proposed facility passed final review on Friday.']};
 const extraCheck={id:extra.id,headline:extra.headline,status:'VERIFIED',evidence_id:'uzbekistan:0',quote:'proposed facility passed final review',reason:'Facility is proposed.'};
 assert.equal(verifyXHeadlineChecks({headline_checks:[check]},[...evidence,extraEvidence],{...asset,visual_brief:{cards:[asset.visual_brief.cards[0],extra]}}),false);
 assert.equal(verifyXHeadlineChecks({headline_checks:[check,extraCheck]},[...evidence,extraEvidence],{...asset,visual_brief:{cards:[asset.visual_brief.cards[0],extra]}}),true);
 assert.equal(verifyXHeadlineChecks({},[],{kind:'EMAIL'}),true);
});

test('verifier rejects a removed upper-bound qualifier even if model marks it VERIFIED',()=>{
 const e=[{id:'singapore:0',passages:['Sembcorp announced board approval and a Micron PPA of up to 700 MW from 2028.']}];
 const quote='Sembcorp announced board approval and a Micron PPA of up to 700 MW from 2028.';
 const c={id:'singapore',headline:'Micron has 700 MW power agreement'};
 const check={id:'singapore',headline:c.headline,status:'VERIFIED',evidence_id:'singapore:0',quote,reason:'Accurate'};
 assert.equal(verifyXHeadlineChecks({headline_checks:[check]},e,{kind:'X',visual_brief:{cards:[c]}}),false);
 const qualified={...c,headline:'Micron has agreement for up to 700 MW'};
 assert.equal(verifyXHeadlineChecks({headline_checks:[{...check,headline:qualified.headline}]},e,
 {kind:'X',visual_brief:{cards:[qualified]}}),true);
});
