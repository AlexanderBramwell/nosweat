import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cardAuthentication } from '../../api/_lib/cardAuthentication.ts';

test('card payments let the bank ask for authentication', () => {
  assert.equal(cardAuthentication.payment_method_options.card.request_three_d_secure, 'automatic');
  assert.equal(cardAuthentication.automatic_payment_methods.enabled, true);
});

test('a service booking is not marked paid by the payment screen', () => {
  const screen = readFileSync(
    new URL('../../src/components/ServiceBookingModal/ServiceBookingModal.tsx', import.meta.url),
    'utf8',
  );
  assert.equal(screen.includes("payment_status: 'paid'"), false);
  assert.equal(screen.includes("from('service_bookings')"), false);
  assert.equal(screen.includes('/api/payments/create-service-payment-intent'), true);
});
