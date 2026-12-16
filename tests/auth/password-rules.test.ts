import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { validatePassword } from '../../src/utils/security.ts';

test('the password rules match the 12-character form', () => {
  const weak = validatePassword('short');
  assert.equal(weak.minLength, false);

  const strong = validatePassword('Horse-Battery-7');
  assert.equal(strong.minLength, true);
  assert.equal(strong.hasUppercase, true);
  assert.equal(strong.hasLowercase, true);
  assert.equal(strong.hasNumber, true);
  assert.equal(strong.hasSpecial, true);
});

test('the local server uses those rules and records the Pro plan limit', () => {
  const config = readFileSync(new URL('../../supabase/config.toml', import.meta.url), 'utf8');
  const note = readFileSync(new URL('../../docs/password-rules.md', import.meta.url), 'utf8');
  assert.equal(config.includes('minimum_password_length = 12'), true);
  assert.equal(config.includes('lower_upper_letters_digits_symbols'), true);
  assert.equal(note.includes('Pro plan'), true);
});
