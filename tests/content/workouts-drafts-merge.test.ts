import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const navbar = readFileSync(new URL('../../src/components/Navbar.tsx', import.meta.url), 'utf8');
const dashboard = readFileSync(new URL('../../src/pages/CoachDashboard.tsx', import.meta.url), 'utf8');
const app = readFileSync(new URL('../../src/App.tsx', import.meta.url), 'utf8');
const sidebar = readFileSync(new URL('../../src/components/BuilderSidebar/BuilderSidebar.tsx', import.meta.url), 'utf8');

test('the owner menu and workouts page say Workouts and keep the coach-dashboard route', () => {
  assert.equal(navbar.includes('Admin View'), false);
  assert.equal(navbar.includes('Workouts'), true);
  assert.equal(navbar.includes("gymPath('/coach-dashboard')"), true);
  assert.equal(dashboard.includes('>Workouts<') || dashboard.includes('>Workouts</h1>'), true);
  assert.equal(dashboard.includes('Admin View'), false);
  assert.equal(app.includes('path="/coach-dashboard"'), true);
  assert.equal(sidebar.includes("label: 'Workouts'"), true);
});

test('draft workouts live on Manage Workouts with edit, publish and delete', () => {
  assert.equal(dashboard.includes("activeTab === 'drafts'"), false);
  assert.equal(dashboard.includes("setActiveTab('drafts')"), false);
  assert.equal(dashboard.includes("openManage('drafts')"), true);
  assert.equal(dashboard.includes('Draft workouts'), true);
  assert.equal(dashboard.includes('label="Draft"'), true);
  assert.equal(dashboard.includes('handlePublishWorkout'), true);
  assert.equal(dashboard.includes('Publish'), true);
  assert.equal(dashboard.includes('handleDeleteWorkout'), true);
  assert.equal(dashboard.includes("manageFilter !== 'published'"), true);
});
