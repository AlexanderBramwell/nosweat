import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the owner can offer their own services and set prices for any provider', () => {
  const admin = readFileSync(new URL('../../src/pages/GymAdmin.tsx', import.meta.url), 'utf8');
  const members = readFileSync(new URL('../../src/components/UserManagement/UserManagement.tsx', import.meta.url), 'utf8');
  assert.equal(admin.includes("fixedRoleFilter={['staff', 'coach', 'admin']}"), true);
  assert.equal(members.includes("role === 'coach' || role === 'admin'"), true);
  assert.equal(members.includes('Manage Services'), true);
  assert.equal(members.includes('Save price and description'), true);
  assert.equal(members.includes('Hourly rate (£)'), true);
});
