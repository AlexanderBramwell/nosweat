// =============================================================================
// Stripe Webhook Handler - Central Payment Event Router
//
// ARCHITECTURE: This is the server-side counterpart to the frontend payment
// flows. Stripe sends events here after payments succeed/fail, and this handler
// updates the database accordingly. It's a Vercel serverless function, so it
// scales automatically and runs independently of the frontend.
//
// SECURITY: Two layers of protection:
//   1. assertMethod() - rejects non-POST requests
//   2. stripe.webhooks.constructEvent() - verifies the request signature using
//      STRIPE_WEBHOOK_SECRET. This proves the request came from Stripe, not an
//      attacker. Raw body parsing (bodyParser: false) is required because
//      signature verification needs the exact bytes Stripe sent.
//
// EVENT TYPES HANDLED (full payment lifecycle):
//   - payment_intent.succeeded - Day pass, or a service booking when that is the type
//   - payment_intent.payment_failed - Day pass payments
//   - invoice.payment_failed - A membership or platform invoice failed
//   - setup_intent.succeeded          - Starts a free trial (card saved, not charged)
//   - checkout.session.completed      - Subscriptions (gym memberships + platform)
//   - customer.subscription.updated/deleted - Subscription lifecycle changes
//   - account.updated                 - Stripe Connect onboarding status
//
// DESIGN CHOICE: All class details (day, time, name, coach) are stored in
// payment metadata when the intent is created, so this webhook handler is
// self-contained - it doesn't need to look up class data from the database.
// =============================================================================

import type { VercelRequest, VercelResponse } from '@vercel/node';
import Stripe from 'stripe';
import { stripe } from '../../stripe.js';
import { supabase } from '../../supabase.js';
import { assertMethod } from '../../auth.js';
import { captureError } from '../../sentry.js';
import { planStripeEvent, type StripeEventLike } from '../../stripeWebhookPlan.js';
import { serviceRefundCreateParams } from '../../serviceRefund.js';
import { reverseSplitPayout, settleSplitPayout } from '../../serviceSplitTransfers.js';
import { sendServiceBookingMail } from '../../serviceBookingMail.js';
import { startTrial } from '../../memberTrial.js';
import { memberSubscriptionFields, saveDayPass, saved, saveMembership, subscriptionPeriodEnd } from '../../savePaid.js';
import { buffer } from 'micro';

