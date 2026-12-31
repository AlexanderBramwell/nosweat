import type { VercelRequest, VercelResponse } from '@vercel/node';
import Stripe from 'stripe';
import { stripe } from '../_lib/stripe.js';
import { supabase } from '../_lib/supabase.js';
import { verifyAuth, assertMethod } from '../_lib/auth.js';
import { sanitizeMetadata, getOrCreateStripeCustomer } from '../_lib/stripe-helpers.js';
import { checkRateLimit } from '../_lib/rateLimit.js';
import { captureError } from '../_lib/sentry.js';
import { ConnectNotReadyError, destinationCharge, paymentIntentShare } from '../_lib/connectCharge.js';
import { cardAuthentication } from '../_lib/cardAuthentication.js';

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

    // Verify auth token
    const user = await verifyAuth(req, res);
    if (!user) return;

    if (user.id !== memberId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (!(await checkRateLimit(`service-payment:${memberId}`, 10, 60))) {
      return res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
    }

    // Fetch the service to get the hourly rate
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

    if (!service.hourly_rate || service.hourly_rate <= 0) {
      return res.status(400).json({ error: 'Service does not have a valid rate set' });
    }

    // Calculate amount in pence (1 hour session = hourly rate)
    const amountInPence = Math.round(service.hourly_rate * 100);

    // Get or create Stripe customer
    const stripeCustomerId = await getOrCreateStripeCustomer(memberId, user.email);

    // Calculate refund eligible until (24 hours before booking start)
    const bookingDateTime = new Date(`${bookingDate}T${startTime}`);
    const refundEligibleUntil = new Date(bookingDateTime.getTime() - 24 * 60 * 60 * 1000);

    // Look up the gym's Connect account via the coach's gym. A missing gym,
    // or one that has not finished Connect, cannot be charged.
    const { data: gym } = service.gym_id
      ? await supabase
          .from('gyms')
          .select('stripe_account_id, stripe_onboarding_complete, platform_fee_percent')
          .eq('id', service.gym_id)
          .single()
      : { data: null };

    let charge;
    try {
      charge = destinationCharge(gym, amountInPence);
    } catch (error) {
      if (error instanceof ConnectNotReadyError) {
        return res.status(400).json({ error: error.message });
      }
      throw error;
    }

    // Create payment intent
    const paymentIntentParams: Stripe.PaymentIntentCreateParams = {
      amount: amountInPence,
      currency: 'gbp',
      customer: stripeCustomerId,
      metadata: {
        user_id: sanitizeMetadata(memberId),
        service_id: sanitizeMetadata(serviceId),
        coach_id: sanitizeMetadata(coachId),
        booking_date: sanitizeMetadata(bookingDate),
        start_time: sanitizeMetadata(startTime),
        end_time: sanitizeMetadata(endTime),
        service_type: sanitizeMetadata(service.service_type),
        coach_name: sanitizeMetadata(service.profiles?.full_name || ''),
        payment_type: 'service-booking',
      },
      automatic_payment_methods: cardAuthentication.automatic_payment_methods,
      payment_method_options: cardAuthentication.payment_method_options,
    };

    Object.assign(paymentIntentParams, paymentIntentShare(charge));

    const paymentIntent = await stripe.paymentIntents.create(paymentIntentParams);

    // Return the client secret and booking details
    return res.status(200).json({
      clientSecret: paymentIntent.client_secret,
      paymentIntentId: paymentIntent.id,
      amount: amountInPence,
      refundEligibleUntil: refundEligibleUntil.toISOString(),
      bookingDetails: {
        serviceId,
        coachId,
        memberId,
        bookingDate,
        startTime,
        endTime,
        notes,
        coachName: service.profiles?.full_name,
        serviceType: service.service_type,
        hourlyRate: service.hourly_rate,
      },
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
