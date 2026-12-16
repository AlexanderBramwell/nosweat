import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('owner feature toggles and coach service toggles have accessible names', () => {
  const features = readFileSync(new URL('../../src/components/GymAdmin/FeatureTogglePanel.tsx', import.meta.url), 'utf8');
  const members = readFileSync(new URL('../../src/components/UserManagement/UserManagement.tsx', import.meta.url), 'utf8');

  assert.equal(features.includes('aria-labelledby={`feature-${feature.key}`}'), true);
  assert.equal(features.includes('id={`feature-${feature.key}`}'), true);
  assert.equal(members.includes('aria-labelledby={`service-${servicesModalCoach.id}-${serviceType}`}'), true);
  assert.equal(members.includes('id={`service-${servicesModalCoach.id}-${serviceType}`}'), true);
});
