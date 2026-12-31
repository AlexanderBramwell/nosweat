import type { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../_lib/supabase.js';
import { verifyAuth, assertMethod } from '../_lib/auth.js';
import { checkRateLimit } from '../_lib/rateLimit.js';
import { captureError } from '../_lib/sentry.js';
import { decideOwnAccountDelete } from '../_lib/deleteOwnAccount.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'POST')) return;

  try {
    const user = await verifyAuth(req, res);
    if (!user) return;

    if (!(await checkRateLimit(`delete-account:${user.id}`, 5, 3600))) {
      return res.status(429).json({ error: 'Too many deletions. Please wait and try again.' });
    }

    const requestedUserId = typeof req.body?.userId === 'string' ? req.body.userId : null;

    const { data: ownedGym, error: gymError } = await supabase
      .from('gyms')
      .select('id')
      .eq('owner_id', user.id)
      .maybeSingle();

    if (gymError) {
      captureError(gymError, { handler: 'delete-account' });
      return res.status(500).json({ error: 'Failed to delete account' });
    }

    const decision = decideOwnAccountDelete({
      sessionUserId: user.id,
      requestedUserId,
      ownsGym: Boolean(ownedGym?.id),
    });
    if (decision.ok === false) {
      return res.status(decision.status).json({ error: decision.error });
    }

    const { error: cleanupError } = await supabase.rpc('remove_person_data', {
      target_user_id: user.id,
    });
    if (cleanupError) {
      captureError(cleanupError, { handler: 'delete-account' });
      return res.status(500).json({ error: 'Failed to delete account' });
    }

    const { error: deleteError } = await supabase.auth.admin.deleteUser(user.id);
    if (deleteError) {
      captureError(deleteError, { handler: 'delete-account' });
    }

    return res.status(200).json({ deleted: true });
  } catch (error) {
    captureError(error, { handler: 'delete-account' });
    return res.status(500).json({ error: 'Failed to delete account' });
  }
}
