import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the privacy notice names the gym as controller and NoSweat as processor', () => {
  const page = readFileSync(new URL('../../src/pages/platform/PrivacyNotice.tsx', import.meta.url), 'utf8');
  assert.equal(page.includes('the gym is the controller and NoSweat is the processor'), true);
  assert.equal(page.includes("NoSweat is the controller only for a gym owner's own account data"), true);
  assert.equal(page.includes('has not been confirmed'), false);
  assert.equal(page.includes('emergency contact'), true);
  assert.equal(page.includes('Supabase'), true);
  assert.equal(page.includes('Stripe'), true);
  assert.equal(page.includes('Resend'), true);
  assert.equal(page.includes('Vercel'), true);
  assert.equal(page.includes('deleted'), true);
});
