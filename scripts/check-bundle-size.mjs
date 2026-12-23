// Fail CI if the built main JS chunk grows past the 260 kB raw budget.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import {
  evaluateMainChunkBudget,
  findMainChunk,
  formatMainChunkReport,
} from './bundle-size.mjs';

const assets = new URL('../dist/assets/', import.meta.url);

let fileName;
try {
  fileName = findMainChunk(readdirSync(assets));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

const fileUrl = new URL(fileName, assets);
const rawBytes = statSync(fileUrl).size;
const gzipBytes = gzipSync(readFileSync(fileUrl)).length;
const result = evaluateMainChunkBudget({ rawBytes, gzipBytes });

console.log(formatMainChunkReport(fileName, result));

if (result.overBudget) {
  console.error(
    `The main chunk is ${result.rawKb.toFixed(2)} kB raw. It must stay at or under ${result.budgetKb} kB.`,
  );
  process.exit(1);
}
