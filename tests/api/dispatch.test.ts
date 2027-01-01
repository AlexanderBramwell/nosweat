import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.STRIPE_SECRET_KEY = 'sk_test_placeholder';
process.env.VITE_SUPABASE_URL = 'http://127.0.0.1:9';
process.env.SUPABASE_SERVICE_KEY = 'test-service-key';
process.env.RESEND_API_KEY = 're_test_placeholder';

const { API_ROUTES, routeFromRequest } = await import('../../api/_lib/dispatch.ts');

test('every former API file path is still registered', () => {
  const expected = [
    'health',
    'cron/expire-trials',
    'cron/purge-retention',
    'contact/send',
    'connect/account-status',
    'connect/create-account',
    'connect/dashboard-link',
    'connect/onboarding-link',
    'connect/provider-account',
    'connect/provider-payout',
    'domains/add',
    'domains/remove',
    'domains/resolve',
    'domains/verify',
    'gyms/delete',
    'members/delete-account',
    'members/export-data',
    'payments/create-payment-intent',
    'payments/create-service-payment-intent',
    'payments/create-setup-intent',
    'payments/refund-service-booking',
    'payments/service-availability',
    'subscriptions/cancel-platform-subscription',
    'subscriptions/cancel-subscription',
    'subscriptions/create-checkout-session',
    'subscriptions/create-gym-subscription',
    'subscriptions/create-portal-session',
    'subscriptions/create-promo-code',
    'subscriptions/deactivate-promo-code',
    'subscriptions/session-status',
    'users/delete',
    'users/invite',
    'webhooks/stripe',
  ];
  assert.deepEqual(Object.keys(API_ROUTES).sort(), expected.sort());
});

test('the catch-all keeps the public /api paths, including health, cron and Stripe', () => {
  assert.equal(routeFromRequest({ url: '/api/health?deep=1' }), 'health');
  assert.equal(routeFromRequest({ url: '/api/webhooks/stripe' }), 'webhooks/stripe');
  assert.equal(routeFromRequest({ url: '/api/cron/expire-trials' }), 'cron/expire-trials');
  assert.equal(routeFromRequest({ url: '/api/cron/purge-retention' }), 'cron/purge-retention');
  assert.equal(
    routeFromRequest({ url: '/api/members/delete-account', query: { path: ['members', 'delete-account'] } }),
    'members/delete-account',
  );
});

test('nested /api paths resolve from the rewrite query, headers, or original URL', () => {
  assert.equal(
    routeFromRequest({ url: '/api?path=domains/resolve', query: { path: 'domains/resolve' } }),
    'domains/resolve',
  );
  assert.equal(
    routeFromRequest({ url: '/api?path=connect/account-status', query: { path: 'connect/account-status' } }),
    'connect/account-status',
  );
  assert.equal(
    routeFromRequest({
      url: '/api?path=subscriptions/session-status',
      query: { path: 'subscriptions/session-status' },
    }),
    'subscriptions/session-status',
  );
  assert.equal(
    routeFromRequest({
      url: '/api',
      headers: { 'x-matched-path': '/api/domains/resolve' },
    }),
    'domains/resolve',
  );
  assert.equal(routeFromRequest({ url: '/api/connect/account-status' }), 'connect/account-status');
  assert.equal(
    routeFromRequest({ originalUrl: '/api/subscriptions/session-status?session_id=cs_test' }),
    'subscriptions/session-status',
  );
});
