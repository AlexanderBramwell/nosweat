import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the user menu name includes the name shown on the button', () => {
  const nav = readFileSync(new URL('../../src/components/Navbar.tsx', import.meta.url), 'utf8');
  const summary = readFileSync(new URL('../../src/components/WODEditor/WorkoutSummaryDrawer.tsx', import.meta.url), 'utf8');
  const view = readFileSync(new URL('../../src/components/WODEditor/WorkoutViewDrawer.tsx', import.meta.url), 'utf8');

  assert.equal(nav.includes('aria-label="User menu"'), false);
  assert.equal(nav.includes('aria-label={`${getDisplayName()} menu`}'), true);
  assert.equal(summary.includes('aria-label={`Workout Summary ${totalMovements}'), true);
  assert.equal(summary.includes('Expand workout summary'), false);
  assert.equal(view.includes('aria-label={`Workout Summary ${totalMovements}'), true);
});
