import type { VercelRequest, VercelResponse } from '@vercel/node';
import { supabase } from '../../supabase.js';
import { verifyAuth, assertMethod } from '../../auth.js';
import { checkRateLimit } from '../../rateLimit.js';
import { captureError } from '../../sentry.js';
import { gymSplitPercent, isPayoutMode } from '../../providerPayout.js';

async function providerProfile(userId: string) {
  const { data } = await supabase
    .from('profiles')
    .select('id, gym_id, role')
    .eq('id', userId)
    .single();
  if (!data?.gym_id || (data.role !== 'coach' && data.role !== 'admin')) return null;
  return data;
}

async function ensurePayout(coachId: string, gymId: string) {
  const { data: existing } = await supabase
    .from('provider_payouts')
    .select('coach_id, gym_id, payout_mode, gym_split_percent, stripe_account_id, stripe_account_status, stripe_onboarding_complete')
    .eq('coach_id', coachId)
    .maybeSingle();
  if (existing) return existing;

  const { data, error } = await supabase
    .from('provider_payouts')
    .insert({ coach_id: coachId, gym_id: gymId })
    .select('coach_id, gym_id, payout_mode, gym_split_percent, stripe_account_id, stripe_account_status, stripe_onboarding_complete')
    .single();
  if (error) throw error;
  return data;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'POST')) return;

  try {
    const user = await verifyAuth(req, res);
    if (!user) return;

    if (!(await checkRateLimit(`provider-payout:${user.id}`, 30, 60))) {
      return res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
    }

    const profile = await providerProfile(user.id);
    if (!profile) {
      return res.status(403).json({ error: 'Only a coach or the gym owner can manage provider payouts.' });
    }

    const action = req.body?.action || 'read';

    if (action === 'read') {
      const row = await ensurePayout(profile.id, profile.gym_id);
      return res.status(200).json({ payout: row });
    }

    if (action === 'mode') {
      if (!isPayoutMode(req.body?.payoutMode)) {
        return res.status(400).json({ error: 'Choose Straight to me, Split with the gym, or the gym account.' });
      }
      await ensurePayout(profile.id, profile.gym_id);
      const { data, error } = await supabase
        .from('provider_payouts')
        .update({ payout_mode: req.body.payoutMode, updated_at: new Date().toISOString() })
        .eq('coach_id', profile.id)
        .select('coach_id, gym_id, payout_mode, gym_split_percent, stripe_account_id, stripe_account_status, stripe_onboarding_complete')
        .single();
      if (error) throw error;
      return res.status(200).json({ payout: data });
    }

    if (action === 'split') {
      if (profile.role !== 'admin') {
        return res.status(403).json({ error: 'Only the gym owner can set the gym split.' });
      }
      const coachId = typeof req.body?.coachId === 'string' ? req.body.coachId : '';
      const percent = gymSplitPercent(req.body?.gymSplitPercent);
      if (!coachId || percent === null) {
        return res.status(400).json({ error: 'Enter a gym split from 0 to 100.' });
      }

      const { data: coach } = await supabase
        .from('profiles')
        .select('id, gym_id, role')
        .eq('id', coachId)
        .single();
      if (!coach || coach.gym_id !== profile.gym_id || (coach.role !== 'coach' && coach.role !== 'admin')) {
        return res.status(404).json({ error: 'Provider not found in this gym.' });
      }

      await ensurePayout(coach.id, coach.gym_id);
      const { data, error } = await supabase
        .from('provider_payouts')
        .update({ gym_split_percent: percent, updated_at: new Date().toISOString() })
        .eq('coach_id', coach.id)
        .eq('gym_id', profile.gym_id)
        .select('coach_id, gym_split_percent')
        .single();
      if (error) throw error;
      return res.status(200).json({ payout: data });
    }

    if (action === 'list') {
      if (profile.role !== 'admin') {
        return res.status(403).json({ error: 'Only the gym owner can list provider splits.' });
      }
      const { data, error } = await supabase
        .from('provider_payouts')
        .select('coach_id, payout_mode, gym_split_percent, stripe_onboarding_complete')
        .eq('gym_id', profile.gym_id);
      if (error) throw error;
      return res.status(200).json({ payouts: data || [] });
    }

    return res.status(400).json({ error: 'Unknown payout action.' });
  } catch (error) {
    console.error('Error managing provider payouts:', error);
    await captureError(error, { endpoint: 'connect/provider-payout' });
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
