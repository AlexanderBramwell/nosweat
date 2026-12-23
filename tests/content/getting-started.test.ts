import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  STARTER_BRAND_COLOURS,
  STARTER_SCHEDULE,
  brandColoursCustomised,
  ownerHasSetSchedule,
} from '../../src/lib/gettingStarted.ts';

const starterBranding = { ...STARTER_BRAND_COLOURS };

test('a brand-new gym starter theme does not count as customised colours', () => {
  assert.equal(brandColoursCustomised(starterBranding), false);
  assert.equal(brandColoursCustomised({ ...starterBranding, color_accent: '#FF4F1F' }), false);
});

test('changing a brand colour counts as an owner action', () => {
  assert.equal(brandColoursCustomised({ ...starterBranding, color_accent: '#2563eb' }), true);
  assert.equal(brandColoursCustomised({ ...starterBranding, color_bg: '#111111' }), true);
});

test('the leftover greyscale accent check is gone', () => {
  const source = readFileSync(new URL('../../src/components/GymAdmin/GettingStarted.tsx', import.meta.url), 'utf8');
  assert.equal(source.includes('#111111'), false);
  assert.equal(source.includes('brandColoursCustomised'), true);
  assert.equal(source.includes('ownerHasSetSchedule'), true);
});

test('the onboarding starter timetable does not count as adding a class', () => {
  assert.equal(ownerHasSetSchedule([]), false);
  assert.equal(ownerHasSetSchedule([...STARTER_SCHEDULE]), false);
  assert.equal(
    ownerHasSetSchedule(STARTER_SCHEDULE.map((entry) => ({ ...entry, start_time: `${entry.start_time}:00` }))),
    false,
  );
});

test('adding or changing a class counts as an owner action', () => {
  assert.equal(
    ownerHasSetSchedule([
      ...STARTER_SCHEDULE,
      { day_of_week: 'sunday', start_time: '10:00', class_name: 'Group Training', max_capacity: 16 },
    ]),
    true,
  );
  assert.equal(
    ownerHasSetSchedule(
      STARTER_SCHEDULE.map((entry, index) =>
        index === 0 ? { ...entry, class_name: 'Strength' } : entry,
      ),
    ),
    true,
  );
});

test('starter colours and timetable stay aligned with onboarding and default branding', () => {
  const onboarding = readFileSync(new URL('../../src/pages/platform/Onboarding.tsx', import.meta.url), 'utf8');
  const defaults = readFileSync(new URL('../../src/contexts/TenantContext.tsx', import.meta.url), 'utf8');

  assert.equal(onboarding.includes('STARTER_SCHEDULE'), true);
  assert.equal(onboarding.includes("color_accent: '#ff4f1f'"), true);
  assert.equal(defaults.includes("color_accent: '#ff4f1f'"), true);
  assert.equal(STARTER_SCHEDULE.length, 23);
});
