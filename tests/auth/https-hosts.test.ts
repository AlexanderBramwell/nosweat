import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const root = new URL('../../', import.meta.url);

function filesUnder(dir: string, found: string[]) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) filesUnder(path, found);
    else if (/\.(ts|tsx|js|html)$/.test(name)) found.push(path);
  }
}

test('the public site does not link to plain HTTP on nosweat.fitness', () => {
  const found: string[] = [];
  for (const dir of ['src', 'api']) filesUnder(new URL(dir, root).pathname, found);
  found.push(new URL('index.html', root).pathname);

  const banned = /http:\/\/(?:www\.)?nosweat\.fitness/;
  const hits = found.filter((path) => banned.test(readFileSync(path, 'utf8')));
  assert.deepEqual(hits, []);
});

test('the HTTPS note records the hosts that still need a certificate', () => {
  const note = readFileSync(new URL('../../docs/https-hosts.md', import.meta.url), 'utf8');
  assert.equal(note.includes('www.nosweat.fitness'), true);
  assert.equal(note.includes('comet.nosweat.fitness'), true);
  assert.equal(note.includes('308'), true);
});
