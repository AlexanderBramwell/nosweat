// Split service payments are charged on the platform, then transferred to
// the coach and the gym. The webhook may run more than once, so each
// transfer uses an idempotency key and the booking stores the transfer id.

import type Stripe from 'stripe';
import { stripe } from './stripe.js';
import { supabase } from './supabase.js';

export interface SplitBooking {
  id: string;
  payout_mode?: string | null;
  coach_stripe_account_id?: string | null;
  gym_stripe_account_id?: string | null;
  coach_amount_pence?: number | null;
  gym_amount_pence?: number | null;
  coach_transfer_id?: string | null;
  gym_transfer_id?: string | null;
}

async function chargeId(paymentIntent: Stripe.PaymentIntent): Promise<string> {
  const fromEvent = chargeIdFrom(paymentIntent);
  if (fromEvent) return fromEvent;
  const fresh = await stripe.paymentIntents.retrieve(paymentIntent.id);
  const fromRetrieve = chargeIdFrom(fresh);
  if (fromRetrieve) return fromRetrieve;
  throw new Error(`Split payout needs the charge for ${paymentIntent.id}`);
}

function chargeIdFrom(paymentIntent: Stripe.PaymentIntent): string | null {
  const charge = paymentIntent.latest_charge;
  if (typeof charge === 'string' && charge) return charge;
  if (charge && typeof charge === 'object' && charge.id) return charge.id;
  return null;
}

async function transferShare(
  booking: SplitBooking,
  paymentIntent: Stripe.PaymentIntent,
  share: 'coach' | 'gym',
): Promise<string | null> {
  const amount = share === 'coach' ? booking.coach_amount_pence || 0 : booking.gym_amount_pence || 0;
  const destination = share === 'coach' ? booking.coach_stripe_account_id : booking.gym_stripe_account_id;
  const existing = share === 'coach' ? booking.coach_transfer_id : booking.gym_transfer_id;
  if (existing) return existing;
  if (amount <= 0) return null;
  if (!destination) throw new Error(`Split payout is missing the ${share} Stripe account`);

  const transfer = await stripe.transfers.create({
    amount,
    currency: paymentIntent.currency || 'gbp',
    destination,
    source_transaction: await chargeId(paymentIntent),
    transfer_group: booking.id,
    metadata: {
      booking_id: booking.id,
      payment_intent_id: paymentIntent.id,
      share,
    },
  }, {
    idempotencyKey: `service-split-${share}-${booking.id}`,
  });

  const column = share === 'coach' ? 'coach_transfer_id' : 'gym_transfer_id';
  const { error } = await supabase
    .from('service_bookings')
    .update({ [column]: transfer.id, updated_at: new Date().toISOString() })
    .eq('id', booking.id);
  if (error) throw error;
  return transfer.id;
}

export async function settleSplitPayout(
  booking: SplitBooking,
  paymentIntent: Stripe.PaymentIntent,
): Promise<void> {
  if (booking.payout_mode !== 'split') return;
  await transferShare(booking, paymentIntent, 'coach');
  await transferShare(booking, paymentIntent, 'gym');
}

export async function reverseSplitPayout(booking: SplitBooking): Promise<void> {
  for (const transferId of [booking.coach_transfer_id, booking.gym_transfer_id]) {
    if (!transferId) continue;
    const transfer = await stripe.transfers.retrieve(transferId);
    if (transfer.reversed) continue;
    await stripe.transfers.createReversal(transferId, {}, {
      idempotencyKey: `service-split-reverse-${transferId}`,
    });
  }
}
