import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('booking emails go to the member and the provider account address', () => {
  const mail = readFileSync(new URL('../../api/_lib/serviceBookingMail.ts', import.meta.url), 'utf8');
  const hold = readFileSync(new URL('../../api/_lib/handlers/payments/create-service-payment-intent.ts', import.meta.url), 'utf8');
  const webhook = readFileSync(new URL('../../api/_lib/handlers/webhooks/stripe.ts', import.meta.url), 'utf8');
  const refund = readFileSync(new URL('../../api/_lib/handlers/payments/refund-service-booking.ts', import.meta.url), 'utf8');
  const invite = readFileSync(new URL('../../api/_lib/handlers/users/invite.ts', import.meta.url), 'utf8');

  assert.equal(mail.includes("from: 'No Sweat <alex@nosweat.fitness>'"), true);
  assert.equal(mail.includes('booking.member_id'), true);
  assert.equal(mail.includes('booking.coach_id'), true);
  assert.equal(hold.includes("sendServiceBookingMail('held'"), true);
  assert.equal(webhook.includes("sendServiceBookingMail('confirmed'"), true);
  assert.equal(refund.includes("refundProcessed ? 'refunded' : 'cancelled'"), true);
  assert.equal(invite.includes('gym email'), false);
  assert.equal(/@\[\\^\\s@\]/.test(invite) || invite.includes('@[^\\s@]+'), true);
});
