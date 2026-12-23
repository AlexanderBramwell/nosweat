import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  MAIN_CHUNK_BUDGET_KB,
  evaluateMainChunkBudget,
  findMainChunk,
  formatMainChunkReport,
  kilobytesFromBytes,
} from '../../scripts/bundle-size.mjs';

test('the main chunk budget sits just above the post-split size', () => {
  assert.equal(MAIN_CHUNK_BUDGET_KB, 260);
  assert.equal(kilobytesFromBytes(238327), 238.327);
});

test('the budget check finds one main chunk and fails when it grows past 260 kB', () => {
  assert.equal(findMainChunk(['index-abc.js', 'Dashboard-xyz.js']), 'index-abc.js');
  assert.throws(() => findMainChunk(['Dashboard-xyz.js']), /Expected one main chunk/);
  assert.throws(() => findMainChunk(['index-a.js', 'index-b.js']), /found 2/);

  const within = evaluateMainChunkBudget({ rawBytes: 238327, gzipBytes: 77070 });
  assert.equal(within.overBudget, false);
  assert.equal(within.rawKb.toFixed(2), '238.33');
  assert.match(formatMainChunkReport('index-abc.js', within), /238\.33 kB \(238327 bytes\) raw/);
  assert.match(formatMainChunkReport('index-abc.js', within), /77\.07 kB \(77070 bytes\) gzip/);
  assert.match(formatMainChunkReport('index-abc.js', within), /Budget: 260 kB raw/);

  const over = evaluateMainChunkBudget({ rawBytes: 260001, gzipBytes: 80000 });
  assert.equal(over.overBudget, true);
});

test('CI runs the bundle-size budget after the build and keeps the existing job name', () => {
  const workflow = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const pkg = readFileSync(new URL('../../package.json', import.meta.url), 'utf8');
  assert.equal(workflow.includes('name: Typecheck, lint, unit tests and build'), true);
  assert.equal(workflow.includes('npm run check:bundle-size'), true);
  assert.equal(workflow.indexOf('npm run build') < workflow.indexOf('npm run check:bundle-size'), true);
  assert.equal(pkg.includes('"check:bundle-size": "node scripts/check-bundle-size.mjs"'), true);
});
