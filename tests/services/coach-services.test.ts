import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('coach services carry a gym and coach bookings do not use the broken embed', () => {
  const source = readFileSync(new URL('../../src/services/coachServicesService.ts', import.meta.url), 'utf8');
  const toggle = source.slice(source.indexOf('async toggleService'), source.indexOf('async createBooking'));
  const booking = source.slice(source.indexOf('async createBooking'), source.indexOf('async getMemberBookings'));
  const coachBookings = source.slice(source.indexOf('async getCoachBookings'), source.indexOf('async updateBookingStatus'));

  assert.equal(toggle.includes('gym_id: gymId'), true);
  assert.equal(booking.includes('gym_id: gymId'), true);
  assert.equal(coachBookings.includes('profiles!member_id'), false);
  assert.equal(coachBookings.includes('coach_services!service_id'), true);
});
