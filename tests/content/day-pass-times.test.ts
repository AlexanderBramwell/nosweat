import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { formatDayPassTime, isPastClassToday } from '../../src/components/DayPassModal/dayPassTimes.ts';

test('day pass times show as 24-hour clock', () => {
  assert.equal(formatDayPassTime('6:00 AM'), '06:00');
  assert.equal(formatDayPassTime('06:00:00'), '06:00');
  assert.equal(formatDayPassTime('5:30 PM'), '17:30');
  assert.equal(formatDayPassTime('12:00 PM'), '12:00');
  assert.equal(formatDayPassTime('12:00 AM'), '00:00');
});

test('a class earlier today is not offered, and later classes stay', () => {
  const today = new Date(2026, 11, 16, 10, 0, 0);
  const tomorrow = new Date(2026, 11, 17, 10, 0, 0);

  assert.equal(isPastClassToday(today, '06:00', today), true);
  assert.equal(isPastClassToday(today, '6:00 AM', today), true);
  assert.equal(isPastClassToday(today, '18:00', today), false);
  assert.equal(isPastClassToday(today, '10:00', today), false);
  assert.equal(isPastClassToday(tomorrow, '06:00', today), false);
});

test('the day pass class list uses the 24-hour time and hides classes that have started', () => {
  const page = readFileSync(new URL('../../src/components/DayPassModal/DayPassModal.tsx', import.meta.url), 'utf8');
  assert.equal(page.includes('formatDayPassTime(entry.start_time)'), true);
  assert.equal(page.includes('isPastClassToday'), true);
});

test('the day pass confirmation shows what was paid, not a fixed price', () => {
  const page = readFileSync(new URL('../../src/pages/BookingConfirmation.tsx', import.meta.url), 'utf8');
  assert.equal(page.includes('DAY_PASS_PRICE_PENCE'), false);
  assert.match(page, /formatCurrency\(paidPence, 'gbp'\)/);
});
