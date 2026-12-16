import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { authReturnUrl } from '../../src/lib/authRedirect.ts';

test('a reset started on a gym returns to that gym reset page', () => {
  assert.equal(
    authReturnUrl({
      page: 'reset-password',
      href: 'https://www.ironforge.fit/login',
      gymSlug: 'role-demo',
    }),
    'https://nosweat.fitness/gym/role-demo/reset-password',
  );
  assert.equal(
    authReturnUrl({
      page: 'email-verified',
      href: 'https://nosweat.fitness/gym/role-demo/dashboard',
    }),
    'https://nosweat.fitness/gym/role-demo/email-verified',
  );
});

test('password reset and verification name the gym, and the reset route exists', () => {
  const auth = readFileSync(new URL('../../src/contexts/AuthContext.tsx', import.meta.url), 'utf8');
  const app = readFileSync(new URL('../../src/App.tsx', import.meta.url), 'utf8');
  const nav = readFileSync(new URL('../../src/components/Navbar.tsx', import.meta.url), 'utf8');

  assert.equal(auth.includes('gymSlug: tenantSlug'), true);
  assert.equal(auth.includes("page: 'reset-password'"), true);
  assert.equal(auth.includes("page: 'email-verified'"), true);
  assert.equal(app.includes('path="/reset-password"'), true);
  assert.equal(app.includes('path="/email-verified"'), true);
  assert.equal(app.includes('PlatformAuthReturn'), true);
  assert.equal(nav.includes("pathname !== gymPath('/reset-password')"), true);
  assert.equal(nav.includes("pathname !== '/reset-password'"), false);
});
