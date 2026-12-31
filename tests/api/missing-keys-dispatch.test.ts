import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

delete process.env.RESEND_API_KEY;
delete process.env.STRIPE_SECRET_KEY;

const { default: dispatch, routeFromRequest } = await import('../../api/_lib/dispatch.ts');

type MockResponse = {
  statusCode: number;
  payload: unknown;
  headers: Record<string, string>;
  setHeader: (key: string, value: string) => MockResponse;
  status: (code: number) => MockResponse;
  json: (body: unknown) => MockResponse;
};

function response(): MockResponse {
  const res: MockResponse = {
    statusCode: 0,
    payload: undefined,
    headers: {},
    setHeader(key, value) {
      this.headers[key] = value;
      return this;
    },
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

test('the dispatcher loads when RESEND_API_KEY and STRIPE_SECRET_KEY are unset', async () => {
  const health = response();
  await dispatch(
    { method: 'GET', url: '/api/health', query: {}, headers: {} } as never,
    health as never,
  );
  assert.equal(health.statusCode, 200);
  assert.equal((health.payload as { status: string }).status, 'ok');

  const rewritten = response();
  await dispatch(
    {
      method: 'GET',
      url: '/api?path=health',
      query: { path: 'health' },
      headers: {},
    } as never,
    rewritten as never,
  );
  assert.equal(rewritten.statusCode, 200);
  assert.equal(routeFromRequest({ url: '/api?path=health', query: { path: 'health' } }), 'health');
});

test('contact send returns 503 when RESEND_API_KEY is unset', async () => {
  const res = response();
  await dispatch(
    {
      method: 'POST',
      url: '/api/contact/send',
      query: { path: 'contact/send' },
      headers: {},
      body: { name: 'Alex', email: 'alex@example.com', message: 'Hello' },
    } as never,
    res as never,
  );
  assert.equal(res.statusCode, 503);
  assert.deepEqual(res.payload, { error: 'RESEND_API_KEY is not configured' });
});

test('vercel.json rewrites nested /api paths to the single function before the SPA fallback', () => {
  const config = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8')) as {
    rewrites: Array<{ source: string; destination: string }>;
    crons: Array<{ path: string }>;
  };
  assert.deepEqual(config.rewrites[0], {
    source: '/api/:path*',
    destination: '/api?path=:path*',
  });
  assert.equal(config.rewrites[1]?.destination, '/index.html');
  assert.equal(config.crons.some((cron) => cron.path === '/api/cron/expire-trials'), true);
});
