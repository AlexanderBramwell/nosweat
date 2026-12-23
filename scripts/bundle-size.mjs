// Main-chunk budget after step 3.8. Vite reports kilobytes as bytes / 1000.
// The measured entry is about 238.33 kB. The budget sits just above that.

export const MAIN_CHUNK_BUDGET_KB = 260;

export function kilobytesFromBytes(bytes) {
  return bytes / 1000;
}

export function findMainChunk(names) {
  const matches = names.filter((name) => /^index-.*\.js$/.test(name));
  if (matches.length !== 1) {
    throw new Error(
      `Expected one main chunk (index-*.js), found ${matches.length}: ${matches.join(', ') || 'none'}`,
    );
  }
  return matches[0];
}

export function evaluateMainChunkBudget({ rawBytes, gzipBytes, budgetKb = MAIN_CHUNK_BUDGET_KB }) {
  const rawKb = kilobytesFromBytes(rawBytes);
  const gzipKb = kilobytesFromBytes(gzipBytes);
  const overBudget = rawKb > budgetKb;
  return {
    rawBytes,
    gzipBytes,
    rawKb,
    gzipKb,
    budgetKb,
    overBudget,
  };
}

export function formatMainChunkReport(fileName, result) {
  const raw = `${result.rawKb.toFixed(2)} kB (${result.rawBytes} bytes)`;
  const gzip = `${result.gzipKb.toFixed(2)} kB (${result.gzipBytes} bytes)`;
  return [
    `Main chunk ${fileName}: ${raw} raw, ${gzip} gzip.`,
    `Budget: ${result.budgetKb} kB raw.`,
  ].join('\n');
}
