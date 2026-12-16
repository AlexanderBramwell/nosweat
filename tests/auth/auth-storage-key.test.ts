import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { defaultAuthStorageKey } from '../../src/lib/authStorageKey.ts';

test('the session key matches the Supabase client on localhost and sb.localhost', () => {
  assert.equal(defaultAuthStorageKey('http://localhost:54321'), 'sb-localhost-auth-token');
  assert.equal(defaultAuthStorageKey('http://127.0.0.1:54321'), 'sb-127-auth-token');
  assert.equal(defaultAuthStorageKey('http://sb.localhost:54321'), 'sb-sb-auth-token');
  assert.equal(defaultAuthStorageKey('https://abc.supabase.co'), 'sb-abc-auth-token');
});

test('sign-in reads that default key, not a hand-built one', () => {
  const auth = readFileSync(new URL('../../src/contexts/AuthContext.tsx', import.meta.url), 'utf8');
  const modal = readFileSync(new URL('../../src/components/AuthModal/AuthModal.tsx', import.meta.url), 'utf8');
  assert.equal(auth.includes("split('//')"), false);
  assert.equal(modal.includes("split('//')"), false);
  assert.equal(auth.includes('defaultAuthStorageKey'), true);
  assert.equal(modal.includes('defaultAuthStorageKey'), true);
});
