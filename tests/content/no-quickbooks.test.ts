import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

test('QuickBooks packages and the accounting logos are gone', () => {
  const pkg = readFileSync(new URL('../../package.json', import.meta.url), 'utf8');
  const eslint = readFileSync(new URL('../../eslint.config.js', import.meta.url), 'utf8');
  assert.equal(pkg.includes('intuit-oauth'), false);
  assert.equal(pkg.includes('node-quickbooks'), false);
  assert.equal(eslint.includes('quickbooksService'), false);
  assert.equal(existsSync(new URL('../../public/images/quickbooks-logo.svg', import.meta.url)), false);
  assert.equal(existsSync(new URL('../../public/images/xero-logo.svg', import.meta.url)), false);
});
