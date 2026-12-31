import { readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

// Vercel Hobby allows 12 Serverless Functions. It builds a function for each
// supported file under api/, unless a path segment starts with "_" or ".",
// the file is a .d.ts, or it sits in node_modules.
const LIMIT = 12;
const EXTENSIONS = new Set(['.js', '.mjs', '.ts', '.tsx']);

function walk(dir, files) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, files);
    else if (entry.isFile()) files.push(path);
  }
}

function isVercelFunction(relPath) {
  if (!relPath.startsWith('api/')) return false;
  if (relPath.includes('/_') || relPath.includes('/.')) return false;
  if (relPath.includes('/node_modules/')) return false;
  if (relPath.endsWith('.d.ts')) return false;
  const dot = relPath.lastIndexOf('.');
  return dot !== -1 && EXTENSIONS.has(relPath.slice(dot));
}

const files = [];
walk('api', files);
const functions = files
  .map((file) => relative('.', file).split('\\').join('/'))
  .filter(isVercelFunction)
  .sort();

if (functions.length > LIMIT) {
  console.error(
    `api/ would deploy ${functions.length} Serverless Functions; Hobby allows ${LIMIT}.`,
  );
  for (const file of functions) console.error(`  ${file}`);
  process.exit(1);
}

console.log(
  `api/ would deploy ${functions.length} Serverless Function${functions.length === 1 ? '' : 's'} (Hobby limit ${LIMIT}).`,
);
for (const file of functions) console.log(`  ${file}`);
