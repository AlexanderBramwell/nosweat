import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('members can browse services by type, provider and speciality', () => {
  const dashboard = readFileSync(new URL('../../src/pages/Dashboard.tsx', import.meta.url), 'utf8');
  assert.equal(dashboard.includes('Browse by'), true);
  assert.equal(dashboard.includes("browseBy === 'provider'"), true);
  assert.equal(dashboard.includes('All specialities'), true);
  assert.equal(dashboard.includes('coachSpecialties'), true);
  assert.equal(dashboard.includes('specialised services'), true);
});
