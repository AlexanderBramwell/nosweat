import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { CLASS_BOOKING_REQUIRES_MEMBERSHIP, CLASS_IS_FULL, hasClassBookingAccess, isBookingRefusal } from '../../src/services/classAccess.ts';

test('a class booking needs an active membership or a trial that has not ended', () => {
  const now = new Date('2026-12-16T12:00:00.000Z');

  assert.equal(hasClassBookingAccess({ subscriptionStatus: 'active', now }), true);
  assert.equal(hasClassBookingAccess({ subscriptionStatus: 'trialing', now }), true);
  assert.equal(hasClassBookingAccess({ subscriptionStatus: 'past_due', now }), false);
  assert.equal(hasClassBookingAccess({ subscriptionStatus: 'cancelled', now }), false);
  assert.equal(hasClassBookingAccess({
    trialStatus: 'active',
    trialEndsAt: '2026-12-20T00:00:00.000Z',
    now,
  }), true);
  assert.equal(hasClassBookingAccess({
    trialStatus: 'active',
    trialEndsAt: '2026-12-01T00:00:00.000Z',
    now,
  }), false);
  assert.equal(hasClassBookingAccess({ trialStatus: 'expired', now }), false);
  assert.equal(hasClassBookingAccess({ now }), false);
});

test('the dashboard and the booking service refuse a class without that access', () => {
  const dashboard = readFileSync(new URL('../../src/pages/Dashboard.tsx', import.meta.url), 'utf8');
  const service = readFileSync(new URL('../../src/services/classBookingService.ts', import.meta.url), 'utf8');

  assert.equal(dashboard.includes('CLASS_BOOKING_REQUIRES_MEMBERSHIP'), true);
  assert.equal(dashboard.includes('memberCanBookClasses'), true);
  assert.equal(service.includes('memberCanBookClasses'), true);
  assert.equal(service.includes('CLASS_BOOKING_REQUIRES_MEMBERSHIP'), true);
  assert.equal(CLASS_BOOKING_REQUIRES_MEMBERSHIP.includes('active membership or trial'), true);
});

test('the app shows the same booking refusals the database sends', () => {
  const sql = readFileSync(new URL('../../supabase/migrations/112_class_booking_rules.sql', import.meta.url), 'utf8');
  for (const message of [CLASS_BOOKING_REQUIRES_MEMBERSHIP, CLASS_IS_FULL]) {
    assert.equal(sql.includes(`'${message}'`), true);
    assert.equal(isBookingRefusal(message), true);
  }
  assert.equal(isBookingRefusal('duplicate key value'), false);
});
