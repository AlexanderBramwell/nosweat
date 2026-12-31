import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

test('the Hobby function-count guardrail passes for the current api tree', () => {
  const result = spawnSync(process.execPath, ['scripts/check-api-function-count.mjs'], {
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.match(result.stdout, /would deploy 1 Serverless Function/);
});
