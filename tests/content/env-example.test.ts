import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const example = readFileSync(new URL('../../.env.example', import.meta.url), 'utf8');
const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8');

const documented = [
  'VITE_SUPABASE_URL',
  'VITE_SUPABASE_PUBLISHABLE_KEY',
  'VITE_SUPABASE_ANON_KEY',
  'SUPABASE_SECRET_KEY',
  'SUPABASE_SERVICE_KEY',
  'VITE_STRIPE_PUBLISHABLE_KEY',
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'RESEND_API_KEY',
  'CRON_SECRET',
  'VERCEL_API_TOKEN',
  'VERCEL_PROJECT_ID',
  'VITE_API_URL',
  'VITE_APP_URL',
  'VITE_PROXY_TARGET',
  'API_PORT',
  'VITE_SENTRY_DSN',
  'SENTRY_DSN',
  'VITE_ENABLE_DEV_LOGINS',
];

test('.env.example and the README name every app and api variable', () => {
  for (const name of documented) {
    assert.equal(example.includes(name), true, `${name} is missing from .env.example`);
    assert.equal(readme.includes(name), true, `${name} is missing from the README`);
  }
});

test('the example file uses placeholders and does not commit a live key', () => {
  assert.equal(example.includes('re_your_resend_api_key'), true);
  assert.equal(example.includes('your_cron_secret'), true);
  assert.equal(example.includes('sk_live_'), false);
  assert.equal(example.includes('pk_live_'), false);
  assert.match(example, /RESEND_API_KEY sends the marketing contact form/);
  assert.match(example, /CRON_SECRET is the bearer token/);
});
