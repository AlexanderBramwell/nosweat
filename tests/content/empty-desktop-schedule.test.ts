import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the empty desktop schedule shows the same no-classes message as mobile', () => {
  const schedule = readFileSync(new URL('../../src/pages/Schedule.tsx', import.meta.url), 'utf8');
  assert.equal(schedule.includes('weeklySchedule.length === 0'), true);
  assert.equal((schedule.match(/No classes scheduled/g) || []).length >= 2, true);
});
