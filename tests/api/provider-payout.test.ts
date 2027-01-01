import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  connectAccountStatus,
  gymSplitPercent,
  isPayoutMode,
  providerAccountReady,
} from '../../api/_lib/providerPayout.ts';

test('a provider without a finished Stripe account is not ready', () => {
  assert.equal(providerAccountReady(null), false);
  assert.equal(providerAccountReady({
    coach_id: 'coach',
    gym_id: 'gym',
    payout_mode: 'coach',
    gym_split_percent: 20,
    stripe_account_id: 'acct_coach',
    stripe_account_status: 'onboarding',
    stripe_onboarding_complete: false,
  }), false);
  assert.equal(providerAccountReady({
    coach_id: 'coach',
    gym_id: 'gym',
    payout_mode: 'coach',
    gym_split_percent: 20,
    stripe_account_id: 'acct_coach',
    stripe_account_status: 'active',
    stripe_onboarding_complete: true,
  }), true);
});

test('payout modes and the gym split stay within range', () => {
  assert.equal(isPayoutMode('coach'), true);
  assert.equal(isPayoutMode('split'), true);
  assert.equal(isPayoutMode('gym'), true);
  assert.equal(isPayoutMode('platform'), false);
  assert.equal(gymSplitPercent(25), 25);
  assert.equal(gymSplitPercent('12.5'), 12.5);
  assert.equal(gymSplitPercent(-1), null);
  assert.equal(gymSplitPercent(101), null);
});

test('Connect status follows the same checks as the gym account', () => {
  assert.equal(connectAccountStatus({ charges_enabled: true, payouts_enabled: true }), 'active');
  assert.equal(connectAccountStatus({ details_submitted: true }), 'restricted');
  assert.equal(connectAccountStatus({}), 'onboarding');
});

test('coaches connect Stripe from My Services and the owner sets the split', () => {
  const coach = readFileSync(new URL('../../src/pages/CoachView.tsx', import.meta.url), 'utf8');
  const admin = readFileSync(new URL('../../src/components/UserManagement/UserManagement.tsx', import.meta.url), 'utf8');
  const panel = readFileSync(new URL('../../src/components/ProviderPayoutPanel/ProviderPayoutPanel.tsx', import.meta.url), 'utf8');
  const account = readFileSync(new URL('../../api/_lib/handlers/connect/provider-account.ts', import.meta.url), 'utf8');
  assert.equal(coach.includes('ProviderPayoutPanel'), true);
  assert.equal(panel.includes('Straight to me'), true);
  assert.equal(panel.includes('Split with the gym'), true);
  assert.equal(panel.includes('personal email'), true);
  assert.equal(admin.includes('Save gym split'), true);
  assert.equal(account.includes("type: 'express'"), true);
  assert.equal(account.includes('profile.email'), true);
  assert.equal(account.includes('stripe.v2'), false);
});
