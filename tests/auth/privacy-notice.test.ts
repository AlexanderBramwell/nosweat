import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const page = readFileSync(new URL('../../src/pages/platform/PrivacyNotice.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../../src/App.tsx', import.meta.url), 'utf8');
const map = readFileSync(new URL('../../docs/personal-data-map.md', import.meta.url), 'utf8');

test('the privacy notice names the gym as controller and NoSweat as processor', () => {
  assert.equal(page.includes('the gym is the controller and NoSweat is the processor'), true);
  assert.equal(page.includes("NoSweat is the controller only for a gym owner's own account data"), true);
  assert.equal(page.includes('has not been agreed'), false);
  assert.equal(page.includes('emergency contact'), true);
  assert.equal(page.includes('Supabase'), true);
  assert.equal(page.includes('Stripe'), true);
  assert.equal(page.includes('Resend'), true);
  assert.equal(page.includes('Vercel'), true);
});

test('the privacy notice lists what is kept, why, and the agreed retention periods', () => {
  assert.equal(page.includes('Account and login details'), true);
  assert.equal(page.includes('Gym membership'), true);
  assert.equal(page.includes('Class bookings'), true);
  assert.equal(page.includes('Stripe payments'), true);
  assert.equal(page.includes('Transactional emails via Resend'), true);
  assert.equal(page.includes('kept while the account is active, and deleted immediately on self-delete, owner delete, or gym delete'), true);
  assert.equal(page.includes('Inactive ex-member data: deleted after 12 months.'), true);
  assert.equal(page.includes('kept for 6 years for UK tax and accounting, then purged'), true);
  assert.equal(page.includes('Rate-limit logs: purged after 24 hours.'), true);
  assert.equal(page.includes('Stripe webhook event logs: purged after 90 days.'), true);
  assert.equal(page.includes('export their data and delete their account directly'), true);
  assert.equal(page.includes('Profile Settings'), true);
});

test('both privacy routes use the same notice, and the data map matches the periods', () => {
  assert.equal(app.includes('path="/privacy" element={<PrivacyNotice />}'), true);
  assert.equal((app.match(/path="\/privacy"/g) || []).length, 2);
  assert.equal(map.includes('Deleted after 12 months'), true);
  assert.equal(map.includes('6 years after the transaction date'), true);
  assert.equal(map.includes('Purged after 24 hours.'), true);
  assert.equal(map.includes('Purged after 90 days.'), true);
  assert.equal(map.includes('Deleted immediately on self-delete, owner delete, or gym delete'), true);
});
