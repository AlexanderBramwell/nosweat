import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('profile settings do not show dead membership actions or a duplicate overview', () => {
  const page = readFileSync(new URL('../../src/components/ProfileSettings/ProfileSettings.tsx', import.meta.url), 'utf8');
  assert.equal(page.includes('Upgrade Membership'), false);
  assert.equal(page.includes('Update Payment Method'), false);
  assert.equal(page.includes('Freeze Membership'), false);
  assert.equal(page.includes('Membership Overview'), false);
  assert.equal(page.includes('Unknown'), false);
  assert.equal(page.includes('Invalid Date'), false);
  assert.equal(page.includes('No membership yet'), true);
});
