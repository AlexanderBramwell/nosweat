import { createHmac, timingSafeEqual } from 'node:crypto';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planStripeEvent, type StripeEventLike } from '../../api/_lib/stripeWebhookPlan.ts';

const secret = 'whsec_test_secret';

function sign(payload: string, timestamp = Math.floor(Date.now() / 1000)): string {
  const v1 = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');
  return `t=${timestamp},v1=${v1}`;
}

function verify(payload: string, header: string, nowMs = Date.now()): boolean {
  const timestamp = header.split(',').find((part) => part.startsWith('t='))?.slice(2);
  const signatures = header.split(',').filter((part) => part.startsWith('v1=')).map((part) => part.slice(3));
  if (!timestamp || signatures.length === 0) return false;
  const age = Math.abs(nowMs - Number(timestamp) * 1000);
  if (!Number.isFinite(age) || age > 5 * 60 * 1000) return false;
  const expected = createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');
  const expectedBuf = Buffer.from(expected);
  return signatures.some((value) => {
    const actual = Buffer.from(value);
    return actual.length === expectedBuf.length && timingSafeEqual(actual, expectedBuf);
  });
}

function signedEvent(event: StripeEventLike): StripeEventLike {
  const payload = JSON.stringify(event);
  const header = sign(payload);
  assert.equal(verify(payload, header), true);
  assert.equal(verify(payload, sign(payload, Math.floor(Date.now() / 1000) - 600)), false);
  assert.equal(verify(payload, header.replace(/v1=[a-f0-9]+/, 'v1=deadbeef')), false);
  return JSON.parse(payload) as StripeEventLike;
}

test('a signed service payment does not plan a day-pass booking', () => {
  const event = signedEvent({
    id: 'evt_service',
    type: 'payment_intent.succeeded',
    data: {
      object: {
        id: 'pi_service',
        amount: 4500,
        metadata: { payment_type: 'service-booking' },
      },
    },
  });

  const plan = planStripeEvent(event, new Set());
  assert.equal(plan.action, 'service-booking');
  if (plan.action === 'service-booking') {
    assert.equal(plan.paymentIntentId, 'pi_service');
    assert.equal(plan.amount, 4500);
  }
});

test('a replayed signed event does nothing', () => {
  const event = signedEvent({
    id: 'evt_replay',
    type: 'payment_intent.succeeded',
    data: {
      object: {
        id: 'pi_day',
        amount: 1000,
        metadata: { payment_type: 'day-pass' },
      },
    },
  });

  assert.equal(planStripeEvent(event, new Set()).action, 'day-pass');
  assert.deepEqual(planStripeEvent(event, new Set(['evt_replay'])), { action: 'duplicate' });
});

test('a signed invoice.payment_failed names the subscription', () => {
  const event = signedEvent({
    id: 'evt_invoice',
    type: 'invoice.payment_failed',
    data: { object: { id: 'in_1', subscription: 'sub_member' } },
  });

  assert.deepEqual(planStripeEvent(event, new Set()), {
    action: 'invoice-payment-failed',
    subscriptionId: 'sub_member',
  });
  assert.deepEqual(planStripeEvent(event, new Set(['evt_invoice'])), { action: 'duplicate' });
});
