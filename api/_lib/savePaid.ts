// Saves what someone has paid for. Every function throws if anything is not
// saved, so the webhook answers with an error and Stripe sends the event again.
// Each is safe to run more than once for the same payment.

import type Stripe from 'stripe';
import type { SupabaseClient } from '@supabase/supabase-js';

type Db = Pick<SupabaseClient, 'from'>;

/** The rows from a database call, or an error if it failed. */
export function saved<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw result.error;
  return result.data;
}

const MEMBER_STATUS: Record<string, string> = {
  active: 'active',
  trialing: 'trialing',
  past_due: 'past_due',
  unpaid: 'past_due',
  paused: 'past_due',
  incomplete: 'incomplete',
  incomplete_expired: 'cancelled',
  canceled: 'cancelled',
};

// The billing period lives on the subscription item in this Stripe API version.
function periodDate(subscription: Stripe.Subscription, edge: 'start' | 'end'): string | null {
  const seconds = subscription.items?.data?.[0]?.[`current_period_${edge}`];
  return seconds ? new Date(seconds * 1000).toISOString() : null;
}

export const subscriptionPeriodEnd = (subscription: Stripe.Subscription) => periodDate(subscription, 'end');

/** A member's subscription as we store it, from what Stripe says now. */
export function memberSubscriptionFields(subscription: Stripe.Subscription) {
  return {
    status: MEMBER_STATUS[subscription.status] ?? 'incomplete',
    current_period_start: periodDate(subscription, 'start'),
    current_period_end: periodDate(subscription, 'end'),
    cancel_at_period_end: subscription.cancel_at_period_end,
  };
}

/**
 * Save a paid day pass and its booking. 'already-booked' means the person paid
 * but already had another booking for that class, so someone should look at it.
 */
export async function saveDayPass(
  db: Db,
  paymentIntent: Stripe.PaymentIntent,
): Promise<'booked' | 'already-saved' | 'already-booked'> {
  const details = paymentIntent.metadata;
  const customer = typeof paymentIntent.customer === 'string' ? paymentIntent.customer : paymentIntent.customer?.id;
  if (!details.user_id || !details.gym_id || !details.class_id || !customer) {
    throw new Error(`Day pass payment ${paymentIntent.id} is missing its person, gym or class`);
  }

  // The payment is normally here already, waiting. If not, this adds it.
  const payment = saved(await db
    .from('payments')
    .upsert(
      {
        stripe_payment_intent_id: paymentIntent.id,
        stripe_customer_id: customer,
        user_id: details.user_id,
        gym_id: details.gym_id,
        amount: paymentIntent.amount,
        currency: paymentIntent.currency,
        status: 'succeeded',
        payment_type: 'day-pass',
      },
      { onConflict: 'stripe_payment_intent_id' },
    )
    .select('id')
    .single());
  if (!payment) throw new Error(`Day pass payment ${paymentIntent.id} was not saved`);

  // Found whatever its status, so a retry never brings back a cancelled booking.
  const existing = saved(await db.from('bookings').select('id').eq('payment_id', payment.id).limit(1));
  if (existing?.length) return 'already-saved';

  const { error } = await db.from('bookings').insert({
    user_id: details.user_id,
    gym_id: details.gym_id,
    class_id: details.class_id,
    class_day: details.class_day,
    class_time: details.class_time,
    class_name: details.class_name,
    class_date: details.class_date || null,
    booking_type: 'day-pass',
    status: 'confirmed',
    payment_id: payment.id,
  });
  // 23505: they already hold a place in this class. Trying again cannot help.
  if (error?.code === '23505') return 'already-booked';
  if (error) throw error;
  return 'booked';
}

/** Save a membership someone has just paid for at a gym. */
export async function saveMembership(
  db: Db,
  session: Pick<Stripe.Checkout.Session, 'id' | 'metadata' | 'customer'>,
  subscription: Stripe.Subscription,
): Promise<void> {
  const { user_id: userId, gym_id: gymId, membership_id: membershipId } = session.metadata ?? {};
  if (!userId || !gymId) throw new Error(`Membership checkout ${session.id} is missing its member or gym`);

  saved(await db.from('member_subscriptions').upsert(
    {
      gym_id: gymId,
      user_id: userId,
      membership_id: membershipId || null,
      stripe_subscription_id: subscription.id,
      stripe_customer_id: typeof session.customer === 'string' ? session.customer : session.customer?.id ?? null,
      ...memberSubscriptionFields(subscription),
    },
    { onConflict: 'stripe_subscription_id' },
  ));

  saved(await db.from('profiles').update({ membership_type: 'member' }).eq('id', userId));
}
