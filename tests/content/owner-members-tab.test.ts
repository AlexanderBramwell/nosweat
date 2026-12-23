import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the owner dashboard has a Members tab that reuses member management', () => {
  const dashboard = readFileSync(new URL('../../src/pages/GymAdmin.tsx', import.meta.url), 'utf8');
  assert.equal(dashboard.includes("'members'"), true);
  assert.equal(dashboard.includes('<span>Members</span>'), true);
  assert.equal(dashboard.includes('title="Manage Members"'), true);
  assert.equal(dashboard.includes('UserManagement'), true);
});

test('member management no longer lives on the coach dashboard', () => {
  const coach = readFileSync(new URL('../../src/pages/CoachDashboard.tsx', import.meta.url), 'utf8');
  assert.equal(coach.includes('Manage Members'), false);
  assert.equal(coach.includes('Manage Staff'), false);
  assert.equal(coach.includes('UserManagement'), false);
});

test('the builder sidebar stays off the coach dashboard', () => {
  const layout = readFileSync(new URL('../../src/components/Layout.tsx', import.meta.url), 'utf8');
  assert.equal(layout.includes("'/coach-dashboard'"), true);
  assert.equal(layout.includes('!onCoachDashboard'), true);
});

test('Getting Started sends invite and member steps to the Members tab', () => {
  const checklist = readFileSync(new URL('../../src/components/GymAdmin/GettingStarted.tsx', import.meta.url), 'utf8');
  assert.equal(checklist.includes("id: 'coach', label: 'Invite a coach'"), true);
  assert.equal(checklist.includes("tab: 'members'"), true);
  assert.equal(checklist.includes('openInvite: true'), true);
});
