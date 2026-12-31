import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';
import { supabase } from '../_lib/supabase.js';
import { browserSupabaseKey } from '../_lib/supabaseKeys.js';
import { verifyAuth, assertMethod } from '../_lib/auth.js';
import { checkRateLimit } from '../_lib/rateLimit.js';
import { captureError } from '../_lib/sentry.js';
import { decideGymDelete } from '../_lib/deleteGym.js';

async function listGymAssetPaths(gymId: string): Promise<string[]> {
  const { data, error } = await supabase.storage.from('gym-assets').list(gymId, { limit: 1000 });
  if (error) throw error;
  return (data || [])
    .filter((item) => item.name)
    .map((item) => `${gymId}/${item.name}`);
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'POST')) return;

  try {
    const user = await verifyAuth(req, res);
    if (!user) return;

    if (!(await checkRateLimit(`delete-gym:${user.id}`, 5, 3600))) {
      return res.status(429).json({ error: 'Too many deletions. Please wait and try again.' });
    }

    const gymId = typeof req.body?.gymId === 'string' ? req.body.gymId : '';

    const { data: gym, error: gymError } = await supabase
      .from('gyms')
      .select('id, owner_id')
      .eq('id', gymId)
      .maybeSingle();

    if (gymError) {
      captureError(gymError, { handler: 'delete-gym' });
      return res.status(500).json({ error: 'Failed to delete gym' });
    }

    const decision = decideGymDelete({
      callerId: user.id,
      gymId,
      ownerId: gym?.owner_id ?? null,
    });
    if (decision.ok === false) {
      return res.status(decision.status).json({ error: decision.error });
    }

    const { data: members, error: membersError } = await supabase
      .from('profiles')
      .select('id')
      .eq('gym_id', gymId);

    if (membersError) {
      captureError(membersError, { handler: 'delete-gym' });
      return res.status(500).json({ error: 'Failed to delete gym' });
    }

    const userIds = Array.from(new Set([
      user.id,
      ...((members || []).map((row) => row.id as string)),
    ]));

    let assetPaths: string[] = [];
    try {
      assetPaths = await listGymAssetPaths(gymId);
    } catch (error) {
      captureError(error, { handler: 'delete-gym' });
      return res.status(500).json({ error: 'Failed to delete gym' });
    }

    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.substring(7) : '';
    const userClient = createClient(
      process.env.VITE_SUPABASE_URL!,
      browserSupabaseKey(
        process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        process.env.VITE_SUPABASE_ANON_KEY,
      ),
      {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      },
    );

    const { error: rpcError } = await userClient.rpc('delete_gym_data');
    if (rpcError) {
      captureError(rpcError, { handler: 'delete-gym' });
      return res.status(500).json({ error: 'Failed to delete gym' });
    }

    if (assetPaths.length > 0) {
      const { error: storageError } = await supabase.storage.from('gym-assets').remove(assetPaths);
      if (storageError) {
        captureError(storageError, { handler: 'delete-gym' });
      }
    }

    for (const userId of userIds) {
      const { error: deleteError } = await supabase.auth.admin.deleteUser(userId);
      if (deleteError) {
        captureError(deleteError, { handler: 'delete-gym' });
      }
    }

    return res.status(200).json({ deleted: true });
  } catch (error) {
    captureError(error, { handler: 'delete-gym' });
    return res.status(500).json({ error: 'Failed to delete gym' });
  }
}
