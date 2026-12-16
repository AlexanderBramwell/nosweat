import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the readiness checklist marks S.1 to S.19 and leaves sign-off undone', () => {
  const note = readFileSync(new URL('../../docs/security-readiness.md', import.meta.url), 'utf8');
  const steps = [
    ['S.1', 'Done'],
    ['S.2', 'Done'],
    ['S.3', 'Done'],
    ['S.4', 'Done'],
    ['S.5', 'Done'],
    ['S.6', 'Deferred'],
    ['S.7', 'Done'],
    ['S.8', 'Deferred'],
    ['S.9', 'Deferred'],
    ['S.10', 'Deferred'],
    ['S.11', 'Deferred'],
    ['S.12', 'Done'],
    ['S.13', 'Done'],
    ['S.14', 'Deferred'],
    ['S.15', 'Deferred'],
    ['S.16', 'Done'],
    ['S.17', 'Done'],
    ['S.18', 'Deferred'],
    ['S.19', 'Deferred'],
  ];
  for (const [id, mark] of steps) {
    assert.equal(note.includes(`| ${id} | ${mark} |`), true, id);
  }
  assert.equal(note.includes('Alex has not signed off'), true);
  assert.equal(note.includes('Alex has signed off'), false);
  assert.equal(note.includes('data processing agreement'), true);
  assert.equal(note.includes('still to do'), true);
  assert.equal(note.includes('never required'), true);
});
