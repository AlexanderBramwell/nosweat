import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the roadmap does not ask for votes or show vote counts', () => {
  const page = readFileSync(new URL('../../src/pages/platform/Roadmap.tsx', import.meta.url), 'utf8');
  assert.equal(page.includes('Sign in to vote'), false);
  assert.equal(page.includes('voteCount'), false);
  assert.equal(page.includes('feature_votes'), false);
  assert.equal(page.includes('Vote for'), false);
  assert.equal(page.includes('Roadmap'), true);
});
