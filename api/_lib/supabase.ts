import { createClient } from '@supabase/supabase-js';
import { serverSupabaseKey } from './supabaseKeys.js';

/**
 * Shared Supabase client for API routes.
 * Uses the secret key. The browser never receives it.
 */
export const supabase = createClient(
  process.env.VITE_SUPABASE_URL!,
  serverSupabaseKey(process.env.SUPABASE_SECRET_KEY, process.env.SUPABASE_SERVICE_KEY),
);
