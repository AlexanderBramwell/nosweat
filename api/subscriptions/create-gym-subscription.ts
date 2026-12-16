import type { VercelRequest, VercelResponse } from '@vercel/node';
import { stripe } from '../lib/stripe.js';
import { supabase } from '../lib/supabase.js';
import { assertMethod, verifyAuth } from '../lib/auth.js';
import { checkRateLimit } from '../lib/rateLimit.js';
import { captureError } from '../lib/sentry.js';
import { CONNECT_NOT_READY, destinationCharge } from '../lib/connectCharge.js';
import { membershipReturnUrls } from '../lib/membershipReturn.js';
import { cardAuthentication } from '../lib/cardAuthentication.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'POST')) return;

  try {
    const { gymId, membershipId, userId, promoCode } = req.body;

    if (!gymId || !membershipId || !userId) {
      return res.status(400).json({ error: 'Missing required fields: gymId, membershipId, userId' });
    }

    // Verify auth token
    const user = await verifyAuth(req, res);
    if (!user) return;

    if (user.id !== userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!(await checkRateLimit(`create-gym-subscription:${user.id}`, 10, 60))) {
      return res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
    }

    // Get gym with Connect account
    const { data: gym, error: gymError } = await supabase
      .from('gyms')
      .select('id, name, slug, stripe_account_id, stripe_onboarding_complete, platform_fee_percent, custom_domain, custom_domain_status')
      .eq('id', gymId)
      .single();

    if (gymError || !gym) {
      return res.status(404).json({ error: 'Gym not found' });
    }

    if (!gym.stripe_account_id || !gym.stripe_onboarding_complete) {
      return res.status(400).json({ error: CONNECT_NOT_READY });
    }

    // Get the membership plan
    const { data: membership, error: membershipError } = await supabase
      .from('gym_memberships')
      .select('*')
      .eq('id', membershipId)
      .eq('gym_id', gymId)
      .eq('is_active', true)
      .single();

    if (membershipError || !membership) {
      return res.status(404).json({ error: 'Membership plan not found' });
    }

    if (!membership.price_pence || membership.price_pence <= 0) {
      return res.status(400).json({ error: 'Membership plan has no valid price' });
    }

    // Check if user already has an active subscription to this gym
    const { data: existingSub } = await supabase
      .from('member_subscriptions')
      .select('id, status')
      .eq('gym_id', gymId)
      .eq('user_id', userId)
      .in('status', ['active', 'trialing'])
      .single();

    if (existingSub) {
      return res.status(400).json({ error: 'Already subscribed to this gym' });
    }

    // Get or create Stripe customer
    const { data: existingCustomer } = await supabase
      .from('stripe_customers')
      .select('stripe_customer_id')
      .eq('user_id', userId)
      .single();

    let stripeCustomerId: string;

    if (existingCustomer) {
      stripeCustomerId = existingCustomer.stripe_customer_id;
    } else {
      const customer = await stripe.customers.create({
        email: user.email,
        metadata: { user_id: userId },
      });

      stripeCustomerId = customer.id;

      await supabase.from('stripe_customers').insert({
        user_id: userId,
        stripe_customer_id: stripeCustomerId,
      });
    }

    // DESTINATION CHARGE MODEL: the product, price, customer and subscription all
    // live on the PLATFORM account; each invoice's funds are routed to the gym's
    // connected account via transfer_data, minus the platform application fee.
    // This keeps the customer + saved card on the platform account (simpler for
    // dunning and the billing portal) and means subscription webhooks arrive on
    // our existing platform webhook rather than per-connected-account.
    let stripePriceId = membership.stripe_price_id;

    if (!stripePriceId) {
      const product = await stripe.products.create({
        name: `${gym.name} — ${membership.display_name}`,
        metadata: {
          gym_id: gymId,
          membership_id: membershipId,
        },
      });

      const interval = membership.billing_period === 'yearly' ? 'year' : 'month';
      const price = await stripe.prices.create({
        product: product.id,
        unit_amount: membership.price_pence,
        currency: 'gbp',
        recurring: { interval },
      });

      stripePriceId = price.id;

      // Save back to DB for reuse
      await supabase
        .from('gym_memberships')
        .update({
          stripe_price_id: price.id,
          stripe_product_id: product.id,
        })
        .eq('id', membershipId);
    }

    // Resolve a promo code if supplied. We only accept codes that belong to THIS
    // gym (and are active), then pre-apply them as a discount. This is what keeps
    // one gym's code from being used on another's checkout - we never let codes be
    // free-typed at Stripe Checkout.
    let discountPromotionCodeId: string | undefined;
    if (promoCode) {
      const normalised = String(promoCode).trim().toUpperCase();
      const { data: promo } = await supabase
        .from('gym_promo_codes')
        .select('stripe_promotion_code_id')
        .eq('gym_id', gymId)
        .eq('code', normalised)
        .eq('active', true)
        .single();

      if (!promo?.stripe_promotion_code_id) {
        return res.status(400).json({ error: 'That promo code is not valid for this gym.' });
      }
      discountPromotionCodeId = promo.stripe_promotion_code_id;
    }

    // A stored 0% stays 0%. The gym still receives the transfer.
    const charge = destinationCharge(gym, membership.price_pence);

    const returnUrls = membershipReturnUrls(
      typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
      gym,
    );

    // Create the subscription Checkout Session on the platform account, routing
    // funds to the gym with an application fee retained by the platform.
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: stripeCustomerId,
      line_items: [{ price: stripePriceId, quantity: 1 }],
      // Pre-apply the validated gym-scoped code, if any. We deliberately do NOT
      // set allow_promotion_codes (which would let any platform code be typed).
      ...(discountPromotionCodeId
        ? { discounts: [{ promotion_code: discountPromotionCodeId }] }
        : {}),
      subscription_data: {
        application_fee_percent: charge.applicationFeePercent,
        transfer_data: {
          destination: charge.destination,
        },
        metadata: {
          gym_id: gymId,
          membership_id: membershipId,
          user_id: userId,
        },
      },
      metadata: {
        gym_id: gymId,
        membership_id: membershipId,
        user_id: userId,
        payment_type: 'gym-membership',
      },
      payment_method_options: cardAuthentication.payment_method_options,
      success_url: returnUrls.successUrl,
      cancel_url: returnUrls.cancelUrl,
    });

    return res.status(200).json({
      url: session.url,
      sessionId: session.id,
    });
  } catch (error) {
    console.error('Error creating gym subscription:', error);
    await captureError(error, { endpoint: 'subscriptions/create-gym-subscription' });
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
