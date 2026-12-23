import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gymAwarePath } from '../../src/lib/gymPath.ts';

test('after gym signup, one click takes a new member to the gym dashboard', () => {
  const modal = readFileSync(new URL('../../src/components/AuthModal/AuthModal.tsx', import.meta.url), 'utf8');
  const completion = readFileSync(
    new URL('../../src/components/AuthModal/AuthCompletionScreen.tsx', import.meta.url),
    'utf8',
  );
  const smoke = readFileSync(new URL('../../e2e/visitor-signup-booking.spec.ts', import.meta.url), 'utf8');

  const signupStart = modal.indexOf('title="Account Created Successfully!"');
  const signupEnd = modal.indexOf('return completionContent;', signupStart);
  const signupBlock = modal.slice(signupStart, signupEnd);

  assert.equal(signupBlock.includes("buttonLabel={embedded ? 'Continue' : 'Go to Dashboard'}"), true);
  assert.equal(signupBlock.includes("navigate(gymPath('/dashboard'))"), true);
  assert.equal(signupBlock.includes('Check your email'), false);
  assert.equal(signupBlock.includes('Verify your account'), false);
  assert.equal(signupBlock.includes('Sign in and start training'), false);
  assert.equal(signupBlock.includes('Got It'), false);
  assert.equal(completion.includes('steps = []'), true);
  assert.equal(smoke.includes("name: 'Go to Dashboard'"), true);
  assert.equal(smoke.includes("page.goto(`/gym/${GYM_SLUG}/dashboard`)"), false);
  assert.equal(gymAwarePath('/dashboard', 'role-demo', false), '/gym/role-demo/dashboard');
});

test('password reset still lists the next steps and does not open the dashboard', () => {
  const modal = readFileSync(new URL('../../src/components/AuthModal/AuthModal.tsx', import.meta.url), 'utf8');
  const resetStart = modal.indexOf('title="Reset Email Sent!"');
  const resetEnd = modal.indexOf('return resetCompletionContent;', resetStart);
  const resetBlock = modal.slice(resetStart, resetEnd);

  assert.equal(resetBlock.includes('Check your email'), true);
  assert.equal(resetBlock.includes('buttonLabel="Got It"'), true);
  assert.equal(resetBlock.includes("gymPath('/dashboard')"), false);
});
