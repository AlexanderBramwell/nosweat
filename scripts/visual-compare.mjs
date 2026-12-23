// Pixel comparison for Storybook visual regression.
// A story fails when it has no baseline, the baseline is stale, the image
// size changes, or more than maxDiffPixels pixels differ.

import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';

export const DEFAULT_MAX_DIFF_PIXELS = 40;
export const DEFAULT_PIXEL_THRESHOLD = 0.2;

export function compareStoryScreenshot({
  actualPng,
  baselinePng,
  maxDiffPixels = DEFAULT_MAX_DIFF_PIXELS,
  pixelThreshold = DEFAULT_PIXEL_THRESHOLD,
}) {
  if (!baselinePng) {
    return { ok: false, reason: 'missing-baseline', diffPixels: null, diffPng: null };
  }

  const actual = PNG.sync.read(actualPng);
  const baseline = PNG.sync.read(baselinePng);
  if (actual.width !== baseline.width || actual.height !== baseline.height) {
    return {
      ok: false,
      reason: 'size-mismatch',
      diffPixels: null,
      diffPng: null,
      actualSize: { width: actual.width, height: actual.height },
      baselineSize: { width: baseline.width, height: baseline.height },
    };
  }

  const diff = new PNG({ width: actual.width, height: actual.height });
  const diffPixels = pixelmatch(
    actual.data,
    baseline.data,
    diff.data,
    actual.width,
    actual.height,
    { threshold: pixelThreshold },
  );

  return {
    ok: diffPixels <= maxDiffPixels,
    reason: diffPixels <= maxDiffPixels ? null : 'pixel-diff',
    diffPixels,
    diffPng: PNG.sync.write(diff),
  };
}

export function compareVisualRun({ storyIds, baselineIds, results }) {
  const missingBaselines = storyIds.filter((id) => !baselineIds.includes(id));
  const staleBaselines = baselineIds.filter((id) => !storyIds.includes(id));
  const changed = results.filter((result) => !result.ok);
  const loadFailures = results.filter((result) => result.reason === 'load-failure');
  return {
    ok: missingBaselines.length === 0
      && staleBaselines.length === 0
      && changed.length === 0
      && loadFailures.length === 0,
    missingBaselines,
    staleBaselines,
    changed,
    loadFailures,
  };
}

export function formatVisualReport({
  checked,
  matched,
  changed,
  missingBaselines,
  staleBaselines,
  loadFailures,
}) {
  const lines = [
    `Stories screenshotted: ${checked}`,
    `Matched baseline: ${matched}`,
    `Changed: ${changed.length}`,
    `Missing baselines: ${missingBaselines.length}`,
    `Stale baselines: ${staleBaselines.length}`,
    `Failed to load: ${loadFailures.length}`,
  ];
  if (changed.length > 0) {
    lines.push('Stories that differ from the baseline:');
    for (const result of changed) {
      const detail = result.diffPixels == null ? result.reason : `${result.diffPixels} pixels`;
      lines.push(`  ${result.id}: ${detail}`);
    }
  }
  if (missingBaselines.length > 0) {
    lines.push('Stories with no stored baseline:');
    for (const id of missingBaselines) lines.push(`  ${id}`);
  }
  if (staleBaselines.length > 0) {
    lines.push('Baselines for stories that no longer exist:');
    for (const id of staleBaselines) lines.push(`  ${id}`);
  }
  if (loadFailures.length > 0) {
    lines.push('Stories that failed to load:');
    for (const failure of loadFailures) lines.push(`  ${failure.id}: ${failure.error}`);
  }
  if (changed.length > 0 || missingBaselines.length > 0 || staleBaselines.length > 0) {
    lines.push('Accept a new baseline on the pull request by committing updated files under tests/visual/baselines/.');
  }
  return lines.join('\n');
}
