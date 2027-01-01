import assert from 'node:assert/strict';
import { test } from 'node:test';
import { serviceRefundCreateParams, serviceRefundParams } from '../../api/_lib/serviceRefund.ts';

test('a service refund reverses the transfer to the gym', () => {
  const params = serviceRefundCreateParams('pi_service');
  assert.equal(params.payment_intent, 'pi_service');
  assert.equal(params.reverse_transfer, true);
});

test('the application fee is an explicit refund choice', () => {
  assert.equal(serviceRefundParams.refund_application_fee, true);
  assert.equal(serviceRefundCreateParams('pi_service').refund_application_fee, true);
  assert.equal(serviceRefundCreateParams('pi_split', 'split').refund_application_fee, undefined);
});
