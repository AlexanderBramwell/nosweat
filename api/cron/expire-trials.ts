// =============================================================================
// Trial Expiry Sweep - Scheduled Cron Job
//
// PURPOSE: Member free trials run for 7 days (see create-setup-intent.ts and the
// trial_memberships table). When a trial period ends we simply mark it expired -
// no automatic charge is taken. Members are prompted to subscribe manually.
//
// SCHEDULE: Runs daily via vercel.json `crons`. Vercel invokes cron endpoints
// with a GET request and an `Authorization: Bearer <CRON_SECRET>` header.
// The job does not run when CRON_SECRET is unset, or when the header does not
// match, so the endpoint can't be triggered by arbitrary callers.
// =============================================================================

import type { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../_lib/supabase.js';

/** Null when the caller may run the job. Otherwise the response to send. */
export function cronRejection(
  secret: string | undefined,
  authorization: string | string[] | undefined
): { status: number; error: string } | null {
  if (!secret) {
    return { status: 500, error: 'CRON_SECRET is not configured' };
  }
  const header = Array.isArray(authorization) ? authorization[0] : authorization;
  if (header !== `Bearer ${secret}`) {
    return { status: 401, error: 'Unauthorized' };
  }
  return null;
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
    const now = new Date().toISOString();

    // Find active trials whose end date has passed and mark them expired.
    // No charge is taken - the member is prompted to subscribe manually, driven
    // off this status in the member-facing UI.
    const { data: expired, error: updateError } = await supabase
      .from('trial_memberships')
      .update({ status: 'expired', updated_at: now })
      .eq('status', 'active')
      .lte('trial_end_date', now)
      .select('id, user_id');

    if (updateError) {
      console.error('Error expiring trials:', updateError);
      return res.status(500).json({ error: 'Failed to expire trials' });
    }

    const count = expired?.length || 0;
    console.log(`Trial expiry sweep complete - ${count} trial(s) expired`);

    return res.status(200).json({ expired: count });
  } catch (error) {
    console.error('Trial expiry sweep failed:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
