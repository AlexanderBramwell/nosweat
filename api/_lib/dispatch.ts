import type { VercelRequest, VercelResponse } from '@vercel/node';
import { json } from 'micro';

import health from './handlers/health.js';
import expireTrials from './handlers/cron/expire-trials.js';
import purgeRetention from './handlers/cron/purge-retention.js';
import contactSend from './handlers/contact/send.js';
import connectAccountStatus from './handlers/connect/account-status.js';
import connectCreateAccount from './handlers/connect/create-account.js';
import connectDashboardLink from './handlers/connect/dashboard-link.js';
import connectOnboardingLink from './handlers/connect/onboarding-link.js';
import connectProviderAccount from './handlers/connect/provider-account.js';
import connectProviderPayout from './handlers/connect/provider-payout.js';
import domainsAdd from './handlers/domains/add.js';
import domainsRemove from './handlers/domains/remove.js';
import domainsResolve from './handlers/domains/resolve.js';
import domainsVerify from './handlers/domains/verify.js';
import gymsDelete from './handlers/gyms/delete.js';
import membersDeleteAccount from './handlers/members/delete-account.js';
import membersExportData from './handlers/members/export-data.js';
import paymentsCreatePaymentIntent from './handlers/payments/create-payment-intent.js';
import paymentsCreateServicePaymentIntent from './handlers/payments/create-service-payment-intent.js';
import paymentsCreateSetupIntent from './handlers/payments/create-setup-intent.js';
import paymentsRefundServiceBooking from './handlers/payments/refund-service-booking.js';
import paymentsServiceAvailability from './handlers/payments/service-availability.js';
import subscriptionsCancelPlatform from './handlers/subscriptions/cancel-platform-subscription.js';
import subscriptionsCancel from './handlers/subscriptions/cancel-subscription.js';
import subscriptionsCreateCheckout from './handlers/subscriptions/create-checkout-session.js';
import subscriptionsCreateGym from './handlers/subscriptions/create-gym-subscription.js';
import subscriptionsCreatePortal from './handlers/subscriptions/create-portal-session.js';
import subscriptionsCreatePromo from './handlers/subscriptions/create-promo-code.js';
import subscriptionsDeactivatePromo from './handlers/subscriptions/deactivate-promo-code.js';
import subscriptionsSessionStatus from './handlers/subscriptions/session-status.js';
import usersDelete from './handlers/users/delete.js';
import usersInvite from './handlers/users/invite.js';
import stripeWebhook from './handlers/webhooks/stripe.js';
import { missingConfigMessage } from './missingConfig.js';

export type ApiHandler = (
  req: VercelRequest,
  res: VercelResponse,
) => unknown | Promise<unknown>;

/** Existing public paths, without the /api prefix. */
export const API_ROUTES: Record<string, ApiHandler> = {
  health,
  'cron/expire-trials': expireTrials,
  'cron/purge-retention': purgeRetention,
  'contact/send': contactSend,
  'connect/account-status': connectAccountStatus,
  'connect/create-account': connectCreateAccount,
  'connect/dashboard-link': connectDashboardLink,
  'connect/onboarding-link': connectOnboardingLink,
  'connect/provider-account': connectProviderAccount,
  'connect/provider-payout': connectProviderPayout,
  'domains/add': domainsAdd,
  'domains/remove': domainsRemove,
  'domains/resolve': domainsResolve,
  'domains/verify': domainsVerify,
  'gyms/delete': gymsDelete,
  'members/delete-account': membersDeleteAccount,
  'members/export-data': membersExportData,
  'payments/create-payment-intent': paymentsCreatePaymentIntent,
  'payments/create-service-payment-intent': paymentsCreateServicePaymentIntent,
  'payments/create-setup-intent': paymentsCreateSetupIntent,
  'payments/refund-service-booking': paymentsRefundServiceBooking,
  'payments/service-availability': paymentsServiceAvailability,
  'subscriptions/cancel-platform-subscription': subscriptionsCancelPlatform,
  'subscriptions/cancel-subscription': subscriptionsCancel,
  'subscriptions/create-checkout-session': subscriptionsCreateCheckout,
  'subscriptions/create-gym-subscription': subscriptionsCreateGym,
  'subscriptions/create-portal-session': subscriptionsCreatePortal,
  'subscriptions/create-promo-code': subscriptionsCreatePromo,
  'subscriptions/deactivate-promo-code': subscriptionsDeactivatePromo,
  'subscriptions/session-status': subscriptionsSessionStatus,
  'users/delete': usersDelete,
  'users/invite': usersInvite,
  'webhooks/stripe': stripeWebhook,
};

function headerValue(
  headers: Record<string, string | string[] | undefined> | undefined,
  name: string,
): string {
  const value = headers?.[name] ?? headers?.[name.toLowerCase()];
  if (Array.isArray(value)) return value[0] || '';
  return value || '';
}

function pathFromUrl(raw: string): string {
  const withoutQuery = (raw.split('?')[0] || '').trim();
  if (!withoutQuery) return '';

  let pathname = withoutQuery;
  if (pathname.startsWith('http://') || pathname.startsWith('https://')) {
    try {
      pathname = new URL(pathname).pathname;
    } catch {
      // Keep the original string when it is not a valid URL.
    }
  }

  pathname = decodeURIComponent(pathname).replace(/\/+$/, '');
  if (pathname.startsWith('/api/')) pathname = pathname.slice('/api/'.length);
  else if (pathname === '/api' || pathname === '/api/index' || pathname === '/') pathname = '';
  else if (pathname.startsWith('/')) pathname = pathname.slice(1);

  if (pathname === 'index' || pathname === '[...path]') return '';
  return pathname;
}

function pathFromQuery(path: string | string[] | undefined): string {
  if (!path) return '';
  const joined = Array.isArray(path) ? path.join('/') : path;
  return joined.replace(/^\/+/, '').replace(/\/+$/, '');
}

/**
 * Resolve the public /api route.
 *
 * On Vercel, nested paths reach `api/index` through a rewrite. The original
 * path may arrive as `query.path`, `x-matched-path`, or the request URL.
 */
export function routeFromRequest(req: {
  url?: string;
  originalUrl?: string;
  headers?: Record<string, string | string[] | undefined>;
  query?: { path?: string | string[] };
}): string {
  const fromQuery = pathFromQuery(req.query?.path);
  if (fromQuery) return fromQuery;

  const candidates = [
    headerValue(req.headers, 'x-matched-path'),
    headerValue(req.headers, 'x-invoke-path'),
    headerValue(req.headers, 'x-forwarded-uri'),
    req.originalUrl || '',
    req.url || '',
  ];

  for (const candidate of candidates) {
    const route = pathFromUrl(candidate);
    if (route) return route;
  }
  return '';
}

async function ensureParsedBody(req: VercelRequest, route: string): Promise<void> {
  // Stripe signature checks need the raw bytes. Leave that stream unread.
  if (route === 'webhooks/stripe') return;
  if (req.body !== undefined) return;
  if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return;
  try {
    req.body = await json(req);
  } catch {
    req.body = {};
  }
}

export default async function dispatch(req: VercelRequest, res: VercelResponse) {
  const route = routeFromRequest(req);
  const handler = API_ROUTES[route];
  if (!handler) {
    return res.status(404).json({ error: 'Not found' });
  }
  try {
    await ensureParsedBody(req, route);
    return await handler(req, res);
  } catch (error) {
    const missing = missingConfigMessage(error);
    if (missing) {
      return res.status(503).json({ error: missing });
    }
    throw error;
  }
}
