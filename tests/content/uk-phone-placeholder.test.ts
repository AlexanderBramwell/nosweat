import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('profile phone placeholders use a UK format', () => {
  const page = readFileSync(new URL('../../src/components/ProfileSettings/ProfileSettings.tsx', import.meta.url), 'utf8');
  assert.equal(page.includes('(555)'), false);
  assert.equal(page.includes('07700 900123'), true);
});
