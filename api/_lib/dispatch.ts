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

export function routeFromRequest(req: {
  url?: string;
  originalUrl?: string;
  query?: { path?: string | string[] };
}): string {
  if (req.query?.path) {
    return Array.isArray(req.query.path) ? req.query.path.join('/') : req.query.path;
  }

  const pathname = decodeURIComponent(((req.originalUrl || req.url || '').split('?')[0]) || '');
  let path = pathname.replace(/\/+$/, '');
  if (path.startsWith('/api/')) path = path.slice('/api/'.length);
  else if (path === '/api' || path === '/') path = '';
  else if (path.startsWith('/')) path = path.slice(1);
  return path;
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
  await ensureParsedBody(req, route);
  return handler(req, res);
}
