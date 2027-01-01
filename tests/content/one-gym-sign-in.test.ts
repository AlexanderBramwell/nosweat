import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('each gym site has one sign-in form and no Coach Login label', () => {
  const modal = readFileSync(new URL('../../src/components/AuthModal/AuthModal.tsx', import.meta.url), 'utf8');
  const navbar = readFileSync(new URL('../../src/components/Navbar.tsx', import.meta.url), 'utf8');
  const stories = readFileSync(new URL('../../src/components/AuthModal/AuthModal.stories.tsx', import.meta.url), 'utf8');

  assert.equal(modal.includes('Coach Login'), false);
  assert.equal(modal.includes('isCoachLogin'), false);
  assert.equal(modal.includes('onCoachLoginClick'), false);
  assert.equal(navbar.includes('Coach Login'), false);
  assert.equal(navbar.includes('isCoachLogin'), false);
  assert.equal(stories.includes('CoachLogin'), false);
  assert.equal(modal.includes('Sign in to your account at this gym'), true);
});

test('after gym sign-in each role lands in its own area', () => {
  const modal = readFileSync(new URL('../../src/components/AuthModal/AuthModal.tsx', import.meta.url), 'utf8');
  assert.equal(modal.includes("role === 'admin'"), true);
  assert.equal(modal.includes("gymPath('/gym-admin')"), true);
  assert.equal(modal.includes("role === 'coach'"), true);
  assert.equal(modal.includes("role === 'coach' || role === 'staff'"), false);
  assert.equal(modal.includes("gymPath('/coach-view')"), true);
  assert.equal(modal.includes("gymPath('/dashboard')"), true);
});
