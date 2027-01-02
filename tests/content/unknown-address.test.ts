import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const app = readFileSync(new URL('../../src/App.tsx', import.meta.url), 'utf8');

test('a mistyped address goes home instead of showing an empty page', () => {
  assert.match(app, /path="\*" element=\{<Navigate to=\{gymPath\('\/'\)\} replace \/>\}/);
  assert.match(app, /path="\*" element=\{<Navigate to="\/" replace \/>\}/);
});
