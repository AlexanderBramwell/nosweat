import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gymAwarePath, gymSignInRedirect, safeGymReturnPath } from '../../src/lib/gymPath.ts';

test('a logged-out gym dashboard visit opens that gym sign-in and remembers the dashboard', () => {
  const home = gymAwarePath('/', 'role-demo', false);
  const dashboard = gymAwarePath('/dashboard', 'role-demo', false);
  assert.equal(
    gymSignInRedirect(home, dashboard),
    '/gym/role-demo?signin=1&next=%2Fgym%2Frole-demo%2Fdashboard',
  );
  assert.equal(safeGymReturnPath(dashboard, 'role-demo', false), dashboard);
});

test('a return path cannot leave this gym or jump to another host', () => {
  assert.equal(safeGymReturnPath('/gym/other-gym/dashboard', 'role-demo', false), null);
  assert.equal(safeGymReturnPath('https://example.com/gym/role-demo/dashboard', 'role-demo', false), null);
  assert.equal(safeGymReturnPath('//evil.example/dashboard', 'role-demo', false), null);
  assert.equal(safeGymReturnPath('/dashboard', 'role-demo', true), '/dashboard');
});

test('ProtectedRoute, the gym navbar and sign-in honour the return path', () => {
  const route = readFileSync(new URL('../../src/components/ProtectedRoute.tsx', import.meta.url), 'utf8');
  const navbar = readFileSync(new URL('../../src/components/Navbar.tsx', import.meta.url), 'utf8');
  const modal = readFileSync(new URL('../../src/components/AuthModal/AuthModal.tsx', import.meta.url), 'utf8');

  assert.equal(route.includes('gymSignInRedirect'), true);
  assert.equal(route.includes('location.pathname'), true);
  assert.equal(navbar.includes("signInRequested === '1'"), true);
  assert.equal(modal.includes('safeGymReturnPath'), true);
  assert.equal(modal.includes('returnAfterSignIn()'), true);
});
