import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the privacy notice lists the data, the processors, and that the controller is not confirmed', () => {
  const page = readFileSync(new URL('../../src/pages/platform/PrivacyNotice.tsx', import.meta.url), 'utf8');
  assert.equal(page.includes('has not been confirmed'), true);
  assert.equal(page.includes('emergency contact'), true);
  assert.equal(page.includes('Supabase'), true);
  assert.equal(page.includes('Stripe'), true);
  assert.equal(page.includes('Resend'), true);
  assert.equal(page.includes('Vercel'), true);
  assert.equal(page.includes('deleted'), true);
});
