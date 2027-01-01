import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  CONTACT_SEND_ERROR,
  readFailedResponseMessage,
  readableErrorMessage,
} from '../../src/lib/apiErrorMessage.ts';

test('app JSON string errors are shown as written', () => {
  assert.equal(
    readableErrorMessage({ error: 'Name, email, and message are required' }),
    'Name, email, and message are required',
  );
  assert.equal(
    readableErrorMessage({ error: 'Invalid email address' }),
    'Invalid email address',
  );
  assert.equal(
    readableErrorMessage({ error: 'Too many messages. Please try again later.' }),
    'Too many messages. Please try again later.',
  );
  assert.equal(
    readableErrorMessage({ error: 'RESEND_API_KEY is not configured' }),
    'RESEND_API_KEY is not configured',
  );
});

test('an object error uses its string message field', () => {
  assert.equal(
    readableErrorMessage({
      message: 'Protected by Vercel Authentication',
      error: { message: 'Protected deployment', code: '401' },
    }),
    'Protected deployment',
  );
  assert.equal(
    readableErrorMessage({ error: { code: '401' } }),
    CONTACT_SEND_ERROR,
  );
  assert.equal(readableErrorMessage({ error: { nested: true } }).includes('[object Object]'), false);
  assert.equal(readableErrorMessage('[object Object]'), CONTACT_SEND_ERROR);
});

test('a non-JSON error response uses the fallback', async () => {
  const res = new Response('<html>Authentication Required</html>', {
    status: 401,
    headers: { 'Content-Type': 'text/html' },
  });
  assert.equal(await readFailedResponseMessage(res), CONTACT_SEND_ERROR);
});

test('a network failure uses the fallback', () => {
  assert.equal(readableErrorMessage(new TypeError('Failed to fetch')), CONTACT_SEND_ERROR);
  assert.equal(readableErrorMessage(new TypeError('Failed to fetch')).includes('[object Object]'), false);
});

test('the contact form shows the helper text, not a raw object', () => {
  const source = readFileSync(new URL('../../src/pages/platform/ContactCta.tsx', import.meta.url), 'utf8');
  assert.equal(source.includes('readFailedResponseMessage'), true);
  assert.equal(source.includes('readableErrorMessage'), true);
  assert.equal(source.includes('data.error ||'), false);
});
