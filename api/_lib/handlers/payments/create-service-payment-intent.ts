import type { VercelRequest, VercelResponse } from '@vercel/node';
import Stripe from 'stripe';
import { stripe } from '../../stripe.js';
import { supabase } from '../../supabase.js';
import { verifyAuth, assertMethod } from '../../auth.js';
import { sanitizeMetadata, getOrCreateStripeCustomer } from '../../stripe-helpers.js';
import { checkRateLimit } from '../../rateLimit.js';
import { captureError } from '../../sentry.js';
import { ConnectNotReadyError } from '../../connectCharge.js';
import { cardAuthentication } from '../../cardAuthentication.js';
import { paymentIntentPayout, planServicePayout } from '../../servicePayout.js';
import {
  bookingMatchesService,
  holdExpired,
  refundEligibleUntil,
} from '../../serviceBookingHold.js';
import { endTimeFromStart, serviceDurationMinutes, servicePricePence } from '../../servicePrice.js';
import { freeSlotsForDate } from '../../serviceSlots.js';
import { sendServiceBookingMail } from '../../serviceBookingMail.js';

async function releaseStaleHolds(coachId: string): Promise<void> {
  const { data: holds } = await supabase
    .from('service_bookings')
    .select('id, created_at, payment_intent_id, payment_status, status')
    .eq('coach_id', coachId)
    .eq('status', 'pending')
    .eq('payment_status', 'pending');

  const stale = (holds || []).filter(
    (row) => row.payment_intent_id && holdExpired(row.created_at),
  );
  for (const row of stale) {
    if (row.payment_intent_id) {
      try {
        await stripe.paymentIntents.cancel(row.payment_intent_id);
      } catch {
        // The intent may already have succeeded or been cancelled.
      }
    }
    await supabase
      .from('service_bookings')
      .update({ status: 'cancelled', updated_at: new Date().toISOString() })
      .eq('id', row.id)
      .eq('status', 'pending')
      .eq('payment_status', 'pending');
  }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'POST')) return;

  try {
    const {
      serviceId,
      coachId,
      memberId,
      bookingDate,
      startTime,
      endTime,
      notes
    } = req.body;

    if (!serviceId || !coachId || !memberId || !bookingDate || !startTime || !endTime) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    const user = await verifyAuth(req, res);
    if (!user) return;

    if (user.id !== memberId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!(await checkRateLimit(`service-payment:${memberId}`, 10, 60))) {
      return res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
    }

    const { data: member } = await supabase
      .from('profiles')
      .select('gym_id')
      .eq('id', memberId)
      .maybeSingle();

    const { data: service, error: serviceError } = await supabase
      .from('coach_services')
      .select(`
        *,
        profiles!coach_id (full_name, email)
      `)
      .eq('id', serviceId)
      .single();

    if (serviceError || !service) {
      return res.status(404).json({ error: 'Service not found' });
    }

    if (!service.is_active) {
      return res.status(400).json({ error: 'Service is not currently active' });
    }

    const mismatch = bookingMatchesService({
      serviceCoachId: service.coach_id,
      serviceGymId: service.gym_id,
      requestedCoachId: coachId,
      memberGymId: member?.gym_id ?? null,
    });
    if (mismatch) {
      return res.status(400).json({ error: mismatch });
    }

    const { data: feature } = await supabase
      .from('gym_features')
      .select('enabled')
      .eq('gym_id', service.gym_id)
      .eq('feature_key', 'service_booking')
      .maybeSingle();

    if (!feature?.enabled) {
      return res.status(400).json({ error: 'Service booking is not enabled for this gym.' });
    }

    await releaseStaleHolds(coachId);

    const durationMinutes = serviceDurationMinutes(service.duration_minutes);
    const sessionEndTime = endTimeFromStart(startTime, durationMinutes);

    const [{ data: hours }, { data: daysOff }, { data: busy }] = await Promise.all([
      supabase
        .from('coach_availability')
        .select('weekday, start_time, end_time')
        .eq('coach_id', coachId),
      supabase
        .from('coach_days_off')
        .select('off_date')
        .eq('coach_id', coachId)
        .eq('off_date', bookingDate),
      supabase
        .from('service_bookings')
        .select('booking_date, start_time, end_time')
        .eq('coach_id', coachId)
        .eq('booking_date', bookingDate)
        .in('status', ['pending', 'confirmed']),
    ]);

    const free = freeSlotsForDate({
      date: bookingDate,
      durationMinutes,
      hours: (hours || []).map((row) => ({
        weekday: row.weekday,
        startTime: String(row.start_time).slice(0, 5),
        endTime: String(row.end_time).slice(0, 5),
      })),
      daysOff: (daysOff || []).map((row) => row.off_date),
      busy: (busy || []).map((row) => ({
        bookingDate: row.booking_date,
        startTime: String(row.start_time).slice(0, 5),
        endTime: String(row.end_time).slice(0, 5),
      })),
    });

    if (!free.includes(String(startTime).slice(0, 5))) {
      return res.status(409).json({ error: 'That time is no longer free. Please choose another slot.' });
    }

    const refundUntil = refundEligibleUntil(bookingDate, startTime);
    const bookingNotes = typeof notes === 'string' && notes.trim() ? notes.trim().slice(0, 2000) : null;

    const { data: booking, error: bookingError } = await supabase
      .from('service_bookings')
      .insert({
        service_id: serviceId,
        coach_id: coachId,
        member_id: memberId,
        gym_id: service.gym_id,
        booking_date: bookingDate,
        start_time: startTime,
        end_time: sessionEndTime,
        notes: bookingNotes,
        status: 'pending',
        payment_status: 'pending',
        refund_eligible_until: refundUntil.toISOString(),
      })
      .select('id')
      .single();

    if (bookingError || !booking) {
      console.error('Error holding service booking:', bookingError);
      return res.status(500).json({ error: 'Could not hold this booking. Please try again.' });
    }

    const bookingDetails = {
      bookingId: booking.id,
      serviceId,
      coachId,
      memberId,
      bookingDate,
      startTime,
      endTime: sessionEndTime,
      notes: bookingNotes || undefined,
      coachName: service.profiles?.full_name,
      serviceType: service.service_type,
      hourlyRate: service.hourly_rate,
    };

    try {
      await sendServiceBookingMail('held', {
        member_id: memberId,
        coach_id: coachId,
        booking_date: bookingDate,
        start_time: startTime,
        end_time: sessionEndTime,
      });
    } catch (mailError) {
      console.error('Could not send the booking email:', mailError);
    }

    if (!service.hourly_rate || service.hourly_rate <= 0) {
      return res.status(200).json({
        bookingId: booking.id,
        requiresPayment: false,
        refundEligibleUntil: refundUntil.toISOString(),
        bookingDetails,
      });
    }

    const amountInPence = servicePricePence(service.hourly_rate, durationMinutes);

    const { data: gym } = await supabase
      .from('gyms')
      .select('stripe_account_id, stripe_onboarding_complete, platform_fee_percent')
      .eq('id', service.gym_id)
      .single();

    const { data: provider } = await supabase
      .from('provider_payouts')
      .select('coach_id, gym_id, payout_mode, gym_split_percent, stripe_account_id, stripe_account_status, stripe_onboarding_complete')
      .eq('coach_id', coachId)
      .maybeSingle();

    let plan;
    try {
      plan = planServicePayout(gym, provider, amountInPence);
    } catch (error) {
      await supabase
        .from('service_bookings')
        .update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('id', booking.id);
      if (error instanceof ConnectNotReadyError) {
        return res.status(400).json({ error: error.message });
      }
      throw error;
    }

    const stripeCustomerId = await getOrCreateStripeCustomer(memberId, user.email);

    const paymentIntentParams: Stripe.PaymentIntentCreateParams = {
      amount: amountInPence,
      currency: 'gbp',
      customer: stripeCustomerId,
      metadata: {
        user_id: sanitizeMetadata(memberId),
        booking_id: sanitizeMetadata(booking.id),
        service_id: sanitizeMetadata(serviceId),
        coach_id: sanitizeMetadata(coachId),
        booking_date: sanitizeMetadata(bookingDate),
        start_time: sanitizeMetadata(startTime),
        end_time: sanitizeMetadata(sessionEndTime),
        service_type: sanitizeMetadata(service.service_type),
        coach_name: sanitizeMetadata(service.profiles?.full_name || ''),
        payment_type: 'service-booking',
        payout_mode: sanitizeMetadata(plan.mode),
      },
      automatic_payment_methods: cardAuthentication.automatic_payment_methods,
      payment_method_options: cardAuthentication.payment_method_options,
    };

    Object.assign(paymentIntentParams, paymentIntentPayout(plan));
    if (plan.charge === 'separate') {
      paymentIntentParams.transfer_group = booking.id;
    }

    const { error: payoutError } = await supabase
      .from('service_bookings')
      .update({
        payout_mode: plan.mode,
        coach_stripe_account_id: plan.coachAccountId,
        gym_stripe_account_id: plan.gymAccountId,
        coach_amount_pence: plan.coachAmount,
        gym_amount_pence: plan.gymAmount,
        updated_at: new Date().toISOString(),
      })
      .eq('id', booking.id);
    if (payoutError) throw payoutError;

    let paymentIntent: Stripe.PaymentIntent;
    try {
      paymentIntent = await stripe.paymentIntents.create(paymentIntentParams);
    } catch (error) {
      await supabase
        .from('service_bookings')
        .update({ status: 'cancelled', updated_at: new Date().toISOString() })
        .eq('id', booking.id);
      throw error;
    }

    const { error: linkError } = await supabase
      .from('service_bookings')
      .update({
        payment_intent_id: paymentIntent.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', booking.id);

    if (linkError) {
      console.error('Error linking payment to held booking:', linkError);
      await captureError(linkError, { endpoint: 'payments/create-service-payment-intent', step: 'link-hold' });
    }

    return res.status(200).json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      bookingId: booking.id,
      requiresPayment: true,
      amount: amountInPence,
      refundEligibleUntil: refundUntil.toISOString(),
      bookingDetails,
    });
  } catch (error) {
    console.error('Error creating service payment intent:', error);
    await captureError(error, { endpoint: 'payments/create-service-payment-intent' });
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
