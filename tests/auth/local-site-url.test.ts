import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the local auth site URL is the Vite dev server, not a Codespace host', () => {
  const config = readFileSync(new URL('../../supabase/config.toml', import.meta.url), 'utf8');
  assert.equal(config.includes('site_url = "http://localhost:5173"'), true);
  assert.equal(config.includes('urban-zebra-pj9945gx446v27wp9-5173.app.github.dev'), false);
  assert.equal(/site_url = "https:\/\/[^"]*app\.github\.dev"/.test(config), false);
});
