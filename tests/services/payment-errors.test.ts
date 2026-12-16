import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { friendlyPaymentError } from '../../src/utils/payment.ts';

test('join, connect and day pass replace an internal error with a next step', () => {
  assert.equal(
    friendlyPaymentError(new Error('Internal server error'), 'join'),
    'We could not start checkout. Ask the gym to connect Stripe, then try Join again.',
  );
  assert.equal(
    friendlyPaymentError(new Error('Internal server error'), 'connect'),
    'We could not connect Stripe. Try Connect Stripe again in a moment.',
  );
  assert.equal(
    friendlyPaymentError('Internal server error', 'day-pass'),
    'We could not take payment for this day pass. Go back, choose the class again, and try once more.',
  );
  assert.equal(
    friendlyPaymentError(new Error('Gym has not completed payment setup'), 'join'),
    'This gym has not finished payment setup. Ask the gym to connect Stripe, then try again.',
  );
  assert.equal(
    friendlyPaymentError(new Error('That promo code is not valid for this gym.'), 'join'),
    'That promo code is not valid for this gym.',
  );
  assert.equal(friendlyPaymentError(new Error('Internal server error'), 'join').includes('Internal server error'), false);
});

test('join, connect stripe and the day pass show that message inline', () => {
  const dashboard = readFileSync(new URL('../../src/pages/Dashboard.tsx', import.meta.url), 'utf8');
  const payments = readFileSync(new URL('../../src/components/GymAdmin/StripeConnectPanel.tsx', import.meta.url), 'utf8');
  const dayPass = readFileSync(new URL('../../src/components/DayPassModal/DayPassModal.tsx', import.meta.url), 'utf8');

  assert.equal(dashboard.includes("friendlyPaymentError(error, 'join')"), true);
  assert.equal(dashboard.includes('role="alert"'), true);
  assert.equal(payments.includes("friendlyPaymentError(err, 'connect')"), true);
  assert.equal(payments.includes('Silently fail'), false);
  assert.equal(dayPass.includes("friendlyPaymentError(err, 'day-pass')"), true);
});
