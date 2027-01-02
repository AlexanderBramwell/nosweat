import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const page = readFileSync(new URL('../../src/pages/Dashboard.tsx', import.meta.url), 'utf8');

test('cancelling a class asks first', () => {
  const ask = page.indexOf('window.confirm(`Cancel ');
  assert.ok(ask > 0 && ask < page.indexOf('cancelClassBooking('));
});

test('the cancel button says what it does to a screen reader', () => {
  assert.match(page, /aria-label=\{`Booked\. Cancel \$\{classInfo\.className\} at \$\{classInfo\.time\}`\}/);
});
