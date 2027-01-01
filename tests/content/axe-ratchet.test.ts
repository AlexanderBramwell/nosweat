import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { compareAxeRatchet, formatAxeRatchetReport } from '../../scripts/axe-ratchet.mjs';

const baseline = {
  failingCount: 2,
  failingStoryIds: ['story-a', 'story-b'],
};

test('the axe ratchet allows the stored failures and a lower count', () => {
  const same = compareAxeRatchet({
    failingIds: ['story-a', 'story-b'],
    loadFailureIds: [],
    baseline,
  });
  assert.equal(same.ok, true);

  const fewer = compareAxeRatchet({
    failingIds: ['story-a'],
    loadFailureIds: [],
    baseline,
  });
  assert.equal(fewer.ok, true);
  assert.equal(fewer.failingCount, 1);
});

test('the axe ratchet fails a new failing story, a higher count, or a load failure', () => {
  const replaced = compareAxeRatchet({
    failingIds: ['story-a', 'story-c'],
    loadFailureIds: [],
    baseline,
  });
  assert.equal(replaced.ok, false);
  assert.deepEqual(replaced.newFailures, ['story-c']);

  const more = compareAxeRatchet({
    failingIds: ['story-a', 'story-b', 'story-c'],
    loadFailureIds: [],
    baseline,
  });
  assert.equal(more.ok, false);
  assert.equal(more.overCount, true);

  const unloaded = compareAxeRatchet({
    failingIds: ['story-a'],
    loadFailureIds: ['story-b'],
    baseline,
  });
  assert.equal(unloaded.ok, false);
});

test('the CI summary names totals, the ratchet limit, and new rule IDs', () => {
  const report = formatAxeRatchetReport({
    checked: 150,
    failing: 50,
    passing: 100,
    baselineCount: 46,
    newFailures: [{ id: 'common-button--primary', violations: [{ id: 'color-contrast' }] }],
    loadFailures: [],
  });
  assert.match(report, /Stories tested: 150/);
  assert.match(report, /Passing: 100/);
  assert.match(report, /Failing: 50/);
  assert.match(report, /Ratchet limit: 46/);
  assert.match(report, /common-button--primary: color-contrast/);
});

test('the stored ratchet lists 46 failing story IDs and CI runs it on the existing e2e job', () => {
  const stored = JSON.parse(readFileSync(new URL('../a11y/axe-ratchet.json', import.meta.url), 'utf8'));
  const workflow = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');
  assert.equal(stored.failingCount, 46);
  assert.equal(stored.failingStoryIds.length, 46);
  assert.equal(workflow.includes('name: Visitor signup and class booking'), true);
  assert.equal(workflow.includes('npm run check:storybook-axe'), true);
  assert.equal(workflow.includes('node-version: 22'), true);
  assert.equal(workflow.includes('name: Typecheck, lint, unit tests and build'), true);
  assert.equal(workflow.includes('name: Anti-tech-debt guardrails'), true);
  assert.equal(workflow.includes('name: Logged-out RLS tests'), true);
  assert.equal(workflow.includes('name: Role seed on disposable Postgres'), true);
});

test('the axe runner waits for theme fonts before measuring contrast', () => {
  const runner = readFileSync(new URL('../../scripts/run-axe.mjs', import.meta.url), 'utf8');
  assert.equal(runner.includes('link[rel="stylesheet"][href*="fonts.googleapis.com"]'), true);
  assert.equal(runner.includes('document.fonts.ready'), true);
  assert.equal(runner.includes('animation: none'), true);
});
