import assert from 'node:assert/strict';
import { test } from 'node:test';
import { freeSlotsForDate } from '../../api/_lib/serviceSlots.ts';

test('only free times inside the provider hours are offered', () => {
  const slots = freeSlotsForDate({
    date: '2026-12-21',
    durationMinutes: 60,
    hours: [{ weekday: 1, startTime: '09:00', endTime: '12:00' }],
    daysOff: [],
    busy: [{ bookingDate: '2026-12-21', startTime: '10:00', endTime: '11:00' }],
  });
  assert.deepEqual(slots, ['09:00', '11:00']);
});

test('a day off has no free times', () => {
  const slots = freeSlotsForDate({
    date: '2026-12-21',
    durationMinutes: 60,
    hours: [{ weekday: 1, startTime: '09:00', endTime: '12:00' }],
    daysOff: ['2026-12-21'],
    busy: [],
  });
  assert.deepEqual(slots, []);
});
