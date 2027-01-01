import type { VercelRequest, VercelResponse } from '@vercel/node';
import { stripe } from '../../stripe.js';
import { supabase } from '../../supabase.js';
import { verifyAuth, assertMethod } from '../../auth.js';
import { sanitizeMetadata, getOrCreateStripeCustomer } from '../../stripe-helpers.js';
import { checkRateLimit } from '../../rateLimit.js';
import { captureError } from '../../sentry.js';
import { TRIAL_SETUP, trialRefusal } from '../../memberTrial.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'POST')) return;

  try {
    const { userId, gymId } = req.body;

    if (!userId) {
      return res.status(400).json({ error: 'Missing userId' });
    }

    if (!gymId) {
      return res.status(400).json({ error: 'Missing gymId' });
    }

    // Verify auth token
    const user = await verifyAuth(req, res);
    if (!user) return;

    if (user.id !== userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!(await checkRateLimit(`setup-intent:${userId}`, 10, 60))) {
      return res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
    }

    const [profile, feature, trial] = await Promise.all([
      supabase.from('profiles').select('gym_id, trial_used').eq('id', userId).single(),
      supabase.from('gym_features').select('enabled').eq('gym_id', gymId)
        .eq('feature_key', 'trial_memberships').maybeSingle(),
      supabase.from('trial_memberships').select('stripe_payment_method_id').eq('user_id', userId).maybeSingle(),
    ]);
    const lookupError = profile.error ?? feature.error ?? trial.error;
    if (lookupError) throw lookupError;

    const refusal = trialRefusal({
      memberGymId: profile.data?.gym_id ?? null,
      gymId,
      trialsOn: feature.data?.enabled === true,
      trialUsed: profile.data?.trial_used === true,
      hasConfirmedTrial: Boolean(trial.data?.stripe_payment_method_id),
    });
    if (refusal) {
      return res.status(400).json({ error: refusal });
    }

    // Get or create Stripe customer
    const stripeCustomerId = await getOrCreateStripeCustomer(userId, user.email);

    // Save a card without charging it. The trial itself starts in the webhook,
    // once Stripe confirms the card (see memberTrial.ts).
    const setupIntent = await stripe.setupIntents.create({
      customer: stripeCustomerId,
      payment_method_types: ['card'],
      metadata: {
        user_id: sanitizeMetadata(userId),
        gym_id: sanitizeMetadata(gymId),
        payment_type: TRIAL_SETUP,
      },
    });

    return res.status(200).json({
      clientSecret: setupIntent.client_secret,
      setupIntentId: setupIntent.id,
    });
  } catch (error) {
    console.error('Error creating setup intent:', error);
    await captureError(error, { endpoint: 'payments/create-setup-intent' });
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
