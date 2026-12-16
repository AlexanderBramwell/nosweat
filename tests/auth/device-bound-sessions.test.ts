import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('device bound sessions are watch only', () => {
  const note = readFileSync(new URL('../../docs/device-bound-sessions.md', import.meta.url), 'utf8');
  assert.equal(note.includes('watch only'), true);
  assert.equal(note.includes('localStorage'), true);
  assert.equal(note.includes('server-set cookies'), true);
});

test('the Supabase client does not store the session in a cookie', () => {
  const client = readFileSync(new URL('../../src/lib/supabase.ts', import.meta.url), 'utf8');
  assert.equal(client.includes('persistSession: true'), true);
  assert.equal(client.includes('cookie'), false);
});
