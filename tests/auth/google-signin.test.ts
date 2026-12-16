import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url);

function source(path: string): string {
  return readFileSync(new URL(path, root), 'utf8');
}

test('no Google Identity Services script is loaded', () => {
  const html = source('index.html');
  const auth = source('src/contexts/AuthContext.tsx');
  const modal = source('src/components/AuthModal/AuthModal.tsx');
  const combined = `${html}\n${auth}\n${modal}`;

  assert.equal(combined.includes('accounts.google.com/gsi'), false);
  assert.equal(combined.includes('google.accounts'), false);
  assert.equal(html.includes('<script'), true);
  assert.equal(html.includes('gsi/client'), false);
});

test('Google sign-in uses the Supabase redirect back to the gym', () => {
  const auth = source('src/contexts/AuthContext.tsx');
  const start = auth.indexOf('const loginWithOAuth');
  const end = auth.indexOf('const resendVerificationEmail');
  const body = auth.slice(start, end);

  assert.equal(body.includes('signInWithOAuth'), true);
  assert.equal(body.includes('authReturnUrl'), true);
  assert.equal(body.includes('google.accounts'), false);
});
