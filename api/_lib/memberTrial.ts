// A member's free trial starts when Stripe confirms their card, never before.

import type { SupabaseClient } from '@supabase/supabase-js';

export const TRIAL_DAYS = 7;
export const TRIAL_SETUP = 'trial-setup';

interface TrialSetupIntent {
  id: string;
  payment_method: string | { id: string } | null;
  metadata: Record<string, string> | null;
}

/** Why this member cannot start a trial at this gym, or null when they can. */
export function trialRefusal(input: {
  memberGymId: string | null;
  gymId: string;
  trialsOn: boolean;
  trialUsed: boolean;
  hasConfirmedTrial: boolean;
}): string | null {
  if (input.memberGymId !== input.gymId) return 'Join this gym before starting a trial';
  if (!input.trialsOn) return 'This gym does not offer free trials';
  if (input.trialUsed || input.hasConfirmedTrial) return 'Trial already used';
  return null;
}

/**
 * Save the trial for a confirmed card. The dates come from the time Stripe
 * confirmed it, so a retried event gives the same trial. A member who already
 * has a confirmed trial keeps it as it is. Throws if anything is not saved, so
 * that Stripe sends the event again.
 */
export async function startTrial(
  db: Pick<SupabaseClient, 'from'>,
  setupIntent: TrialSetupIntent,
  confirmedAt: Date,
): Promise<'started' | 'already-started' | 'not-a-trial'> {
  if (setupIntent.metadata?.payment_type !== TRIAL_SETUP) return 'not-a-trial';

  const userId = setupIntent.metadata.user_id;
  const gymId = setupIntent.metadata.gym_id;
  const paymentMethod = typeof setupIntent.payment_method === 'string'
    ? setupIntent.payment_method
    : setupIntent.payment_method?.id;
  if (!userId || !gymId || !paymentMethod) {
    throw new Error(`Setup intent ${setupIntent.id} is missing its member, gym or card`);
  }

  const { data: existing, error: readError } = await db
    .from('trial_memberships')
    .select('stripe_setup_intent_id, stripe_payment_method_id')
    .eq('user_id', userId)
    .maybeSingle();
  if (readError) throw readError;

  const confirmed = Boolean(existing?.stripe_payment_method_id);
  if (confirmed && existing?.stripe_setup_intent_id !== setupIntent.id) return 'already-started';

  if (!confirmed) {
    const { error: trialError } = await db.from('trial_memberships').upsert(
      {
        user_id: userId,
        gym_id: gymId,
        stripe_setup_intent_id: setupIntent.id,
        stripe_payment_method_id: paymentMethod,
        status: 'active',
        trial_start_date: confirmedAt.toISOString(),
        trial_end_date: new Date(confirmedAt.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000).toISOString(),
      },
      { onConflict: 'user_id' },
    );
    if (trialError) throw trialError;
  }

  const { error: profileError } = await db
    .from('profiles')
    .update({ trial_used: true, trial_started_at: confirmedAt.toISOString(), membership_type: 'trial' })
    .eq('id', userId);
  if (profileError) throw profileError;

  return 'started';
}