// The catch-all function disables body parsing so this handler can read the
// raw request body for Stripe signature verification. Without that, the
// signature check fails because the body gets parsed and re-serialized.

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'POST')) return;

  try {
    const buf = await buffer(req);
    const sig = req.headers['stripe-signature'];

    if (!sig) {
      return res.status(400).json({ error: 'Missing stripe signature' });
    }

    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(buf, sig, process.env.STRIPE_WEBHOOK_SECRET!);
    } catch (err) {
      console.error('Webhook signature verification failed:', err);
      return res.status(400).json({ error: 'Webhook signature verification failed' });
    }

    // A replayed event is already stored, so it does nothing a second time.
    const { data: seen, error: seenError } = await supabase
      .from('stripe_webhook_events')
      .select('event_id')
      .eq('event_id', event.id)
      .maybeSingle();

    if (seenError) throw seenError;

    const processed = new Set<string>();
    if (seen?.event_id) processed.add(seen.event_id);
    const plan = planStripeEvent(event as StripeEventLike, processed);
    if (plan.action === 'duplicate') {
      return res.status(200).json({ received: true });
    }

    // Central event router - handles the full payment lifecycle:
    // - Day pass payments (payment_intent.succeeded/failed)
    // - Service bookings (payment_intent.succeeded with payment_type service-booking)
    // - Failed invoices (invoice.payment_failed)
    // - Trial signups (setup_intent.succeeded) - card saved but not charged
    // - Platform & gym subscriptions (checkout.session.completed, subscription updates)
    // - Stripe Connect onboarding status (account.updated)
    if (plan.action === 'day-pass') {
      await handlePaymentIntentSucceeded(event.data.object as Stripe.PaymentIntent);
    } else if (plan.action === 'service-booking') {
      await handleServicePaymentSucceeded(event.data.object as Stripe.PaymentIntent);
    } else if (plan.action === 'invoice-payment-failed') {
      await handleInvoicePaymentFailed(plan.subscriptionId);
    } else {
    switch (event.type) {
      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        await handlePaymentIntentFailed(paymentIntent);
        break;
      }

      case 'setup_intent.succeeded': {
        const setupIntent = event.data.object as Stripe.SetupIntent;
        const trial = await startTrial(supabase, setupIntent, new Date(event.created * 1000));
        console.log(`Setup intent ${setupIntent.id}: ${trial}`);
        break;
      }

      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session;
        await handleCheckoutSessionCompleted(session);
        break;
      }

      case 'account.updated': {
        const account = event.data.object as Stripe.Account;
        await handleAccountUpdated(account);
        break;
      }

      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionUpdated(subscription);
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        await handleSubscriptionDeleted(subscription);
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
    }
    }

    const { error: recordError } = await supabase.from('stripe_webhook_events').insert({
      event_id: event.id,
      event_type: event.type,
    });
    if (recordError && recordError.code !== '23505') throw recordError;

    return res.status(200).json({ received: true });
  } catch (error) {
    console.error('Webhook error:', error);
    await captureError(error, { endpoint: 'webhooks/stripe' });
    return res.status(500).json({
      error: 'Webhook handler failed',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}

// A day pass has been paid for. saveDayPass throws if it is not saved, so Stripe
// tries again. All the class details are in the payment's metadata.
async function handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent) {
  const result = await saveDayPass(supabase, paymentIntent);
  if (result === 'already-booked') {
    const problem = new Error(`Day pass ${paymentIntent.id} was paid for, but the person already had a place in that class`);
    console.error(problem.message);
    await captureError(problem, { endpoint: 'webhooks/stripe', step: 'day-pass-already-booked' });
    return;
  }
  console.log(`Day pass ${paymentIntent.id}: ${result}`);
}

// A PT or massage payment must not create a day-pass booking. The booking
// row is held before payment and already carries this payment intent.
// Only this webhook marks it paid and confirms it.
async function handleServicePaymentSucceeded(paymentIntent: Stripe.PaymentIntent) {
  const bookingId = paymentIntent.metadata?.booking_id;
  let query = supabase
    .from('service_bookings')
    .select('id, status, payment_status, payment_intent_id, member_id, coach_id, booking_date, start_time, end_time, payout_mode, coach_stripe_account_id, gym_stripe_account_id, coach_amount_pence, gym_amount_pence, coach_transfer_id, gym_transfer_id');

  query = bookingId
    ? query.eq('id', bookingId)
    : query.eq('payment_intent_id', paymentIntent.id);

  const { data: booking, error: lookupError } = await query.maybeSingle();

  if (lookupError) {
    console.error(`Service booking lookup failed for ${paymentIntent.id}: ${lookupError.message}`);
    await captureError(lookupError, { endpoint: 'webhooks/stripe', step: 'service-booking-paid' });
    throw lookupError;
  }

  if (!booking) {
    throw new Error(`No service booking for payment intent ${paymentIntent.id}`);
  }

  if (booking.status === 'cancelled') {
    try {
      await reverseSplitPayout(booking);
      await stripe.refunds.create(serviceRefundCreateParams(paymentIntent.id, booking.payout_mode));
    } catch (refundError) {
      console.error(`Could not refund a cancelled service hold for ${paymentIntent.id}`);
      await captureError(refundError, { endpoint: 'webhooks/stripe', step: 'service-booking-refund-cancelled' });
      throw refundError;
    }
    return;
  }

  await settleSplitPayout(booking, paymentIntent);

  const { data, error } = await supabase
    .from('service_bookings')
    .update({
      payment_status: 'paid',
      amount_paid: paymentIntent.amount_received || paymentIntent.amount,
      payment_intent_id: paymentIntent.id,
      status: booking.status === 'pending' ? 'confirmed' : booking.status,
      updated_at: new Date().toISOString(),
    })
    .eq('id', booking.id)
    .select('id');

  if (error) {
    console.error(`Service booking update failed for ${paymentIntent.id}: ${error.message}`);
    await captureError(error, { endpoint: 'webhooks/stripe', step: 'service-booking-paid' });
    throw error;
  }

  if (!data || data.length === 0) {
    throw new Error(`No service booking for payment intent ${paymentIntent.id}`);
  }

  try {
    await sendServiceBookingMail('confirmed', booking);
  } catch (mailError) {
    console.error('Could not send the confirmation email:', mailError);
  }
}

async function handleInvoicePaymentFailed(subscriptionId: string | null) {
  if (!subscriptionId) return;

  const { error: memberError } = await supabase
    .from('member_subscriptions')
    .update({ status: 'past_due' })
    .eq('stripe_subscription_id', subscriptionId);

  if (memberError) throw memberError;

  const { error: gymError } = await supabase
    .from('gyms')
    .update({ subscription_status: 'past_due' })
    .eq('stripe_subscription_id', subscriptionId);

  if (gymError) throw gymError;
}

async function handlePaymentIntentFailed(paymentIntent: Stripe.PaymentIntent) {
  saved(await supabase
    .from('payments')
    .update({ status: 'failed' })
    .eq('stripe_payment_intent_id', paymentIntent.id));
}

// TWO-SIDED MARKETPLACE: This handler processes subscriptions for both sides:
//   1. Gym memberships (payment_type: 'gym-membership') - a member subscribing
//      to a gym. Payment flows through Stripe Connect to the gym's account.
//   2. Platform subscriptions - a gym owner subscribing to noSweat's SaaS.
//      Payment goes directly to the platform's Stripe account.
// The payment_type metadata (set during checkout creation) determines which path.
async function handleCheckoutSessionCompleted(session: Stripe.Checkout.Session) {
  try {
    const userId = session.metadata?.user_id;
    const subscriptionId = session.subscription as string | null;
    const paymentType = session.metadata?.payment_type;

    if (!userId || !subscriptionId) {
      console.log('Checkout session completed without user_id or subscription — skipping');
      return;
    }

    // Handle gym membership subscriptions (destination charge on the platform
    // account, with funds routed to the gym's connected account).
    if (paymentType === 'gym-membership') {
      // Read it from Stripe now, so the renewal date shows right away and a late
      // retry saves the current status.
      await saveMembership(supabase, session, await stripe.subscriptions.retrieve(subscriptionId));
      console.log(`Membership subscription ${subscriptionId} saved`);
      return;
    }

    // Handle platform subscriptions (gym owners subscribing to noSweat)
    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const priceId = subscription.items.data[0]?.price?.id;

    // The platform subscription belongs to the gym the owner runs. Record it on
    // the gym and convert it out of its trial. The previous code wrote these
    // fields to `profiles`, where the columns do not exist, so the update
    // silently failed and the subscription was never recorded anywhere.
    const { error: gymUpdateError } = await supabase
      .from('gyms')
      .update({
        stripe_subscription_id: subscriptionId,
        stripe_price_id: priceId || null,
        subscription_status: subscription.status,
        subscription_cancel_at_period_end: subscription.cancel_at_period_end,
        subscription_current_period_end: subscriptionPeriodEnd(subscription),
        trial_status: 'converted',
      })
      .eq('owner_id', userId);

    if (gymUpdateError) throw gymUpdateError;

    // Ensure stripe customer record exists
    const customerId = session.customer as string;
    if (customerId) {
      const existing = saved(await supabase
        .from('stripe_customers')
        .select('id')
        .eq('user_id', userId)
        .limit(1));

      if (!existing?.length) {
        saved(await supabase.from('stripe_customers').insert({
          user_id: userId,
          stripe_customer_id: customerId,
        }));
      }
    }

    console.log(`Platform subscription completed for user ${userId}, subscription ${subscriptionId}`);
  } catch (error) {
    console.error('Error handling checkout.session.completed:', error);
    throw error;
  }
}

// STRIPE CONNECT ONBOARDING: Tracks whether a gym has completed Stripe's KYC
// verification. Status progression: onboarding -> restricted -> active.
// A gym can only receive payments once charges_enabled && payouts_enabled are
// both true. Until then, payments fall back to the platform's direct account
// (see create-payment-intent.ts for the fallback logic).
async function handleAccountUpdated(account: Stripe.Account) {
  try {
    const providerUserId = account.metadata?.provider_user_id;
    if (providerUserId) {
      let providerStatus = 'onboarding';
      if (account.charges_enabled && account.payouts_enabled) {
        providerStatus = 'active';
      } else if (account.details_submitted) {
        providerStatus = 'restricted';
      }
      await supabase
        .from('provider_payouts')
        .update({
          stripe_account_status: providerStatus,
          stripe_onboarding_complete: providerStatus === 'active',
          updated_at: new Date().toISOString(),
        })
        .eq('coach_id', providerUserId);
      console.log(`Connect account ${account.id} updated for provider ${providerUserId} — status: ${providerStatus}`);
      return;
    }

    if (!account.metadata?.gym_id) {
      const { data: provider } = await supabase
        .from('provider_payouts')
        .select('coach_id')
        .eq('stripe_account_id', account.id)
        .maybeSingle();
      if (provider) {
        let providerStatus = 'onboarding';
        if (account.charges_enabled && account.payouts_enabled) {
          providerStatus = 'active';
        } else if (account.details_submitted) {
          providerStatus = 'restricted';
        }
        await supabase
          .from('provider_payouts')
          .update({
            stripe_account_status: providerStatus,
            stripe_onboarding_complete: providerStatus === 'active',
            updated_at: new Date().toISOString(),
          })
          .eq('coach_id', provider.coach_id);
        console.log(`Connect account ${account.id} updated for provider ${provider.coach_id} — status: ${providerStatus}`);
        return;
      }
    }

    const gymId = account.metadata?.gym_id;
    if (!gymId) {
      // Find gym by stripe_account_id
      const { data: gym } = await supabase
        .from('gyms')
        .select('id')
        .eq('stripe_account_id', account.id)
        .single();

      if (!gym) {
        console.log(`No gym found for Connect account ${account.id}`);
        return;
      }

      let status = 'onboarding';
      if (account.charges_enabled && account.payouts_enabled) {
        status = 'active';
      } else if (account.details_submitted) {
        status = 'restricted';
      }

      await supabase
        .from('gyms')
        .update({
          stripe_account_status: status,
          stripe_onboarding_complete: status === 'active',
        })
        .eq('id', gym.id);

      console.log(`Connect account ${account.id} updated — status: ${status}`);
      return;
    }

    let status = 'onboarding';
    if (account.charges_enabled && account.payouts_enabled) {
      status = 'active';
    } else if (account.details_submitted) {
      status = 'restricted';
    }

    await supabase
      .from('gyms')
      .update({
        stripe_account_status: status,
        stripe_onboarding_complete: status === 'active',
      })
      .eq('id', gymId);

    console.log(`Connect account for gym ${gymId} updated — status: ${status}`);
  } catch (error) {
    console.error('Error handling account.updated:', error);
    throw error;
  }
}

async function handleSubscriptionUpdated(subscription: Stripe.Subscription) {
  // A gym owner paying NoSweat: keep the billing panel's status and "access
  // until" date up to date.
  const gyms = saved(await supabase
    .from('gyms')
    .update({
      subscription_status: subscription.status,
      subscription_cancel_at_period_end: subscription.cancel_at_period_end,
      subscription_current_period_end: subscriptionPeriodEnd(subscription),
    })
    .eq('stripe_subscription_id', subscription.id)
    .select('id'));
  if (gyms?.length) return;

  // Otherwise a member paying a gym. Nothing is found if this arrives before the
  // checkout event, which then saves the current status itself.
  saved(await supabase
    .from('member_subscriptions')
    .update(memberSubscriptionFields(subscription))
    .eq('stripe_subscription_id', subscription.id));
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  // A gym owner's subscription has ended (after a cancellation or a failed
  // renewal). The gym goes back to expired, so the upgrade prompts return.
  const gyms = saved(await supabase
    .from('gyms')
    .update({
      subscription_status: 'canceled',
      subscription_cancel_at_period_end: false,
      trial_status: 'expired',
    })
    .eq('stripe_subscription_id', subscription.id)
    .select('id'));
  if (gyms?.length) return;

  saved(await supabase
    .from('member_subscriptions')
    .update({ status: 'cancelled' })
    .eq('stripe_subscription_id', subscription.id));
}
