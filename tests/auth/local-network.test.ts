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

test('public pages do not call loopback or register a service worker', () => {
  const found: string[] = [];
  for (const dir of ['src', 'api']) filesUnder(new URL(dir, root).pathname, found);
  found.push(new URL('index.html', root).pathname);

  const banned = /https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])|wss?:\/\/(?:localhost|127\.0\.0\.1)|serviceWorker/;
  const hits = found.filter((path) => banned.test(readFileSync(path, 'utf8')));
  assert.deepEqual(hits, []);
});
