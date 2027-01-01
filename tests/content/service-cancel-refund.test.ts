import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { memberCancelOption } from '../../src/lib/serviceCancel.ts';

test('a paid booking inside the refund window offers a refund', () => {
  const option = memberCancelOption(
    {
      status: 'confirmed',
      paymentStatus: 'paid',
      refundEligibleUntil: '2026-12-20T09:00:00.000Z',
    },
    new Date('2026-12-19T09:00:00.000Z'),
  );
  assert.equal(option.canCancel, true);
  assert.equal(option.refunds, true);
  assert.equal(option.label, 'Cancel and refund');
});

test('a paid booking inside 24 hours can be cancelled without a refund', () => {
  const option = memberCancelOption(
    {
      status: 'confirmed',
      paymentStatus: 'paid',
      refundEligibleUntil: '2026-12-20T09:00:00.000Z',
    },
    new Date('2026-12-20T10:00:00.000Z'),
  );
  assert.equal(option.canCancel, true);
  assert.equal(option.refunds, false);
  assert.equal(option.label, 'Cancel (no refund)');
});

test('a completed booking cannot be cancelled', () => {
  const option = memberCancelOption({ status: 'completed', paymentStatus: 'paid' });
  assert.equal(option.canCancel, false);
});

test('member cancel uses the refund endpoint, not a status-only update', () => {
  const dashboard = readFileSync(new URL('../../src/pages/Dashboard.tsx', import.meta.url), 'utf8');
  const refund = readFileSync(
    new URL('../../api/_lib/handlers/payments/refund-service-booking.ts', import.meta.url),
    'utf8',
  );
  assert.equal(dashboard.includes('/api/payments/refund-service-booking'), true);
  assert.equal(dashboard.includes('cancelBooking(bookingId)'), false);
  assert.equal(refund.includes('The booking has not been cancelled'), true);
});
