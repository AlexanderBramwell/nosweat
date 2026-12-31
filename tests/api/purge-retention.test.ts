import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

process.env.STRIPE_SECRET_KEY = 'sk_test_placeholder';
process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:9';
process.env.SUPABASE_SERVICE_KEY = 'test-service-key';
delete process.env.CRON_SECRET;

const { cronRejection } = await import('../../api/_lib/handlers/cron/expire-trials.ts');
const { default: purgeRetention, purgeExpiredRetention } = await import('../../api/_lib/handlers/cron/purge-retention.ts');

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

test('retention cron refuses when CRON_SECRET is unset or the header does not match', () => {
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

test('purge-retention does not run when CRON_SECRET is unset', async () => {
  const res = response();
  await purgeRetention(
    { method: 'GET', headers: {} } as never,
    res as never
  );
  assert.equal(res.statusCode, 500);
  assert.deepEqual(res.payload, { error: 'CRON_SECRET is not configured' });
});

test('purge-retention refuses a missing or wrong bearer token', async () => {
  process.env.CRON_SECRET = 'cron-secret';
  const missing = response();
  await purgeRetention(
    { method: 'GET', headers: {} } as never,
    missing as never
  );
  assert.equal(missing.statusCode, 401);

  const wrong = response();
  await purgeRetention(
    { method: 'GET', headers: { authorization: 'Bearer other' } } as never,
    wrong as never
  );
  assert.equal(wrong.statusCode, 401);
  delete process.env.CRON_SECRET;
});

test('clean-up calls the retention RPC and returns the deleted counts', async () => {
  const calls: string[] = [];
  const deleted = await purgeExpiredRetention({
    async rpc(fn) {
      calls.push(fn);
      return {
        data: { rate_limits: 2, stripe_webhook_events: 3, payments: 1 },
        error: null,
      };
    },
  });
  assert.deepEqual(calls, ['purge_expired_retention_data']);
  assert.deepEqual(deleted, { rate_limits: 2, stripe_webhook_events: 3, payments: 1 });
});

test('the retention migration and schedule purge only the agreed rows', () => {
  const migration = readFileSync(new URL('../../supabase/migrations/104_retention_cleanup.sql', import.meta.url), 'utf8');
  const vercel = readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8');
  const sqlTest = readFileSync(new URL('../../supabase/tests/retention_cleanup.sql', import.meta.url), 'utf8');
  assert.equal(migration.includes("interval '24 hours'"), true);
  assert.equal(migration.includes("interval '90 days'"), true);
  assert.equal(migration.includes('user_id IS NULL'), true);
  assert.equal(migration.includes("interval '6 years'"), true);
  assert.equal(migration.includes('profiles'), false);
  assert.equal(vercel.includes('/api/cron/purge-retention'), true);
  assert.equal(sqlTest.includes('DP.6 leftover expired rate_limits row'), true);
});
