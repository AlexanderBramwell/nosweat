import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('staff do not see a Coach View link they cannot open', () => {
  const navbar = readFileSync(new URL('../../src/components/Navbar.tsx', import.meta.url), 'utf8');
  const route = readFileSync(new URL('../../src/App.tsx', import.meta.url), 'utf8');
  const coachViewRoute = route.slice(route.indexOf('path="/coach-view"'), route.indexOf('path="/coach-view"') + 180);

  assert.equal(coachViewRoute.includes('requiredRole="coach"'), true);
  const coachViewLink = navbar.slice(navbar.indexOf('Coach View is limited'), navbar.indexOf('Coach View'));
  assert.equal(coachViewLink.includes("role === 'staff'"), false);
  assert.equal(navbar.includes("effectiveUser?.role === 'coach' || effectiveUser?.role === 'admin'"), true);
});
