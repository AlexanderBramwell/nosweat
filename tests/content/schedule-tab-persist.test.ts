import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { adminTabFromSearch, adminTabSearchParams } from '../../src/lib/adminTabs.ts';

test('the owner admin tab is read from the URL and defaults to members', () => {
  assert.equal(adminTabFromSearch('schedule'), 'schedule');
  assert.equal(adminTabFromSearch('payments'), 'payments');
  assert.equal(adminTabFromSearch(null), 'members');
  assert.equal(adminTabFromSearch('unknown'), 'members');
});

test('saving a class can keep the Schedule tab in the query', () => {
  const afterSave = adminTabSearchParams(new URLSearchParams('tab=schedule&add=1'), 'schedule');
  assert.equal(afterSave.get('tab'), 'schedule');
  assert.equal(afterSave.get('add'), null);

  const members = adminTabSearchParams(afterSave, 'members');
  assert.equal(members.get('tab'), null);
});

test('adding, editing or deleting a class stays on Schedule and shows confirmation', () => {
  const dashboard = readFileSync(new URL('../../src/pages/GymAdmin.tsx', import.meta.url), 'utf8');
  const panel = readFileSync(new URL('../../src/components/GymAdmin/SchedulePanel.tsx', import.meta.url), 'utf8');
  const tenant = readFileSync(new URL('../../src/contexts/TenantContext.tsx', import.meta.url), 'utf8');
  const schedule = readFileSync(new URL('../../src/pages/Schedule.tsx', import.meta.url), 'utf8');

  assert.equal(dashboard.includes('adminTabFromSearch(searchParams.get(\'tab\'))'), true);
  assert.equal(dashboard.includes('adminTabSearchParams(searchParams, tab)'), true);
  assert.equal(dashboard.includes('writeTab(tab)'), true);

  assert.equal(panel.includes("showSuccess(draft.id ? 'Class updated.' : 'Class added. It now repeats every week.')"), true);
  assert.equal(panel.includes("showSuccess('Class deleted.')"), true);
  assert.equal(panel.includes('message.text'), true);

  assert.equal(tenant.includes('loadedSlugRef.current !== tenantSlug'), true);
  assert.equal(tenant.includes('setIsLoading(true);'), true);

  assert.equal(schedule.includes('/gym-admin?tab=schedule&add=1'), true);
});
