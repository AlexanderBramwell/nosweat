import type { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../_lib/supabase.js';
import { verifyAuth, assertMethod } from '../_lib/auth.js';
import { checkRateLimit } from '../_lib/rateLimit.js';
import { captureError } from '../_lib/sentry.js';
import { decideMemberDelete } from '../_lib/deleteMember.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'POST')) return;

  try {
    const user = await verifyAuth(req, res);
    if (!user) return;

    if (!(await checkRateLimit(`delete-member:${user.id}`, 20, 3600))) {
      return res.status(429).json({ error: 'Too many deletions. Please wait and try again.' });
    }

    const gymId = typeof req.body?.gymId === 'string' ? req.body.gymId : '';
    const targetId = typeof req.body?.userId === 'string' ? req.body.userId : '';

    const { data: caller, error: callerError } = await supabase
      .from('profiles')
      .select('role, gym_id')
      .eq('id', user.id)
      .maybeSingle();

    if (callerError) {
      captureError(callerError, { handler: 'delete-member' });
      return res.status(500).json({ error: 'Failed to delete account' });
    }

    const { data: target, error: targetError } = await supabase
      .from('profiles')
      .select('gym_id')
      .eq('id', targetId)
      .maybeSingle();

    if (targetError) {
      captureError(targetError, { handler: 'delete-member' });
      return res.status(500).json({ error: 'Failed to delete account' });
    }

    const decision = decideMemberDelete({
      callerId: user.id,
      callerRole: caller?.role ?? null,
      callerGymId: caller?.gym_id ?? null,
      targetId,
      targetGymId: target?.gym_id ?? null,
      gymId,
    });
    if (decision.ok === false) {
      return res.status(decision.status).json({ error: decision.error });
    }

    const { error: deleteError } = await supabase.auth.admin.deleteUser(targetId);
    if (deleteError) {
      captureError(deleteError, { handler: 'delete-member' });
      return res.status(500).json({ error: 'Failed to delete account' });
    }

    return res.status(200).json({ deleted: true });
  } catch (error) {
    captureError(error, { handler: 'delete-member' });
    return res.status(500).json({ error: 'Failed to delete account' });
  }
}
