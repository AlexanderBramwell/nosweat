import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.STRIPE_SECRET_KEY = 'sk_test_placeholder';
process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:9';
process.env.SUPABASE_SERVICE_KEY = 'test-service-key';
delete process.env.CRON_SECRET;

const { rateLimitAllowed } = await import('../../api/_lib/rateLimit.ts');
const { cronRejection, default: expireTrials } = await import('../../api/_lib/handlers/cron/expire-trials.ts');
const { default: createCheckout } = await import('../../api/_lib/handlers/subscriptions/create-checkout-session.ts');
const { default: sessionStatus } = await import('../../api/_lib/handlers/subscriptions/session-status.ts');

type MockResponse = {
  statusCode: number;
  payload: unknown;
  status: (code: number) => MockResponse;
  json: (body: unknown) => MockResponse;
};

function response(): MockResponse {
  const res: MockResponse = {
    statusCode: 0,
    payload: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.payload = body;
      return this;
    },
  };
  return res;
}

test('rate limiter fails closed when the check errors', () => {
  assert.equal(rateLimitAllowed(null, true), true);
  assert.equal(rateLimitAllowed({ message: 'down' }, null), false);
  assert.equal(rateLimitAllowed(null, false), false);
  assert.equal(rateLimitAllowed(null, null), false);
});

test('cron refuses when CRON_SECRET is unset or the header does not match', () => {
  assert.deepEqual(cronRejection(undefined, undefined), {
    status: 500,
    error: 'CRON_SECRET is not configured',
  });
  assert.equal(cronRejection('secret', 'Bearer secret'), null);
  assert.deepEqual(cronRejection('secret', 'Bearer wrong'), {
    status: 401,
    error: 'Unauthorized',
  });
});

test('expire-trials does not run when CRON_SECRET is unset', async () => {
  const res = response();
  await expireTrials(
    { method: 'GET', headers: {} } as never,
    res as never
  );
  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.payload, { error: 'CRON_SECRET is not configured' });
});

test('checkout and session status reject a logged-out caller', async () => {
  const checkout = response();
  await createCheckout(
    { method: 'POST', headers: {}, body: { priceId: 'price_test' } } as never,
    checkout as never
  );
  assert.equal(checkout.statusCode, 401);

  const status = response();
  await sessionStatus(
    { method: 'GET', headers: {}, query: { session_id: 'cs_test' } } as never,
    status as never
  );
  assert.equal(status.statusCode, 401);
});
