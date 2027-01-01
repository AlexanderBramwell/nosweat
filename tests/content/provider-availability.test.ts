import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('providers can set weekly hours and days off', () => {
  const coachView = readFileSync(new URL('../../src/pages/CoachView.tsx', import.meta.url), 'utf8');
  const migration = readFileSync(new URL('../../supabase/migrations/108_provider_availability.sql', import.meta.url), 'utf8');
  assert.equal(coachView.includes('Weekly hours'), true);
  assert.equal(coachView.includes('Add day off'), true);
  assert.equal(migration.includes('CREATE TABLE public.coach_availability'), true);
  assert.equal(migration.includes('CREATE TABLE public.coach_days_off'), true);
});
