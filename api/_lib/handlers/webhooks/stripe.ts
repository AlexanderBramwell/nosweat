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
//   - setup_intent.succeeded/failed   - Trial signups (card saved, not charged)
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
    // - Trial signups (setup_intent.succeeded/failed) - card saved but not charged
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
        await handleSetupIntentSucceeded(setupIntent);
        break;
      }

      case 'setup_intent.setup_failed': {
        const setupIntent = event.data.object as Stripe.SetupIntent;
        await handleSetupIntentFailed(setupIntent);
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

// Day pass payment succeeded - update the payment record and create a confirmed
// booking. All the class details were stored in payment metadata when the intent
// was created, so the webhook is self-contained and doesn't need extra DB lookups.
async function handlePaymentIntentSucceeded(paymentIntent: Stripe.PaymentIntent) {
  try {
    const userId = paymentIntent.metadata.user_id;
    const classId = paymentIntent.metadata.class_id;

    // Update payment status and grab its id so we can link the booking to it.
    // The frontend (pollForBooking) matches the new booking by payment_id, so
    // this link is required for the confirmation screen to ever appear.
    const { data: payment } = await supabase
      .from('payments')
      .update({ status: 'succeeded' })
      .eq('stripe_payment_intent_id', paymentIntent.id)
      .select('id')
      .single();

    // Create booking. gym_id is carried in the payment metadata and is required:
    // bookings has a NOT NULL gym_id on a freshly-provisioned database.
    const { error: bookingError } = await supabase.from('bookings').insert({
      user_id: userId,
      gym_id: paymentIntent.metadata.gym_id || null,
      class_id: classId,
      class_day: paymentIntent.metadata.class_day,
      class_time: paymentIntent.metadata.class_time,
      class_name: paymentIntent.metadata.class_name,
      coach_name: paymentIntent.metadata.coach_name || null,
      booking_type: 'day-pass',
      status: 'confirmed',
      payment_id: payment?.id ?? null,
    });

    // Don't fake success: a swallowed insert error means the customer paid but
    // has no booking, and the frontend poll will time out. Surface it instead of
    // logging "booking created" unconditionally. We don't rethrow (a duplicate of
    // an existing active booking is effectively idempotent, and rethrowing would
    // trigger endless Stripe webhook retries).
    if (bookingError) {
      console.error(
        `Booking insert failed for user ${userId}, payment intent ${paymentIntent.id}: ${bookingError.message}`
      );
      await captureError(bookingError, { endpoint: 'webhooks/stripe', step: 'create-booking' });
      return;
    }

    console.log(`Payment succeeded and booking created for user ${userId}`);
  } catch (error) {
    console.error('Error handling payment_intent.succeeded:', error);
    throw error;
  }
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
  try {
    // Update payment status
    await supabase
      .from('payments')
      .update({ status: 'failed' })
      .eq('stripe_payment_intent_id', paymentIntent.id);

    console.log(`Payment failed for payment intent ${paymentIntent.id}`);
  } catch (error) {
    console.error('Error handling payment_intent.payment_failed:', error);
    throw error;
  }
}

// Trial signup completed - a SetupIntent saves the user's card without charging.
// We activate the trial membership and mark trial_used on their profile so they
// can't sign up for multiple free trials at the same gym.
async function handleSetupIntentSucceeded(setupIntent: Stripe.SetupIntent) {
  try {
    const userId = setupIntent.metadata?.user_id;

    // Update trial membership with payment method
    await supabase
      .from('trial_memberships')
      .update({
        stripe_payment_method_id: setupIntent.payment_method as string,
        status: 'active',
      })
      .eq('stripe_setup_intent_id', setupIntent.id);

    // Update user profile - set trial as used and membership type to trial
    await supabase
      .from('profiles')
      .update({
        trial_used: true,
        trial_started_at: new Date().toISOString(),
        membership_type: 'trial',
      })
      .eq('id', userId);

    console.log(`Trial setup succeeded for user ${userId}`);
  } catch (error) {
    console.error('Error handling setup_intent.succeeded:', error);
    throw error;
  }
}

// The current period end lives on the subscription item in this Stripe API
// version. Read the first item and return an ISO string, or null.
function subscriptionPeriodEnd(subscription: Stripe.Subscription): string | null {
  const item = subscription.items?.data?.[0] as { current_period_end?: number } | undefined;
  const ts = item?.current_period_end;
  return ts ? new Date(ts * 1000).toISOString() : null;
}

function subscriptionPeriodStart(subscription: Stripe.Subscription): string | null {
  const item = subscription.items?.data?.[0] as { current_period_start?: number } | undefined;
  const ts = item?.current_period_start;
  return ts ? new Date(ts * 1000).toISOString() : null;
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
      const gymId = session.metadata?.gym_id;
      const membershipId = session.metadata?.membership_id;

      // Pull the billing period so the member's renewal date shows right away,
      // rather than waiting for the first customer.subscription.updated event.
      const sub = await stripe.subscriptions.retrieve(subscriptionId);

      await supabase.from('member_subscriptions').insert({
        gym_id: gymId,
        user_id: userId,
        membership_id: membershipId,
        stripe_subscription_id: subscriptionId,
        stripe_customer_id: session.customer as string,
        status: sub.status === 'trialing' ? 'trialing' : 'active',
        current_period_start: subscriptionPeriodStart(sub),
        current_period_end: subscriptionPeriodEnd(sub),
      });

      // Update user profile membership type
      await supabase
        .from('profiles')
        .update({ membership_type: 'member' })
        .eq('id', userId);

      console.log(`Gym membership subscription created for user ${userId} at gym ${gymId}`);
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

    if (gymUpdateError) {
      console.error(
        `Failed to record platform subscription for owner ${userId}, subscription ${subscriptionId}: ${gymUpdateError.message}`
      );
      await captureError(gymUpdateError, { endpoint: 'webhooks/stripe', step: 'platform-subscription' });
      return;
    }

    // Ensure stripe customer record exists
    const customerId = session.customer as string;
    if (customerId) {
      const { data: existing } = await supabase
        .from('stripe_customers')
        .select('id')
        .eq('user_id', userId)
        .single();

      if (!existing) {
        await supabase.from('stripe_customers').insert({
          user_id: userId,
          stripe_customer_id: customerId,
        });
      }
    }

    console.log(`Platform subscription completed for user ${userId}, subscription ${subscriptionId}`);
  } catch (error) {
    console.error('Error handling checkout.session.completed:', error);
    throw error;
  }
}

