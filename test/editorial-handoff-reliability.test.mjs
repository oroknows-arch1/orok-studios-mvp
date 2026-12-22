import test from 'node:test';
import assert from 'node:assert/strict';
import {enrichEditorialInput,emailDoctrine,lessonContext} from '../src/marketing/editorial-learning.mjs';
test('writing receives original evidence and analytical leads separately; review cannot see writer rationale',()=>{
 const data={record:{id:'rice',theme:'first harvest',evidence:[{fact:'summary'}],causal_chain:{pressure:'Import dependence',bottleneck_or_scarcity:'Repeatable yields, milling and farm economics.',formation:'Pilot may scale'}},source_evidence:[{id:'rice:0',passages:['First harvest occurred 13 December.']}],outlet:{name:'Trade Journal',language:'English',fit:'Do not reuse this as evidence'}};
 const result=enrichEditorialInput('pitch','old',data,[]);
 assert.equal(result.data.investigative_context.bottleneck_or_scarcity,'Repeatable yields, milling and farm economics.');
 assert.deepEqual(result.data.record.evidence,['First harvest occurred 13 December.']);
 assert.equal(result.data.outlet.fit,undefined);
 assert.match(result.instructions,/not the article itself/);
 const review=enrichEditorialInput('proposal-verification','old',{kind:'EMAIL',investigative_context:result.data.investigative_context,publisher_profile:{name:'Trade Journal',proposed_angle:'writer rationale'},angle:'writer rationale'},[]);
 assert.equal(review.data.investigative_context,undefined);
 assert.doesNotMatch(JSON.stringify(review.data),/writer rationale/);
 assert.match(emailDoctrine,/A source summary or generic promise to explore the announcement is not an original proposal/);
});
test('X remains isolated',()=>{const data={kind:'X',body:'brief factual update'};assert.deepEqual(enrichEditorialInput('proposal-verification','X',data,[]),{instructions:'X',data});});

test('unverified recurrence counts and examples are not presented as evidence to the writer',()=>{
 const input=[{id:'learn-causal-originality',occurrences:99,verified_example:{reason:'unverified writer feedback'}}];
 const rule=lessonContext(input,{},'Trade Journal','writing').required_editorial_rules.find(r=>r.id==='learn-causal-originality');
 assert.equal(rule.observed_recurrences,undefined);
 assert.equal(rule.verified_example,undefined);
 assert.match(rule.guidance,/not originality/);
});
