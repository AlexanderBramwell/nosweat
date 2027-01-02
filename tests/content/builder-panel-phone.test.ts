import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (name: string) =>
  readFileSync(new URL(`../../src/components/BuilderSidebar/${name}`, import.meta.url), 'utf8');

test('the site builder starts closed on a phone, where it would cover the page', () => {
  assert.match(read('BuilderSidebar.tsx'), /!window\.matchMedia\('\(max-width: 768px\)'\)\.matches/);
});

test('the close button stays on the screen when the panel fills it', () => {
  const phone = read('BuilderSidebar.module.scss').split('@media (max-width: 768px)')[1];
  const button = phone.slice(phone.indexOf('.builderPanelEdgeToggle'));
  assert.match(button, /right: 0\.5rem/);
  assert.doesNotMatch(phone, /right: -/);
});
