import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const files = [
  'README.md',
  'src/pages/platform/PlatformHome.tsx',
  'src/components/docs/docsData.ts',
  'src/components/guide/guideData.ts',
  'src/config/features.ts',
  'src/components/roadmap/roadmapData.ts',
];

test('pages and docs do not claim a waitlist or SMS', () => {
  for (const file of files) {
    const text = readFileSync(new URL(`../../${file}`, import.meta.url), 'utf8');
    assert.equal(/waitlist/i.test(text), false, file);
    assert.equal(/\bSMS\b/i.test(text), false, file);
  }
});
