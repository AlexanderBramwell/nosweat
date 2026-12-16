import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the trial decision is no passkeys', () => {
  const note = readFileSync(new URL('../../docs/passkeys.md', import.meta.url), 'utf8');
  assert.equal(note.includes('no passkeys for the trial'), true);
  assert.equal(note.includes('relying party'), true);
});

test('sign-in does not offer a passkey', () => {
  const modal = readFileSync(new URL('../../src/components/AuthModal/AuthModal.tsx', import.meta.url), 'utf8');
  const auth = readFileSync(new URL('../../src/contexts/AuthContext.tsx', import.meta.url), 'utf8');
  const combined = `${modal}\n${auth}`.toLowerCase();
  assert.equal(combined.includes('passkey'), false);
  assert.equal(combined.includes('webauthn'), false);
});
