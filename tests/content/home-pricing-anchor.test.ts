import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the home footer Pricing link goes to the pricing section', () => {
  const layout = readFileSync(new URL('../../src/pages/platform/PlatformLayout.tsx', import.meta.url), 'utf8');
  const home = readFileSync(new URL('../../src/pages/platform/PlatformHome.tsx', import.meta.url), 'utf8');
  assert.equal(layout.includes('to="/#pricing"'), true);
  assert.equal(layout.includes('>\n                  Pricing\n'), true);
  assert.equal(home.includes('id="pricing"'), true);
  assert.equal(home.includes("location.hash !== '#pricing'"), true);
});
