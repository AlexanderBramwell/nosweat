import { readdirSync } from 'fs';
import { join } from 'path';
import { spawnSync } from 'child_process';

// Node's test runner, the same one used for API tests. Passes when tests/
// has no *.test.ts files yet, and fails when a test fails.

function findTests(dir, found) {
  let names;
  try {
    names = readdirSync(dir, { withFileTypes: true });
  } catch (err) {
    if (err && err.code === 'ENOENT') return;
    throw err;
  }
  for (const entry of names) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) findTests(path, found);
    else if (entry.isFile() && entry.name.endsWith('.test.ts')) found.push(path);
  }
}

const found = [];
findTests('tests', found);

if (found.length === 0) {
  console.log('No unit tests under tests/ yet. The check passes until a *.test.ts file is added.');
  process.exit(0);
}

const result = spawnSync(process.execPath, ['--import', 'tsx', '--test', ...found], {
  stdio: 'inherit',
});
process.exit(result.status === null ? 1 : result.status);
