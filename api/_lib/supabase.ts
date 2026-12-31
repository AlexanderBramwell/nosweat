import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { MissingConfigError } from './missingConfig.js';
import { serverSupabaseKey } from './supabaseKeys.js';

/**
 * Shared Supabase client for API routes.
 * Uses the secret key. The browser never receives it.
 *
 * Created on first use so a missing URL or secret cannot take down every
 * /api route when the dispatcher loads.
 */
let client: SupabaseClient | undefined;

export function getSupabase(): SupabaseClient {
  const url = process.env.VITE_SUPABASE_URL?.trim();
  if (!url) {
    throw new MissingConfigError('VITE_SUPABASE_URL is not configured');
  }

  let key: string;
  try {
    key = serverSupabaseKey(process.env.SUPABASE_SECRET_KEY, process.env.SUPABASE_SERVICE_KEY);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'SUPABASE_SECRET_KEY is not configured';
    throw new MissingConfigError(message);
  }

  if (!client) {
    client = createClient(url, key);
  }
  return client;
}

export const supabase: SupabaseClient = new Proxy({} as SupabaseClient, {
  get(_target, prop) {
    const current = getSupabase();
    const value = Reflect.get(current, prop, current);
    return typeof value === 'function' ? value.bind(current) : value;
  },
});
