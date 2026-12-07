import test from 'node:test';
import assert from 'node:assert/strict';
import {learningSources, reconcileLearningEvidence} from '../src/marketing/learning-reconciliation.mjs';

test('reconciliation writes versioned evidence receipts under the shared learning prefix', async () => {
  const rows = [{kind:'publisher_reply',changed:1}];
  const pool = {async query(sql) {
    assert.ok(sql.includes(learningSources));
    assert.match(sql, /testing-room:learning:production:/);
    assert.match(sql, /WHERE v3_campaign_state.payload IS DISTINCT FROM excluded.payload/);
    assert.doesNotMatch(sql, /INSERT INTO .*editorial_mail/);
    return {rows};
  }};
  assert.deepEqual(await reconcileLearningEvidence(pool),rows);
});
