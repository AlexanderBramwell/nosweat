import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('member service lists read provider names without profile emails', () => {
  const source = readFileSync(new URL('../../src/services/coachServicesService.ts', import.meta.url), 'utf8');
  const list = source.slice(source.indexOf('async getAllActiveServices'), source.indexOf('async setCoachServices'));
  const bookings = source.slice(source.indexOf('async getMemberBookings'), source.indexOf('async getCoachBookings'));
  assert.equal(source.includes("from('service_providers')"), true);
  assert.equal(list.includes('providerNames'), true);
  assert.equal(list.includes('email'), false);
  assert.equal(list.includes('profiles!coach_id'), false);
  assert.equal(bookings.includes('profiles!coach_id'), false);
  assert.equal(source.includes('coachEmail'), false);
});
