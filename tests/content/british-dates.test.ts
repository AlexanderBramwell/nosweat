import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const src = new URL('../../src/', import.meta.url);

test('every date a person reads is in British order', () => {
  const wrong = (readdirSync(src, { recursive: true }) as string[])
    .filter((path) => /\.tsx?$/.test(path))
    .filter((path) => /toLocaleDateString\((?!'en-GB')/.test(readFileSync(new URL(path, src), 'utf8')));
  assert.deepEqual(wrong, []);
});
