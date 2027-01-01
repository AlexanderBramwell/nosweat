import assert from 'node:assert/strict';
import { test } from 'node:test';
import { endTimeFromStart, servicePricePence } from '../../api/_lib/servicePrice.ts';

test('an existing one-hour service keeps the hourly price', () => {
  assert.equal(servicePricePence(45, 60), 4500);
  assert.equal(servicePricePence(45, null), 4500);
});

test('a shorter session is priced from the hourly rate', () => {
  assert.equal(servicePricePence(45, 30), 2250);
  assert.equal(endTimeFromStart('09:00', 30), '09:30');
  assert.equal(endTimeFromStart('09:00', 90), '10:30');
});
