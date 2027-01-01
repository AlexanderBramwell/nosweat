import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  classWritePayload,
  draftFromEntry,
  emptyClassDraft,
  groupClassesByDay,
  validateClassDraft,
} from '../../src/lib/classSchedule.ts';
import type { GymScheduleEntry } from '../../src/types/tenant.ts';

const sample = (overrides: Partial<GymScheduleEntry> = {}): GymScheduleEntry => ({
  id: 'class-1',
  gym_id: 'gym-1',
  day_of_week: 'wednesday',
  start_time: '06:00:00',
  end_time: '07:00:00',
  class_name: 'Group Training',
  coach_id: null,
  program_id: null,
  max_capacity: 16,
  is_active: true,
  ...overrides,
});

test('a class draft needs a name, day, start time and capacity', () => {
  assert.equal(validateClassDraft(emptyClassDraft()), 'Enter a class name.');
  assert.equal(validateClassDraft({ ...emptyClassDraft(), class_name: 'Open Gym', max_capacity: '0' }), 'Capacity must be a whole number of at least 1.');
  assert.equal(
    validateClassDraft({ ...emptyClassDraft(), class_name: 'Open Gym', start_time: '07:00', end_time: '06:00' }),
    'The end time must be after the start time.',
  );
  assert.equal(validateClassDraft({ ...emptyClassDraft(), class_name: 'Open Gym' }), null);
});

test('saved classes keep weekly day, time and capacity', () => {
  const payload = classWritePayload({ ...emptyClassDraft('friday'), class_name: '  Strength  ' }, 'gym-1');
  assert.deepEqual(payload, {
    gym_id: 'gym-1',
    class_name: 'Strength',
    day_of_week: 'friday',
    start_time: '06:00',
    end_time: '07:00',
    max_capacity: 16,
    coach_id: null,
    is_active: true,
  });
});

test('editing a stored class fills the form from the weekly row', () => {
  const draft = draftFromEntry(sample());
  assert.equal(draft.id, 'class-1');
  assert.equal(draft.start_time, '06:00');
  assert.equal(draft.end_time, '07:00');
  assert.equal(draft.day_of_week, 'wednesday');
});

test('classes are grouped by weekday and ordered by start time', () => {
  const grouped = groupClassesByDay([
    sample({ id: 'late', start_time: '18:00:00' }),
    sample({ id: 'early', start_time: '06:00:00' }),
    sample({ id: 'monday', day_of_week: 'monday', start_time: '09:00:00' }),
  ]);
  assert.deepEqual(grouped.wednesday.map((entry) => entry.id), ['early', 'late']);
  assert.equal(grouped.monday.length, 1);
  assert.equal(grouped.sunday.length, 0);
});

test('owners can add, edit and delete a weekly class from the Schedule tab', () => {
  const dashboard = readFileSync(new URL('../../src/pages/GymAdmin.tsx', import.meta.url), 'utf8');
  const checklist = readFileSync(new URL('../../src/components/GymAdmin/GettingStarted.tsx', import.meta.url), 'utf8');
  const panel = readFileSync(new URL('../../src/components/GymAdmin/SchedulePanel.tsx', import.meta.url), 'utf8');
  const schedule = readFileSync(new URL('../../src/pages/Schedule.tsx', import.meta.url), 'utf8');
  const service = readFileSync(new URL('../../src/services/scheduleService.ts', import.meta.url), 'utf8');

  assert.equal(dashboard.includes("'schedule'"), true);
  assert.equal(dashboard.includes('<span>Schedule</span>'), true);
  assert.equal(dashboard.includes('<SchedulePanel startAdding={startAddingClass} />'), true);
  assert.equal(dashboard.includes("tab === 'schedule'"), true);
  assert.equal(dashboard.includes("document.getElementById('owner-schedule')"), true);

  assert.equal(checklist.includes("tab: 'schedule'"), true);
  assert.equal(checklist.includes("tab: 'settings'"), false);

  assert.equal(panel.includes('Add Class'), true);
  assert.equal(panel.includes('Edit class'), true);
  assert.equal(panel.includes('Delete'), true);
  assert.equal(panel.includes('Classes repeat weekly'), true);

  assert.equal(schedule.includes('Add Class'), true);
  assert.equal(schedule.includes("/gym-admin?tab=schedule"), true);
  assert.equal(schedule.includes("/gym-admin?tab=schedule&add=1"), true);

  assert.equal(service.includes(".from('gym_schedule')"), true);
  assert.equal(service.includes('.insert(payload)'), true);
  assert.equal(service.includes('.update(payload)'), true);
  assert.equal(service.includes('.delete()'), true);
});
