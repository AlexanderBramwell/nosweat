import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  bookingMatchesService,
  holdExpired,
  refundEligibleUntil,
  timesOverlap,
} from '../../api/_lib/serviceBookingHold.ts';
import { servicePaymentDestination } from '../../api/_lib/servicePayout.ts';

test('a held booking must match the service, coach and gym', () => {
  assert.equal(
    bookingMatchesService({
      serviceCoachId: 'coach-1',
      serviceGymId: 'gym-1',
      requestedCoachId: 'coach-1',
      memberGymId: 'gym-1',
    }),
    null,
  );
  assert.equal(
    bookingMatchesService({
      serviceCoachId: 'coach-1',
      serviceGymId: 'gym-1',
      requestedCoachId: 'coach-2',
      memberGymId: 'gym-1',
    }),
    'This service does not belong to that provider.',
  );
  assert.equal(
    bookingMatchesService({
      serviceCoachId: 'coach-1',
      serviceGymId: 'gym-1',
      requestedCoachId: 'coach-1',
      memberGymId: 'gym-2',
    }),
    'This service is not offered at your gym.',
  );
});

test('overlapping times for the same provider are a clash', () => {
  assert.equal(timesOverlap('09:00', '10:00', '09:30', '10:30'), true);
  assert.equal(timesOverlap('09:00:00', '10:00:00', '10:00', '11:00'), false);
  assert.equal(timesOverlap('11:00', '12:00', '09:00', '10:00'), false);
});

test('an unpaid hold expires after 30 minutes', () => {
  const created = '2026-12-21T09:00:00.000Z';
  assert.equal(holdExpired(created, new Date('2026-12-21T09:29:00.000Z')), false);
  assert.equal(holdExpired(created, new Date('2026-12-21T09:30:00.000Z')), true);
});

test('refunds stay open until 24 hours before the session', () => {
  const until = refundEligibleUntil('2026-12-21', '09:00');
  const start = new Date('2026-12-21T09:00:00');
  assert.equal(until.getTime(), start.getTime() - 24 * 60 * 60 * 1000);
});

test('service money still goes to the gym Connect account', () => {
  const charge = servicePaymentDestination(
    {
      stripe_account_id: 'acct_gym',
      stripe_onboarding_complete: true,
      platform_fee_percent: 10,
    },
    4500,
  );
  assert.equal(charge.destination, 'acct_gym');
  assert.equal(charge.applicationFeeAmount, 450);
});

test('the payment screen does not create the booking after Stripe succeeds', () => {
  const modal = readFileSync(
    new URL('../../src/components/ServiceBookingModal/ServiceBookingModal.tsx', import.meta.url),
    'utf8',
  );
  const intent = readFileSync(
    new URL('../../api/_lib/handlers/payments/create-service-payment-intent.ts', import.meta.url),
    'utf8',
  );
  const webhook = readFileSync(
    new URL('../../api/_lib/handlers/webhooks/stripe.ts', import.meta.url),
    'utf8',
  );
  assert.equal(modal.includes('createBooking'), false);
  assert.equal(modal.includes("from('service_bookings')"), false);
  assert.equal(intent.includes(".from('service_bookings')"), true);
  assert.equal(intent.includes('service_booking'), true);
  assert.equal(intent.includes('booking_id:'), true);
  assert.equal(webhook.includes("status: booking.status === 'pending' ? 'confirmed'"), true);
});
