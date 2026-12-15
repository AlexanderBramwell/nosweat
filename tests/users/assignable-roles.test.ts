import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ASSIGNABLE_ROLES,
  isAssignableRole,
  roleChangeErrorMessage,
} from '../../src/services/assignableRoles.ts';

test('staff cannot be assigned as a role', () => {
  assert.deepEqual([...ASSIGNABLE_ROLES], ['member', 'coach', 'admin']);
  assert.equal(isAssignableRole('staff'), false);
  assert.equal(isAssignableRole('member'), true);
  assert.equal(isAssignableRole('coach'), true);
  assert.equal(isAssignableRole('admin'), true);
});

test('a rejected role change has a clear message', () => {
  assert.equal(
    roleChangeErrorMessage(),
    'That role could not be changed. Choose member, coach or admin.'
  );
});
