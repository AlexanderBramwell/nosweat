import { spawnSync } from 'child_process';
import { readFileSync } from 'fs';
import { dirname, join, relative } from 'path';
import { fileURLToPath } from 'url';

// Compare ESLint findings with eslint-baseline.json.
// A new finding, or a higher count of a recorded one, fails the check.
// A lower count passes. Delete or reduce that entry so the baseline only falls.

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const eslintBin = join(root, 'node_modules', 'eslint', 'bin', 'eslint.js');
const baselinePath = join(root, 'eslint-baseline.json');

const result = spawnSync(process.execPath, [eslintBin, '.', '-f', 'json'], {
  cwd: root,
  encoding: 'utf8',
  maxBuffer: 32 * 1024 * 1024,
});

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}

let report;
try {
  report = JSON.parse(result.stdout);
} catch {
  if (result.stderr) process.stderr.write(result.stderr);
  console.error('ESLint did not return JSON.');
  process.exit(result.status || 1);
}

function firstLine(message) {
  const line = String(message || '').split('\n')[0].trim();
  return line || '(no message)';
}

function toPosix(filePath) {
  return relative(root, filePath).split('\\').join('/');
}

function keyOf(item) {
  return `${item.file}\0${item.rule}\0${item.message}`;
}

const actual = [];
let warnings = 0;
let errors = 0;
for (const file of report) {
  for (const message of file.messages) {
    if (message.severity === 1) warnings += 1;
    else if (message.severity === 2) errors += 1;
    else continue;
    actual.push({
      file: toPosix(file.filePath),
      rule: message.ruleId || 'parse',
      message: firstLine(message.message),
    });
  }
}

const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
const recorded = new Map();
for (const entry of baseline.entries) {
  recorded.set(keyOf(entry), entry.count);
}

const actualCounts = new Map();
for (const item of actual) {
  const key = keyOf(item);
  actualCounts.set(key, (actualCounts.get(key) || 0) + 1);
}

const raised = [];
for (const [key, count] of actualCounts) {
  const allowed = recorded.get(key) || 0;
  if (count > allowed) {
    const [file, rule, message] = key.split('\0');
    raised.push({ file, rule, message, count, allowed });
  }
}

const lowered = [];
for (const [key, allowed] of recorded) {
  const count = actualCounts.get(key) || 0;
  if (count < allowed) {
    const [file, rule, message] = key.split('\0');
    lowered.push({ file, rule, message, count, allowed });
  }
}

if (raised.length > 0) {
  console.error('ESLint failed. New findings are above the baseline.');
  console.error('Fix them in code. Do not add entries or raise a count.');
  for (const item of raised) {
    console.error(`  ${item.file}`);
    console.error(`    ${item.rule}: ${item.message}`);
    console.error(`    ${item.count} now, ${item.allowed} recorded`);
  }
  process.exit(1);
}

console.log(`ESLint passed. ${warnings} warning(s) and ${errors} error(s) are within the baseline.`);
if (lowered.length > 0) {
  console.log('These recorded counts are higher than the code and can be lowered:');
  for (const item of lowered) {
    console.log(`  ${item.file}`);
    console.log(`    ${item.rule}: ${item.message}`);
    console.log(`    ${item.count} now, ${item.allowed} recorded`);
  }
}
