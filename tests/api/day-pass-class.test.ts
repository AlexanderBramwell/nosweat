import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { dayPassRefusal, type DayPassClass } from '../../api/_lib/dayPassClass.ts';
import { classesOnDate, datedClassId } from '../../src/lib/classSchedule.ts';

const now = new Date('2027-01-04T10:00:00.000Z');
const open: DayPassClass = {
  class_day: 'Monday',
  class_time: '6:00 PM',
  class_name: 'Open Gym',
  class_date: '2027-01-04T18:00:00.000Z',
  is_full: false,
  already_booked: false,
};

test('a day pass is sold only for an open class that has not started', () => {
  assert.equal(dayPassRefusal(open, now), null);
  assert.match(dayPassRefusal({ ...open, is_full: true }, now) ?? '', /full/);
  assert.match(dayPassRefusal({ ...open, is_full: true, already_booked: true }, now) ?? '', /already booked/);
  assert.match(dayPassRefusal({ ...open, class_date: '2027-01-04T09:00:00.000Z' }, now) ?? '', /already started/);
  assert.match(dayPassRefusal(null, now) ?? '', /not on the timetable/);
});

test('a day pass and a member booking use the same id for the same class', () => {
  const monday = new Date(2027, 0, 4);
  const slot = {
    id: 'slot', gym_id: 'gym', day_of_week: 'monday', start_time: '18:00:00',
    class_name: 'Open Gym', max_capacity: 12, is_active: true,
  } as Parameters<typeof classesOnDate>[0][number];
  assert.equal(datedClassId('slot', monday), 'slot__2027-1-4');
  assert.equal(classesOnDate([slot], monday)[0].classId, 'slot__2027-1-4');
});

test('the class is checked before a payment is created, and its date is saved', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const handler = read('../../api/_lib/handlers/payments/create-payment-intent.ts');
  assert.ok(handler.indexOf('dayPassRefusal(booked)') < handler.indexOf('paymentIntents.create('));
  assert.match(read('../../api/_lib/handlers/webhooks/stripe.ts'), /class_date: paymentIntent\.metadata\.class_date/);
  assert.match(read('../../src/components/DayPassModal/DayPassModal.tsx'), /id: datedClassId\(cls\.id, day\)/);
});
