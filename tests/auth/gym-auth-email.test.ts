import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gymAuthEmail } from '../../src/lib/gymAuthEmail.ts';

const resetUrl = 'https://nosweat.fitness/gym/role-demo/reset-password';
const signupUrl = 'https://nosweat.fitness/gym/role-demo/email-verified';

test('reset and sign-up emails carry the gym name', () => {
  const reset = gymAuthEmail({ kind: 'reset', gymName: 'Role Demo', actionUrl: resetUrl });
  const signup = gymAuthEmail({ kind: 'signup', gymName: 'Role Demo', actionUrl: signupUrl });

  assert.equal(reset.subject, 'Reset your password for Role Demo');
  assert.equal(reset.text.includes('Role Demo'), true);
  assert.equal(reset.text.includes(resetUrl), true);
  assert.equal(reset.html.includes('Role Demo'), true);

  assert.equal(signup.subject, 'Confirm your email for Role Demo');
  assert.equal(signup.text.includes('Role Demo'), true);
  assert.equal(signup.text.includes(signupUrl), true);
  assert.equal(signup.html.includes('Role Demo'), true);
});

test('the gym name is shown as text, and mail is not sent from this file', () => {
  const email = gymAuthEmail({
    kind: 'signup',
    gymName: '<script>',
    actionUrl: 'javascript:alert(1)',
  });
  assert.equal(email.subject.includes('<script>'), true);
  assert.equal(email.html.includes('<script>'), false);
  assert.equal(email.html.includes('&lt;script&gt;'), true);
  assert.equal(email.html.includes('javascript:'), false);

  const source = readFileSync(new URL('../../src/lib/gymAuthEmail.ts', import.meta.url), 'utf8');
  const config = readFileSync(new URL('../../supabase/config.toml', import.meta.url), 'utf8');
  assert.equal(source.includes('emails.send'), false);
  assert.equal(source.includes('RESEND_API_KEY'), false);
  assert.equal(config.includes('[auth.email.smtp]'), false);
});
