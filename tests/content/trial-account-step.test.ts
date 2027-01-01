import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { nextTrialStep } from '../../src/components/TrialModal/trialStep.ts';

test('a signed-in member skips the trial account step', () => {
  assert.equal(nextTrialStep(true), 3);
  assert.equal(nextTrialStep(false), 2);
});

test('the trial modal uses that step when the member continues', () => {
  const page = readFileSync(new URL('../../src/components/TrialModal/TrialModal.tsx', import.meta.url), 'utf8');
  assert.equal(page.includes('nextTrialStep(signedIn)'), true);
  assert.equal(page.includes('Continue to Card Setup'), true);
});

test('the trial screens do not say a member will be charged', () => {
  const form = readFileSync(new URL('../../src/components/StripeCardSetupForm/StripeCardSetupForm.tsx', import.meta.url), 'utf8');
  assert.equal(/you'll be charged|avoid being charged/i.test(form), false);
  assert.match(form, /After 7 days, your trial simply ends/);
});
