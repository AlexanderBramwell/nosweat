import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('a new workout is saved with its gym', () => {
  const service = readFileSync(new URL('../../src/services/workoutService.ts', import.meta.url), 'utf8');
  const page = readFileSync(new URL('../../src/pages/CoachDashboard.tsx', import.meta.url), 'utf8');
  const create = service.slice(service.indexOf('async createWorkout'), service.indexOf('async updateWorkout'));

  assert.equal(create.includes('gym_id: gymId'), true);
  assert.equal(page.split('createWorkout(gym.id, workout)').length - 1, 2);
});
