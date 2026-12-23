import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gymAwarePath } from '../../src/lib/gymPath.ts';

test('under /gym/:slug, protected, about and schedule paths stay inside the gym', () => {
  assert.equal(gymAwarePath('/', 'role-demo', false), '/gym/role-demo');
  assert.equal(gymAwarePath('/dashboard', 'role-demo', false), '/gym/role-demo/dashboard');
  assert.equal(gymAwarePath('/coach-dashboard', 'role-demo', false), '/gym/role-demo/coach-dashboard');
  assert.equal(gymAwarePath('/schedule', 'role-demo', false), '/gym/role-demo/schedule');
});

test('a custom domain and a page with no gym keep the path as given', () => {
  assert.equal(gymAwarePath('/schedule', 'role-demo', true), '/schedule');
  assert.equal(gymAwarePath('/schedule', null, false), '/schedule');
});

test('ProtectedRoute, About and the schedule link use the gym path helper', () => {
  const route = readFileSync(new URL('../../src/components/ProtectedRoute.tsx', import.meta.url), 'utf8');
  const about = readFileSync(new URL('../../src/pages/About.tsx', import.meta.url), 'utf8');
  const wod = readFileSync(new URL('../../src/components/sections/WOD/WOD.tsx', import.meta.url), 'utf8');

  assert.equal(route.includes('useGymPath'), true);
  assert.equal(route.includes('gymSignInRedirect'), true);
  assert.equal(route.includes('gymPath(redirectTo)'), true);
  assert.equal(route.includes('gymPath(fallback)'), true);
  assert.equal(route.includes("'/dashboard'"), true);
  assert.equal(route.includes("'/coach-view'"), true);
  assert.equal(route.includes('to="/dashboard"'), false);
  assert.equal(route.includes('to="/coach-dashboard"'), false);

  assert.equal(about.includes("gymPath('/schedule')"), true);
  assert.equal(about.includes('href="/schedule"'), false);
  assert.equal(wod.includes("gymPath('/schedule')"), true);
  assert.equal(wod.includes('href="/schedule"'), false);
});
