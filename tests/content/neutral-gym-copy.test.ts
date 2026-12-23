import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('new gym seed, membership names and the logo label are not CrossFit branding', () => {
  const onboarding = readFileSync(new URL('../../src/pages/platform/Onboarding.tsx', import.meta.url), 'utf8');
  const navbar = readFileSync(new URL('../../src/components/Navbar.tsx', import.meta.url), 'utf8');

  assert.equal(/CrossFit/i.test(onboarding), false);
  const starter = readFileSync(new URL('../../src/lib/gettingStarted.ts', import.meta.url), 'utf8');
  assert.equal(onboarding.includes("display_name: 'Unlimited'"), true);
  assert.equal(onboarding.includes("title: 'Group Training'"), true);
  assert.equal(onboarding.includes('STARTER_SCHEDULE'), true);
  assert.equal(starter.includes("class_name: 'Group Training'"), true);
  assert.equal(navbar.includes('>Affiliate<'), false);
  assert.equal(navbar.includes('>Fitness<'), true);
});
