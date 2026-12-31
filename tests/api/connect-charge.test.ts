import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ConnectNotReadyError, destinationCharge, paymentIntentShare } from '../../api/_lib/connectCharge.ts';

const ready = {
  stripe_account_id: 'acct_gym',
  stripe_onboarding_complete: true,
};

test('a stored 0% fee stays 0 and the gym still receives the transfer', () => {
  for (const stored of [0, '0', '0.00']) {
    const charge = destinationCharge({ ...ready, platform_fee_percent: stored }, 1000);
    const share = paymentIntentShare(charge);
    assert.equal(charge.applicationFeeAmount, 0);
    assert.equal(charge.applicationFeePercent, 0);
    assert.equal(share.transfer_data.destination, 'acct_gym');
    assert.equal(share.application_fee_amount, undefined);
  }
});

test('a missing fee stays at 10%', () => {
  const charge = destinationCharge({ ...ready, platform_fee_percent: null }, 1000);
  assert.equal(charge.applicationFeeAmount, 100);
  assert.equal(charge.applicationFeePercent, 10);
  assert.equal(charge.destination, 'acct_gym');
});

test('a gym without finished Connect cannot be charged', () => {
  const unfinished = [
    null,
    { stripe_account_id: null, stripe_onboarding_complete: false, platform_fee_percent: 0 },
    { stripe_account_id: 'acct_gym', stripe_onboarding_complete: false, platform_fee_percent: 0 },
    { stripe_account_id: null, stripe_onboarding_complete: true, platform_fee_percent: 0 },
  ];

  for (const gym of unfinished) {
    assert.throws(() => destinationCharge(gym, 1000), ConnectNotReadyError);
  }
});
