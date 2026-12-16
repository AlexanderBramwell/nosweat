import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the coach dashboard stays on the gym and the owner check is named clearly', () => {
  const app = readFileSync(new URL('../../src/App.tsx', import.meta.url), 'utf8');
  const route = readFileSync(new URL('../../src/components/ProtectedRoute.tsx', import.meta.url), 'utf8');
  const banner = readFileSync(new URL('../../src/components/common/TrialBanner.tsx', import.meta.url), 'utf8');

  const coachRoute = app.slice(app.indexOf('path="/coach-dashboard"'), app.indexOf('path="/coach-view"'));
  assert.equal(coachRoute.includes('requiredRole="coach"'), true);
  assert.equal(coachRoute.includes('requiredRole="admin"'), false);
  assert.equal(route.includes("'/coach-view'"), true);
  assert.equal(route.includes("'/dashboard'"), true);
  assert.equal(route.includes('gymPath(fallback)'), true);
  assert.equal(route.includes('to="/coach-dashboard"'), false);
  assert.equal(banner.includes('isGymOwner'), true);
  assert.equal(banner.includes('isPlatformOwner'), false);
});
