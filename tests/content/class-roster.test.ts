import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { classesOnDate } from '../../src/lib/classSchedule.ts';
import type { GymScheduleEntry } from '../../src/types/tenant.ts';

const slot = (id: string, day: string, time: string, active = true) => ({
  id,
  day_of_week: day,
  start_time: time,
  class_name: 'Group Training',
  max_capacity: 16,
  is_active: active,
}) as GymScheduleEntry;

test('a date lists its own active classes in time order, with a dated id', () => {
  const monday = new Date(2027, 0, 4);
  const classes = classesOnDate([
    slot('late', 'monday', '17:30:00'),
    slot('early', 'monday', '06:00:00'),
    slot('off', 'monday', '07:00:00', false),
    slot('other', 'tuesday', '06:00:00'),
  ], monday);

  assert.deepEqual(classes.map((item) => item.classId), ['early__2027-1-4', 'late__2027-1-4']);
  assert.deepEqual(classes.map((item) => item.time), ['6:00 AM', '5:30 PM']);
  assert.equal(new Date(classes[0].classDateISO).getHours(), 6);
});

test('Sunday is matched to Sunday', () => {
  const classes = classesOnDate([slot('a', 'sunday', '09:00:00')], new Date(2027, 0, 3));
  assert.equal(classes.length, 1);
});

test('members and coaches build the class id in the same place, from the same bookings', () => {
  const read = (path: string) => readFileSync(new URL(`../../src/${path}`, import.meta.url), 'utf8');
  assert.equal(read('pages/Dashboard.tsx').includes('classesOnDate('), true);
  assert.equal(read('components/ClassRoster/ClassRoster.tsx').includes('classesOnDate('), true);
  assert.equal(read('services/classRosterService.ts').includes(".from('bookings')"), true);
  assert.equal(read('pages/CoachView.tsx').includes('<ClassRoster />'), true);
});
