import test from 'node:test';
import assert from 'node:assert/strict';
import brand from '../src/email-brand.cjs';
import {verifyRevisionLearning} from '../src/marketing/revision-learning-proof.mjs';
import {Workspace} from '../vendor/emradar-v3-authoritative/clean/workspace.js';

test('revision proof checks the saved version, filters unrelated guidance and resumes idempotently', async () => {
  const rows = new Map();
  const adapter = {
    read:async key=>rows.get(key),
    compareAndSwap:async (key,version,value)=>{
      if ((rows.get(key)?.version??null)!==version) return false;
      rows.set(key,{version:(version??0)+1,value});
      return true;
    }
  };
  const workspace = new Workspace({adapter,formatEmail:asset=>({...asset,body:brand.reviewBody(asset.body)})});
  const lessonOptions = {catalog:[{id:'benpro-financing-scope',observed_at:'2026-12-07',
    stages:['writing'],subjects:['benpro'],guidance:'Separate package and programme.'}]};
  await verifyRevisionLearning({workspace,lessonOptions});
  await verifyRevisionLearning({workspace,lessonOptions});
  assert.equal(rows.size,2);
  for (const row of rows.values()) {
    assert.equal(row.version,2);
    assert.equal(row.value.owner_revisions.fixture.length,1);
    assert.deepEqual(row.value.deliveries,{});
  }
});
