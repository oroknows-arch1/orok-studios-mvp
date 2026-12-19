import test from 'node:test';
import assert from 'node:assert/strict';
import {auditedStories,reassessDec17To19X} from '../src/marketing/dec17-19-x-reassessment.mjs';

test('each 18 and 19 December discovery has one individual corrected headline and evidence URL',()=>{
 for(const day of ['2026-12-18','2026-12-19']){
  const stories=auditedStories(day);
  assert.equal(stories.length,8);
  assert.equal(new Set(stories.map(s=>s.id)).size,8);
  for(const s of stories){
   assert.ok(s.headline.length>18 && s.fact.length>45 && s.next.length>25);
   assert.match(s.source,/^https:\/\//);
   assert.doesNotMatch(s.headline,/\b(?:commences construction|injects|secures €6\.25m|commits US\$100m|first commercial flight under new concession)\b/i);
  }
 }
 assert.match(auditedStories('2026-12-18').find(s=>s.id.startsWith('etex-')).fact,/€700 million/);
 assert.match(auditedStories('2026-12-18').find(s=>s.id.startsWith('ukraine-agro')).fact,/unfunded risk-sharing/);
 assert.match(auditedStories('2026-12-19').find(s=>s.id.startsWith('ecuador-')).headline,/approves/);
 assert.match(auditedStories('2026-12-19').find(s=>s.id.startsWith('uzbekistan-')).source,/\/57371\.html$/);
});
test('no mutation for changed, absent or previously approved campaigns',async()=>{
 let mutations=0;
 const ws={adapter:{read:async()=>({value:{phase:'PUBLICATION_REVIEW',scan:{snapshot_date:'2026-12-18'},
    assets:{x:{fingerprint:'changed',asset:{}}},decisions:{x:{decision:'APPROVE'}},deliveries:{}}})},
  mutate:async()=>{mutations++}};
 const r=await reassessDec17To19X(ws);
 assert.equal(r['2026-12-18'],'NOT_ELIGIBLE');
 assert.equal(r['2026-12-19'],'NOT_ELIGIBLE');
 assert.equal(r['2026-12-17'],'NOT_ELIGIBLE');
 assert.equal(mutations,0);
});
