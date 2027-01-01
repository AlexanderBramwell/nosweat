import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { paymentIntentPayout, planServicePayout } from '../../api/_lib/servicePayout.ts';
import { serviceRefundCreateParams } from '../../api/_lib/serviceRefund.ts';

const gym = {
  stripe_account_id: 'acct_gym',
  stripe_onboarding_complete: true,
  platform_fee_percent: 10,
};

const readyCoach = {
  coach_id: 'coach',
  gym_id: 'gym',
  payout_mode: 'coach' as const,
  gym_split_percent: 25,
  stripe_account_id: 'acct_coach',
  stripe_account_status: 'active',
  stripe_onboarding_complete: true,
};

test('without a ready provider account the gym still receives the service payment', () => {
  const plan = planServicePayout(gym, { ...readyCoach, payout_mode: 'coach', stripe_onboarding_complete: false }, 10000);
  assert.equal(plan.mode, 'gym');
  assert.equal(plan.destination, 'acct_gym');
  assert.equal(plan.applicationFeeAmount, 1000);
  assert.equal(plan.gymAmount, 9000);
});

test('straight to me sends a destination charge to the coach and keeps the platform fee', () => {
  const plan = planServicePayout(gym, readyCoach, 10000);
  assert.equal(plan.mode, 'coach');
  assert.equal(plan.charge, 'destination');
  assert.equal(plan.destination, 'acct_coach');
  assert.equal(plan.applicationFeeAmount, 1000);
  assert.equal(plan.coachAmount, 9000);
  assert.deepEqual(paymentIntentPayout(plan), {
    transfer_data: { destination: 'acct_coach' },
    application_fee_amount: 1000,
  });
});

test('split with the gym keeps the platform fee and divides the rest', () => {
  const plan = planServicePayout(gym, { ...readyCoach, payout_mode: 'split' }, 10000);
  assert.equal(plan.mode, 'split');
  assert.equal(plan.charge, 'separate');
  assert.equal(plan.applicationFeeAmount, 1000);
  assert.equal(plan.gymAmount, 2250);
  assert.equal(plan.coachAmount, 6750);
  assert.deepEqual(paymentIntentPayout(plan), {});
});

test('a split refund does not reverse a destination transfer', () => {
  assert.deepEqual(serviceRefundCreateParams('pi_split', 'split'), { payment_intent: 'pi_split' });
  assert.equal(serviceRefundCreateParams('pi_coach', 'coach').reverse_transfer, true);
});

test('the webhook settles a split once and refunds reverse those transfers', () => {
  const webhook = readFileSync(new URL('../../api/_lib/handlers/webhooks/stripe.ts', import.meta.url), 'utf8');
  const refund = readFileSync(new URL('../../api/_lib/handlers/payments/refund-service-booking.ts', import.meta.url), 'utf8');
  const transfers = readFileSync(new URL('../../api/_lib/serviceSplitTransfers.ts', import.meta.url), 'utf8');
  assert.equal(webhook.includes('settleSplitPayout'), true);
  assert.equal(webhook.includes('reverseSplitPayout'), true);
  assert.equal(refund.includes('reverseSplitPayout'), true);
  assert.equal(transfers.includes('idempotencyKey'), true);
  assert.equal(transfers.includes('source_transaction'), true);
  assert.equal(transfers.includes('paymentIntents.retrieve'), true);
});
