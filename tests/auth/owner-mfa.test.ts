import assert from 'node:assert/strict';
import { test } from 'node:test';
import { secondFactorRequired } from '../../src/lib/ownerMfa.ts';

test('an owner without an authenticator is not asked for a code', () => {
  assert.deepEqual(secondFactorRequired({
    factors: { totp: [] },
    currentLevel: 'aal1',
    listFailed: false,
  }), { required: false, factorId: null });
});

test('an enrolled owner is asked for a code until it is verified', () => {
  assert.deepEqual(secondFactorRequired({
    factors: { totp: [{ id: 'factor-1', status: 'verified' }] },
    currentLevel: 'aal1',
    listFailed: false,
  }), { required: true, factorId: 'factor-1' });

  assert.deepEqual(secondFactorRequired({
    factors: { totp: [{ id: 'factor-1', status: 'verified' }] },
    currentLevel: 'aal2',
    listFailed: false,
  }), { required: false, factorId: null });
});

test('a failed factor lookup does not lock the owner out', () => {
  assert.deepEqual(secondFactorRequired({
    factors: null,
    currentLevel: null,
    listFailed: true,
  }), { required: false, factorId: null });
});
