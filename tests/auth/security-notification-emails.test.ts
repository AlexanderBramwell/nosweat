import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('security notification emails stay off and MFA is not required', () => {
  const config = readFileSync(new URL('../../supabase/config.toml', import.meta.url), 'utf8');
  const note = readFileSync(new URL('../../docs/security-notification-emails.md', import.meta.url), 'utf8');
  assert.equal(config.includes('[auth.email.smtp]'), false);
  assert.equal(config.includes('Security notification emails stay off'), true);
  assert.equal(note.includes('stay off'), true);
  assert.equal(note.includes('password'), true);
  assert.equal(note.includes('email address'), true);
  assert.equal(note.includes('authenticator'), true);
  assert.equal(note.includes('does not add a mailer'), true);
  assert.equal(note.includes('never required'), true);
});
