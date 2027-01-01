import type { VercelRequest, VercelResponse } from '@vercel/node';
import { stripe } from '../../stripe.js';
import { supabase } from '../../supabase.js';
import { verifyAuth, assertMethod } from '../../auth.js';
import { captureError } from '../../sentry.js';
import { serviceRefundCreateParams } from '../../serviceRefund.js';
import { reverseSplitPayout } from '../../serviceSplitTransfers.js';
import { refundEligibleUntil } from '../../serviceBookingHold.js';
import { sendServiceBookingMail } from '../../serviceBookingMail.js';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!assertMethod(req, res, 'POST')) return;

  try {
    const { bookingId, userId } = req.body;

    if (!bookingId || !userId) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Verify auth token
    const user = await verifyAuth(req, res);
    if (!user) return;

    if (user.id !== userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Fetch the booking
    const { data: booking, error: bookingError } = await supabase
      .from('service_bookings')
      .select('*')
      .eq('id', bookingId)
      .single();

    if (bookingError || !booking) {
      return res.status(404).json({ error: 'Booking not found' });
    }

    // Verify the user owns this booking
    if (booking.member_id !== userId) {
      return res.status(403).json({ error: 'Not authorized to cancel this booking' });
    }

    // Check if booking is already cancelled
    if (booking.status === 'cancelled') {
      return res.status(400).json({ error: 'Booking is already cancelled' });
    }

    // Check if booking is completed
    if (booking.status === 'completed') {
      return res.status(400).json({ error: 'Cannot cancel a completed booking' });
    }

    // Check if payment was made
    const hasPayment = booking.payment_status === 'paid' && booking.payment_intent_id;
    let refundProcessed = false;
    let refundEligible = false;

    if (hasPayment) {
      const now = new Date();
      const refundDeadline = booking.refund_eligible_until
        ? new Date(booking.refund_eligible_until)
        : refundEligibleUntil(booking.booking_date, booking.start_time);

      refundEligible = now < refundDeadline;

      if (refundEligible) {
        try {
          await reverseSplitPayout(booking);
          await stripe.refunds.create(serviceRefundCreateParams(booking.payment_intent_id, booking.payout_mode));
          refundProcessed = true;
        } catch (stripeError) {
          console.error('Stripe refund error:', stripeError);
          await captureError(stripeError, { endpoint: 'payments/refund-service-booking', step: 'refund' });
          return res.status(502).json({
            error: 'The refund could not be processed. The booking has not been cancelled.',
          });
        }
      }
    }

    // Update booking status
    const updateData: Record<string, unknown> = {
      status: 'cancelled',
      updated_at: new Date().toISOString(),
    };

    if (refundProcessed) {
      updateData.payment_status = 'refunded';
    }

    const { error: updateError } = await supabase
      .from('service_bookings')
      .update(updateData)
      .eq('id', bookingId);

    if (updateError) {
      console.error('Error updating booking:', updateError);
      return res.status(500).json({ error: 'Failed to cancel booking' });
    }

    try {
      await sendServiceBookingMail(refundProcessed ? 'refunded' : 'cancelled', booking);
    } catch (mailError) {
      console.error('Could not send the cancellation email:', mailError);
    }

    return res.status(200).json({
      success: true,
      refundProcessed,
      refundEligible,
      message: refundProcessed
        ? 'Booking cancelled and refund processed.'
        : hasPayment
          ? 'Booking cancelled. No refund, because the session starts within 24 hours.'
          : 'Booking cancelled.',
    });
  } catch (error) {
    console.error('Error processing cancellation:', error);
    await captureError(error, { endpoint: 'payments/refund-service-booking' });
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
}
