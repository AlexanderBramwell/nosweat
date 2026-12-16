import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('auth email through Resend is not turned on and no key is committed', () => {
  const config = readFileSync(new URL('../../supabase/config.toml', import.meta.url), 'utf8');
  const note = readFileSync(new URL('../../docs/auth-email.md', import.meta.url), 'utf8');
  assert.equal(config.includes('[auth.email.smtp]'), false);
  assert.equal(config.includes('re_'), false);
  assert.equal(note.includes('not turned on'), true);
  assert.equal(note.includes('Resend'), true);
});
