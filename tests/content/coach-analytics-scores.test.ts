import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('coach analytics does not show hard-coded 78% or 65% scores', () => {
  const analytics = readFileSync(
    new URL('../../src/components/CoachAnalytics/CoachAnalytics.tsx', import.meta.url),
    'utf8',
  );

  assert.equal(analytics.includes('78%'), false);
  assert.equal(analytics.includes('65%'), false);
  assert.equal(analytics.includes('programmingHealth.balanceScore'), true);
  assert.equal(analytics.includes('programmingHealth.varietyScore'), true);
});
