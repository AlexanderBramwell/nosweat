import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the report-only script policy drops unsafe-inline and keeps Stripe', () => {
  const config = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'));
  const headers = config.headers[0].headers as { key: string; value: string }[];
  const enforced = headers.find((header) => header.key === 'Content-Security-Policy')?.value ?? '';
  const report = headers.find((header) => header.key === 'Content-Security-Policy-Report-Only')?.value ?? '';

  assert.equal(enforced.includes("script-src 'self' 'unsafe-inline'"), true);
  assert.equal(report.includes("script-src 'self' https://js.stripe.com https://m.stripe.network"), true);
  assert.equal(report.includes("script-src 'self' 'unsafe-inline'"), false);
  assert.equal(report.includes('https://hooks.stripe.com'), true);
  assert.equal(report.includes("style-src 'self' 'unsafe-inline'"), true);
});

test('owner custom CSS is recorded as a style element', () => {
  const note = readFileSync(new URL('../../docs/content-security-policy.md', import.meta.url), 'utf8');
  const theme = readFileSync(new URL('../../src/hooks/useTenantTheme.ts', import.meta.url), 'utf8');
  assert.equal(note.includes('tenant-custom-css'), true);
  assert.equal(theme.includes("customStyle.id = customStyleId"), true);
});
