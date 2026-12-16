import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ownerCustomCss } from '../../src/hooks/ownerCustomCss.ts';

test('owner custom CSS drops @import and url()', () => {
  const css = [
    '@import "https://evil.example/x.css";',
    "@import url('https://evil.example/y.css');",
    '@IMPORT url(https://evil.example/z.css)',
    'h1 { color: #112233; }',
    'body { background: url(https://evil.example/a.png); }',
    'div { background-image: url("https://evil.example/b.png"); }',
    "p { list-style: URL ( 'https://evil.example/c.png' ); }",
  ].join('\n');

  const result = ownerCustomCss(css);
  assert.equal(result.toLowerCase().includes('@import'), false);
  assert.equal(result.toLowerCase().includes('url('), false);
  assert.equal(result.includes('https://evil.example'), false);
  assert.match(result, /h1 \{ color: #112233; \}/);
  assert.match(result, /background: none;/);
  assert.match(result, /background-image: none;/);
  assert.match(result, /list-style: none;/);
});

test('ordinary declarations are left as the owner wrote them', () => {
  const css = '.hero { color: #ff4f1f; font-size: 1.25rem; }';
  assert.equal(ownerCustomCss(css), css);
  assert.equal(ownerCustomCss(''), '');
});

test('the theme hook injects the handled CSS, not the raw value', () => {
  const hook = readFileSync(new URL('../../src/hooks/useTenantTheme.ts', import.meta.url), 'utf8');
  assert.match(hook, /customStyle\.textContent = ownerCustomCss\(branding\.custom_css\)/);
});
