import Stripe from 'stripe';
import { MissingConfigError } from './missingConfig.js';

/**
 * Shared Stripe client for all API endpoints.
 * One instance with the API version pinned in a single place, so every handler
 * behaves identically (instead of each file doing `new Stripe(...)`).
 *
 * Created on first use. A missing STRIPE_SECRET_KEY must not crash the whole
 * API at module load, because the dispatcher imports every handler.
 */
let client: Stripe | undefined;

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY?.trim();
  if (!key) {
    throw new MissingConfigError('STRIPE_SECRET_KEY is not configured');
  }
  if (!client) {
    client = new Stripe(key, {
      apiVersion: '2025-12-15.clover',
    });
  }
  return client;
}

export const stripe: Stripe = new Proxy({} as Stripe, {
  get(_target, prop) {
    const current = getStripe();
    const value = Reflect.get(current, prop, current);
    return typeof value === 'function' ? value.bind(current) : value;
  },
});
