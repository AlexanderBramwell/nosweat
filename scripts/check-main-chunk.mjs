// The audit's main chunk was 790.84 kB because every route lived in the entry.
// src/App.tsx loads each route with React.lazy. This check keeps the entry
// clearly under that figure. Vite reports kilobytes as bytes / 1000.
import { readdirSync, statSync } from 'node:fs';

const assets = new URL('../dist/assets/', import.meta.url);
const names = readdirSync(assets).filter((name) => /^index-.*\.js$/.test(name));
if (names.length !== 1) {
  console.error(`Expected one main chunk (index-*.js), found ${names.length}: ${names.join(', ') || 'none'}`);
  process.exit(1);
}

const bytes = statSync(new URL(names[0], assets)).size;
const kilobytes = bytes / 1000;
// Clearly under the audit's 790.84 kB, with room above the measured ~238 kB.
const ceiling = 400;

console.log(`Main chunk ${names[0]}: ${kilobytes.toFixed(2)} kB (${bytes} bytes). Audit was 790.84 kB.`);
if (kilobytes >= ceiling) {
  console.error(`The main chunk is ${kilobytes.toFixed(2)} kB. It must stay under ${ceiling} kB, clearly below 790.84 kB.`);
  process.exit(1);
}
