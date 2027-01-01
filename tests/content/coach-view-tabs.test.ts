import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('Coach View reuses the workouts header and tab styles', () => {
  const view = readFileSync(new URL('../../src/pages/CoachView.tsx', import.meta.url), 'utf8');
  const styles = readFileSync(new URL('../../src/pages/CoachDashboard.module.scss', import.meta.url), 'utf8');

  assert.equal(view.includes('styles.coachDashboardHeader'), true);
  assert.equal(view.includes('styles.navigationTabs'), true);
  assert.equal(view.includes('styles.navigationTab'), true);
  assert.equal(view.includes('styles.tabs'), false);
  assert.equal(view.includes('styles.tabActive'), false);
  assert.equal(view.includes('role="tablist"'), true);
  assert.equal(styles.includes('.coachDashboardHeader'), true);
  assert.equal(styles.includes('.navigationTabs'), true);
});
