import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('Invite a coach in Getting Started opens the invite form in the owner area', () => {
  const checklist = readFileSync(new URL('../../src/components/GymAdmin/GettingStarted.tsx', import.meta.url), 'utf8');
  const dashboard = readFileSync(new URL('../../src/pages/GymAdmin.tsx', import.meta.url), 'utf8');
  const members = readFileSync(new URL('../../src/components/UserManagement/UserManagement.tsx', import.meta.url), 'utf8');
  const invite = readFileSync(new URL('../../src/services/userManagementService.ts', import.meta.url), 'utf8');

  assert.equal(checklist.includes("id: 'coach', label: 'Invite a coach'"), true);
  assert.equal(checklist.includes('openInvite: true'), true);
  assert.equal(checklist.includes("tab: 'schedule'"), true);
  assert.equal(checklist.includes("id: 'schedule', label: 'Add your first class', completed: ownerHasSetSchedule(schedule), tab: 'settings'"), false);

  assert.equal(dashboard.includes('setOpenCoachInvite(Boolean(options?.openInvite))'), true);
  assert.equal(dashboard.includes('openInvite={openCoachInvite}'), true);
  assert.equal(dashboard.includes('title="Manage Staff"'), true);
  assert.equal(dashboard.includes('title="Manage Members"'), true);

  const membersBlock = dashboard.slice(
    dashboard.indexOf("{activeTab === 'members' && ("),
    dashboard.indexOf("{activeTab === 'memberships' && <MembershipsPanel />}"),
  );
  assert.equal(membersBlock.includes('hideInvite'), true);
  assert.equal(membersBlock.includes('openInvite={openCoachInvite}'), true);
  assert.equal(membersBlock.indexOf('title="Manage Members"') < membersBlock.indexOf('hideInvite'), true);
  assert.equal(membersBlock.indexOf('title="Manage Staff"') < membersBlock.indexOf('openInvite={openCoachInvite}'), true);

  assert.equal(members.includes('openInvite?: boolean'), true);
  assert.equal(members.includes("role: 'coach'"), true);
  assert.equal(invite.includes('/api/users/invite'), true);
});
