import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browserSupabaseKey, serverSupabaseKey } from '../../api/_lib/supabaseKeys.ts';

test('the browser can use a publishable key alone', () => {
  assert.equal(browserSupabaseKey('sb_publishable_test'), 'sb_publishable_test');
});

test('the browser still accepts the local anon key', () => {
  assert.equal(browserSupabaseKey(undefined, 'eyJ-local-anon'), 'eyJ-local-anon');
});

test('the browser refuses a secret key', () => {
  assert.throws(() => browserSupabaseKey('sb_secret_test'), /must not be used in the browser/);
});

test('the API can use a secret key alone', () => {
  assert.equal(serverSupabaseKey('sb_secret_test'), 'sb_secret_test');
});

test('the API still accepts the local service role key', () => {
  assert.equal(serverSupabaseKey(undefined, 'eyJ-local-service'), 'eyJ-local-service');
});
