import { supabase } from '../lib/supabase';
import { authFetch } from '../lib/auth';

/**
 * Create a day-pass PaymentIntent for one class on one date, and return its
 * client secret. classId is the dated id from datedClassId. The server reads
 * the class details from the timetable, and refuses one that is full.
 */
export async function createDayPassPaymentIntent(params: {
  userId: string | undefined;
  classId: string;
  gymId?: string;
}): Promise<string> {
  const data = await authFetch<{ clientSecret: string }>(
    '/api/payments/create-payment-intent',
    {
      userId: params.userId,
      classId: params.classId,
      gymId: params.gymId,
    }
  );
  return data.clientSecret;
}

/**
 * Poll for the booking the Stripe webhook creates after a successful day-pass
 * payment. Resolves with the booking id, or throws after maxAttempts.
 */
export async function pollForBooking(
  userId: string,
  paymentIntentId: string,
  maxAttempts = 10
): Promise<string> {
  for (let i = 0; i < maxAttempts; i++) {
    const { data: payment } = await supabase
      .from('payments')
      .select('id')
      .eq('stripe_payment_intent_id', paymentIntentId)
      .eq('status', 'succeeded')
      .single();

    if (payment) {
      const { data: booking } = await supabase
        .from('bookings')
        .select('id')
        .eq('user_id', userId)
        .eq('payment_id', payment.id)
        .single();

      if (booking) {
        return booking.id;
      }
    }

    // Wait 1 second before next attempt
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  throw new Error('Booking creation timeout');
}
