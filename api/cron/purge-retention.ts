// =============================================================================
// Retention clean-up - Scheduled Cron Job
//
// PURPOSE: Remove data that has passed the agreed retention periods:
//   - rate_limits older than 24 hours
//   - stripe_webhook_events older than 90 days
//   - anonymised payments (user_id IS NULL) older than 6 years
// Inactive member personal data is not deleted by this job.
//
// SCHEDULE: Runs daily via vercel.json `crons`. Vercel invokes cron endpoints
// with a GET request and an `Authorization: Bearer <CRON_SECRET>` header.
// The job does not run when CRON_SECRET is unset, or when the header does not
// match, so the endpoint can't be triggered by arbitrary callers.
// =============================================================================

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../_lib/supabase.js';
import { cronRejection } from './expire-trials.js';

export type RetentionCleanupCounts = {
  rate_limits: number;
  stripe_webhook_events: number;
  payments: number;
};

type RpcClient = {
  rpc: (
    fn: 'purge_expired_retention_data'
  ) => Promise<{ data: RetentionCleanupCounts | null; error: { message: string } | null }>;
};

export async function purgeExpiredRetention(client: RpcClient): Promise<RetentionCleanupCounts> {
  const { data, error } = await client.rpc('purge_expired_retention_data');
  if (error) {
    throw new Error(error.message);
  }
  return {
    rate_limits: data?.rate_limits ?? 0,
    stripe_webhook_events: data?.stripe_webhook_events ?? 0,
    payments: data?.payments ?? 0,
  };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const rejection = cronRejection(process.env.CRON_SECRET, req.headers.authorization);
  if (rejection) {
    return res.status(rejection.status).json({ error: rejection.error });
  }

  try {
    const deleted = await purgeExpiredRetention(supabase as unknown as RpcClient);
    console.log(
      `Retention clean-up complete - rate_limits ${deleted.rate_limits}, stripe_webhook_events ${deleted.stripe_webhook_events}, payments ${deleted.payments}`
    );
    return res.status(200).json({ deleted });
  } catch (error) {
    console.error('Retention clean-up failed:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