async function handleSetupIntentFailed(setupIntent: Stripe.SetupIntent) {
  try {
    // Update trial membership status
    await supabase
      .from('trial_memberships')
      .update({ status: 'cancelled' })
      .eq('stripe_setup_intent_id', setupIntent.id);

    console.log(`Trial setup failed for setup intent ${setupIntent.id}`);
  } catch (error) {
    console.error('Error handling setup_intent.setup_failed:', error);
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
  try {
    // Platform subscription (gym owner paying noSweat): sync status, the
    // pending-cancellation flag and the period end so the billing panel can
    // show "access until <date>".
    const { data: gym } = await supabase
      .from('gyms')
      .select('id')
      .eq('stripe_subscription_id', subscription.id)
      .single();

    if (gym) {
      await supabase
        .from('gyms')
        .update({
          subscription_status: subscription.status,
          subscription_cancel_at_period_end: subscription.cancel_at_period_end,
          subscription_current_period_end: subscriptionPeriodEnd(subscription),
        })
        .eq('id', gym.id);

      console.log(
        `Platform subscription ${subscription.id} updated — status: ${subscription.status}, cancel_at_period_end: ${subscription.cancel_at_period_end}`
      );
      return;
    }

    // Otherwise it is a gym-membership subscription (member paying a gym).
    const { data: memberSub } = await supabase
      .from('member_subscriptions')
      .select('id')
      .eq('stripe_subscription_id', subscription.id)
      .single();

    if (!memberSub) {
      console.log(`No subscription found for ${subscription.id}`);
      return;
    }

    const statusMap: Record<string, string> = {
      active: 'active',
      past_due: 'past_due',
      canceled: 'cancelled',
      incomplete: 'incomplete',
      trialing: 'trialing',
      incomplete_expired: 'cancelled',
      unpaid: 'past_due',
    };

    await supabase
      .from('member_subscriptions')
      .update({
        status: statusMap[subscription.status] || subscription.status,
        current_period_start: subscriptionPeriodStart(subscription),
        current_period_end: subscriptionPeriodEnd(subscription),
        cancel_at_period_end: subscription.cancel_at_period_end,
      })
      .eq('stripe_subscription_id', subscription.id);

    console.log(`Member subscription ${subscription.id} updated - status: ${subscription.status}`);
  } catch (error) {
    console.error('Error handling customer.subscription.updated:', error);
    throw error;
  }
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
  try {
    // Platform subscription reaching its end (after a cancel-at-period-end, or a
    // failed renewal): the gym loses paid access and reverts to expired so the
    // trial/upgrade prompts come back.
    const { data: gym } = await supabase
      .from('gyms')
      .select('id')
      .eq('stripe_subscription_id', subscription.id)
      .single();

    if (gym) {
      await supabase
        .from('gyms')
        .update({
          subscription_status: 'canceled',
          subscription_cancel_at_period_end: false,
          trial_status: 'expired',
        })
        .eq('id', gym.id);

      console.log(`Platform subscription ${subscription.id} ended — gym ${gym.id} reverted to expired`);
      return;
    }

    await supabase
      .from('member_subscriptions')
      .update({ status: 'cancelled' })
      .eq('stripe_subscription_id', subscription.id);

    console.log(`Member subscription ${subscription.id} cancelled`);
  } catch (error) {
    console.error('Error handling customer.subscription.deleted:', error);
    throw error;
  }
}
