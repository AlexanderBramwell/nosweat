// =============================================================================
// create-payment-intent - Day Pass Payment with Stripe Connect
//
// MARKETPLACE PAYMENT MODEL: This endpoint demonstrates the Stripe Connect
// "destination charge" pattern for a two-sided marketplace:
//
//   User pays £10 -> Stripe splits it:
//     - £9 goes to the gym's Connect account (transfer_data.destination)
//     - £1 stays with noSweat as platform fee (application_fee_amount)
//
// The platform fee percentage is stored per gym. A missing fee is 10%.
// A stored 0% stays 0%, and the gym still receives the full transfer.
//
// A gym that has not finished Stripe Connect cannot be charged. The
// payment is refused rather than kept on the platform account.
//
// SECURITY:
//   - verifyAuth() validates the JWT and confirms the requesting user matches
//     the userId in the request body (prevents paying on behalf of others)
//   - sanitizeMetadata() strips HTML tags from class details before storing
//     in Stripe metadata (prevents XSS in the Stripe dashboard)
//   - The class, its date and its free places are read from the database
//   - All class details are stored in payment metadata so the webhook handler
//     can create the booking without additional DB lookups
// =============================================================================

import type { VercelRequest, VercelResponse } from '@vercel/node';
import Stripe from 'stripe';
import { stripe } from '../../stripe.js';
import { supabase } from '../../supabase.js';
import { verifyAuth, assertMethod } from '../../auth.js';
import { sanitizeMetadata, getOrCreateStripeCustomer } from '../../stripe-helpers.js';
import { checkRateLimit } from '../../rateLimit.js';
import { captureError } from '../../sentry.js';
import { ConnectNotReadyError, destinationCharge, paymentIntentShare } from '../../connectCharge.js';
import { dayPassRefusal, type DayPassClass } from '../../dayPassClass.js';
import { cardAuthentication } from '../../cardAuthentication.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'POST')) return;

  try {
    const { userId, classId, gymId } = req.body;

    if (!userId || !classId) {
      return res.status(400).json({ error: 'Missing required fields' });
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

    if (!(await checkRateLimit(`payment-intent:${userId}`, 10, 60))) {
      return res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
    }

    // Read the class from the timetable, never from the browser, and refuse a
    // class that is full or has started before any money is taken.
    const { data: booked, error: classError } = await supabase
      .rpc('day_pass_class', { p_gym_id: gymId, p_user_id: userId, p_class_id: String(classId) })
      .maybeSingle<DayPassClass>();
    // 22xxx means the class id itself was not valid.
    if (classError && !classError.code?.startsWith('22')) throw classError;

    const refusal = dayPassRefusal(booked);
    if (refusal || !booked) {
      return res.status(409).json({ error: refusal });
    }

    // Get or create the Stripe customer for this user (idempotent).
    const stripeCustomerId = await getOrCreateStripeCustomer(userId, user.email);

    // Look up the gym: the day-pass price is owner-configured (day_pass_price_pence,
    // default £10), and we always resolve the charge amount server-side from the
    // database - never trust an amount from the client. We also check whether the
    // gym has completed Connect onboarding to route the payment + platform fee.
    const { data: gym } = await supabase
      .from('gyms')
      .select('stripe_account_id, stripe_onboarding_complete, platform_fee_percent, day_pass_price_pence')
      .eq('id', gymId)
      .single();

    // Resolve the price from the gym record, with a sane floor. Stripe's minimum
    // GBP card charge is 30p, so never let a misconfigured price fall below that.
    const amount = Math.max(gym?.day_pass_price_pence ?? 1000, 30);

    let charge;
    try {
      charge = destinationCharge(gym, amount);
    } catch (error) {
      if (error instanceof ConnectNotReadyError) {
        return res.status(400).json({ error: error.message });
      }
      throw error;
    }

    // Create payment intent for the gym's configured day-pass price.
    const paymentIntentParams: Stripe.PaymentIntentCreateParams = {
      amount,
      currency: 'gbp',
      customer: stripeCustomerId,
      metadata: {
        user_id: sanitizeMetadata(userId),
        class_id: sanitizeMetadata(classId),
        class_day: sanitizeMetadata(booked.class_day),
        class_time: sanitizeMetadata(booked.class_time),
        class_name: sanitizeMetadata(booked.class_name),
        class_date: booked.class_date,
        payment_type: 'day-pass',
        gym_id: sanitizeMetadata(gymId || ''),
      },
      automatic_payment_methods: cardAuthentication.automatic_payment_methods,
      payment_method_options: cardAuthentication.payment_method_options,
    };

    Object.assign(paymentIntentParams, paymentIntentShare(charge));

    const paymentIntent = await stripe.paymentIntents.create(paymentIntentParams);

    // Save payment record to database. gym_id is required: payments has a
    // NOT NULL gym_id on a freshly-provisioned database.
    const { error: paymentError } = await supabase.from('payments').insert({
      user_id: userId,
      gym_id: gymId,
      stripe_payment_intent_id: paymentIntent.id,
      stripe_customer_id: stripeCustomerId,
      amount,
      currency: 'gbp',
      status: 'pending',
      payment_type: 'day-pass',
      metadata: {
        class_id: classId,
        class_date: booked.class_date,
      },
    });
    // Nothing has been charged yet, so stop here rather than take the money.
    if (paymentError) throw paymentError;

    return res.status(200).json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
    });
  } catch (error) {
    console.error('Error creating payment intent:', error);
    await captureError(error, { endpoint: 'payments/create-payment-intent' });
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
