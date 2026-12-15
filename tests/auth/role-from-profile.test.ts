import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { roleFromProfile } from '../../src/lib/roleFromProfile.ts';

test('the signed-in role comes from the profile', () => {
  assert.equal(roleFromProfile('member'), 'member');
  assert.equal(roleFromProfile('staff'), 'staff');
  assert.equal(roleFromProfile('coach'), 'coach');
  assert.equal(roleFromProfile('admin'), 'admin');
});

test('a missing or unknown profile role is a member', () => {
  assert.equal(roleFromProfile(undefined), 'member');
  assert.equal(roleFromProfile(null), 'member');
  assert.equal(roleFromProfile(''), 'member');
  assert.equal(roleFromProfile('owner'), 'member');
});

test('auth does not read a role from signup metadata', () => {
  const source = readFileSync(new URL('../../src/contexts/AuthContext.tsx', import.meta.url), 'utf8');
  assert.equal(source.includes('user_metadata?.role'), false);
  assert.equal(source.includes('user_metadata.role'), false);
});
