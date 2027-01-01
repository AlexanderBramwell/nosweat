import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the gym footer wraps its links on a narrow screen', () => {
  const styles = readFileSync(new URL('../../src/components/Footer.module.scss', import.meta.url), 'utf8');
  assert.equal(styles.includes('flex-wrap: wrap'), true);
});

test('the home contact button leaves room for the footer copyright', () => {
  const styles = readFileSync(new URL('../../src/pages/platform/PlatformLayout.module.scss', import.meta.url), 'utf8');
  assert.equal(styles.includes('padding-bottom: 5.5rem'), true);
});

test('the home menu button uses a menu icon rather than the logo', () => {
  const layout = readFileSync(new URL('../../src/pages/platform/PlatformLayout.tsx', import.meta.url), 'utf8');
  const toggle = layout.slice(layout.indexOf('mobileToggle'), layout.indexOf('Mobile menu panel'));
  assert.equal(toggle.includes('DropletIcon'), false);
  assert.equal(toggle.includes('mobileToggleIcon'), true);
});
