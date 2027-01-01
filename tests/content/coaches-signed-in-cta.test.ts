import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the coaches page asks signed-in people to use My Services, not to log in', () => {
  const coaches = readFileSync(new URL('../../src/pages/Coaches.tsx', import.meta.url), 'utf8');
  assert.equal(coaches.includes('Login for My Services'), false);
  assert.equal(coaches.includes('to="/login"'), false);
  assert.equal(coaches.includes('My Services'), true);
  assert.equal(coaches.includes('Sign in for My Services'), true);
  assert.equal(coaches.includes('isAuthenticated'), true);
  assert.equal(coaches.includes("gymPath('/dashboard')"), true);
});
