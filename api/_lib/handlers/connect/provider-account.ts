import type { VercelRequest, VercelResponse } from '@vercel/node';
import { stripe } from '../../stripe.js';
import { supabase } from '../../supabase.js';
import { verifyAuth, assertMethod } from '../../auth.js';
import { checkRateLimit } from '../../rateLimit.js';
import { captureError } from '../../sentry.js';
import { connectAccountStatus } from '../../providerPayout.js';

async function providerProfile(userId: string) {
  const { data } = await supabase
    .from('profiles')
    .select('id, gym_id, role, email, full_name')
    .eq('id', userId)
    .single();
  if (!data?.gym_id || (data.role !== 'coach' && data.role !== 'admin')) return null;
  return data;
}

async function payoutRow(coachId: string) {
  const { data } = await supabase
    .from('provider_payouts')
    .select('coach_id, gym_id, stripe_account_id, stripe_account_status, stripe_onboarding_complete')
    .eq('coach_id', coachId)
    .maybeSingle();
  return data;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'POST')) return;

  try {
    const user = await verifyAuth(req, res);
    if (!user) return;

    if (!(await checkRateLimit(`provider-account:${user.id}`, 20, 60))) {
      return res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
    }

    const profile = await providerProfile(user.id);
    if (!profile) {
      return res.status(403).json({ error: 'Only a coach or the gym owner can connect a provider Stripe account.' });
    }

    const action = req.body?.action || 'status';
    const { data: gym } = await supabase
      .from('gyms')
      .select('id, slug, country')
      .eq('id', profile.gym_id)
      .single();
    if (!gym) return res.status(404).json({ error: 'Gym not found' });

    let row = await payoutRow(profile.id);
    if (!row) {
      const inserted = await supabase
        .from('provider_payouts')
        .insert({ coach_id: profile.id, gym_id: profile.gym_id })
        .select('coach_id, gym_id, stripe_account_id, stripe_account_status, stripe_onboarding_complete')
        .single();
      if (inserted.error) throw inserted.error;
      row = inserted.data;
    }

    if (action === 'create') {
      if (row.stripe_account_id) {
        return res.status(200).json({ accountId: row.stripe_account_id, alreadyExists: true });
      }

      // Same Accounts v1 Express onboarding the gym already uses. The coach's
      // personal email is the contact, because small gyms do not issue gym mail.
      const account = await stripe.accounts.create({
        type: 'express',
        country: gym.country || 'GB',
        email: profile.email || user.email,
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        business_type: 'individual',
        business_profile: {
          name: profile.full_name || undefined,
          mcc: '7941',
        },
        metadata: {
          provider_user_id: profile.id,
          gym_id: profile.gym_id,
        },
      });

      const { error } = await supabase
        .from('provider_payouts')
        .update({
          stripe_account_id: account.id,
          stripe_account_status: 'onboarding',
          updated_at: new Date().toISOString(),
        })
        .eq('coach_id', profile.id);
      if (error) throw error;

      return res.status(200).json({ accountId: account.id, alreadyExists: false });
    }

    if (!row.stripe_account_id) {
      return res.status(200).json({
        status: 'not_started',
        chargesEnabled: false,
        payoutsEnabled: false,
      });
    }

    if (action === 'onboarding-link') {
      const origin = req.headers.origin || 'https://nosweat.fitness';
      const returnPath = profile.role === 'admin'
        ? `${origin}/gym/${gym.slug}/gym-admin?tab=payments&provider=complete`
        : `${origin}/gym/${gym.slug}/coach-view?stripe=complete`;
      const refreshPath = profile.role === 'admin'
        ? `${origin}/gym/${gym.slug}/gym-admin?tab=payments&provider=refresh`
        : `${origin}/gym/${gym.slug}/coach-view?stripe=refresh`;
      const accountLink = await stripe.accountLinks.create({
        account: row.stripe_account_id,
        refresh_url: refreshPath,
        return_url: returnPath,
        type: 'account_onboarding',
      });
      return res.status(200).json({ url: accountLink.url });
    }

    if (action === 'dashboard-link') {
      const loginLink = await stripe.accounts.createLoginLink(row.stripe_account_id);
      return res.status(200).json({ url: loginLink.url });
    }

    const account = await stripe.accounts.retrieve(row.stripe_account_id);
    const status = connectAccountStatus(account);
    if (status !== row.stripe_account_status || (status === 'active') !== row.stripe_onboarding_complete) {
      await supabase
        .from('provider_payouts')
        .update({
          stripe_account_status: status,
          stripe_onboarding_complete: status === 'active',
          updated_at: new Date().toISOString(),
        })
        .eq('coach_id', profile.id);
    }

    return res.status(200).json({
      status,
      chargesEnabled: account.charges_enabled,
      payoutsEnabled: account.payouts_enabled,
      detailsSubmitted: account.details_submitted,
    });
  } catch (error) {
    console.error('Error managing provider Stripe account:', error);
    await captureError(error, { endpoint: 'connect/provider-account' });
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
