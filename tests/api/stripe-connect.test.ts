import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

test('Connect stays on Accounts v1', () => {
  const dir = new URL('../../api/_lib/handlers/connect/', import.meta.url);
  const files = readdirSync(dir).filter((name) => name.endsWith('.ts'));
  const source = files.map((name) => readFileSync(join(dir.pathname, name), 'utf8')).join('\n');
  assert.equal(source.includes('stripe.accounts.'), true);
  assert.equal(source.includes('stripe.accountLinks.create'), true);
  assert.equal(source.includes('stripe.v2'), false);
  assert.equal(source.includes('ConnectComponents'), false);
});

test('the review records that no migration is needed', () => {
  const note = readFileSync(new URL('../../docs/stripe-connect.md', import.meta.url), 'utf8');
  assert.equal(note.includes('No migration'), true);
  assert.equal(note.includes('Accounts v1'), true);
});
