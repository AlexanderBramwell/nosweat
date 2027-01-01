import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PNG } from 'pngjs';
import {
  compareStoryScreenshot,
  compareVisualRun,
  formatVisualReport,
} from '../../scripts/visual-compare.mjs';

function solidPng(width, height, colour) {
  const png = new PNG({ width, height });
  for (let i = 0; i < png.data.length; i += 4) {
    png.data[i] = colour[0];
    png.data[i + 1] = colour[1];
    png.data[i + 2] = colour[2];
    png.data[i + 3] = 255;
  }
  return PNG.sync.write(png);
}

test('identical Storybook screenshots match the stored baseline', () => {
  const image = solidPng(4, 4, [20, 20, 20]);
  const result = compareStoryScreenshot({ actualPng: image, baselinePng: image });
  assert.equal(result.ok, true);
  assert.equal(result.diffPixels, 0);
});

test('a missing baseline, a size change, or a pixel change fails the visual check', () => {
  const baseline = solidPng(4, 4, [20, 20, 20]);
  const missing = compareStoryScreenshot({ actualPng: baseline, baselinePng: null });
  assert.equal(missing.ok, false);
  assert.equal(missing.reason, 'missing-baseline');

  const resized = compareStoryScreenshot({
    actualPng: solidPng(5, 4, [20, 20, 20]),
    baselinePng: baseline,
  });
  assert.equal(resized.ok, false);
  assert.equal(resized.reason, 'size-mismatch');

  const changed = compareStoryScreenshot({
    actualPng: solidPng(4, 4, [220, 20, 20]),
    baselinePng: baseline,
    maxDiffPixels: 0,
  });
  assert.equal(changed.ok, false);
  assert.equal(changed.reason, 'pixel-diff');
});

test('the visual run fails a new story, a removed story, or a changed screenshot', () => {
  const ok = compareVisualRun({
    storyIds: ['story-a'],
    baselineIds: ['story-a'],
    results: [{ id: 'story-a', ok: true }],
  });
  assert.equal(ok.ok, true);

  const added = compareVisualRun({
    storyIds: ['story-a', 'story-b'],
    baselineIds: ['story-a'],
    results: [{ id: 'story-a', ok: true }, { id: 'story-b', ok: false, reason: 'missing-baseline' }],
  });
  assert.equal(added.ok, false);
  assert.deepEqual(added.missingBaselines, ['story-b']);

  const removed = compareVisualRun({
    storyIds: ['story-a'],
    baselineIds: ['story-a', 'story-b'],
    results: [{ id: 'story-a', ok: true }],
  });
  assert.equal(removed.ok, false);
  assert.deepEqual(removed.staleBaselines, ['story-b']);
});

test('the visual report names changed stories and how to accept a new baseline', () => {
  const report = formatVisualReport({
    checked: 149,
    matched: 148,
    changed: [{ id: 'common-button--primary', reason: 'pixel-diff', diffPixels: 120 }],
    missingBaselines: [],
    staleBaselines: [],
    loadFailures: [],
  });
  assert.match(report, /Stories screenshotted: 149/);
  assert.match(report, /common-button--primary: 120 pixels/);
  assert.match(report, /tests\/visual\/baselines/);
});

test('CI screenshots Storybook stories on the existing e2e job and waits for theme fonts', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const runner = readFileSync(new URL('../../scripts/run-visual.mjs', import.meta.url), 'utf8');
  const manifest = JSON.parse(readFileSync(new URL('../visual/baselines/manifest.json', import.meta.url), 'utf8'));
  assert.equal(workflow.includes('name: Visitor signup and class booking'), true);
  assert.equal(workflow.includes('npm run check:storybook-visual'), true);
  assert.equal(workflow.includes('node-version: 22'), true);
  assert.equal(workflow.includes('name: Typecheck, lint, unit tests and build'), true);
  assert.equal(workflow.includes('name: Anti-tech-debt guardrails'), true);
  assert.equal(workflow.includes('name: Logged-out RLS tests'), true);
  assert.equal(workflow.includes('name: Role seed on disposable Postgres'), true);
  const previewHead = readFileSync(new URL('../../.storybook/preview-head.html', import.meta.url), 'utf8');
  assert.equal(runner.includes('link[rel="stylesheet"][href*="fonts.googleapis.com"]'), true);
  assert.equal(runner.includes('document.fonts.ready'), true);
  assert.equal(runner.includes('16px Inter'), true);
  assert.equal(previewHead.includes('family=Inter'), true);
  assert.equal(runner.includes('setFixedTime'), true);
  assert.equal(runner.includes('iframe'), true);
  assert.equal(runner.includes('mask:'), true);
  assert.equal(manifest.stories.length > 0, true);
});
