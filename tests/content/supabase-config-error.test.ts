import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { missingSupabaseConfig, supabaseConfigMessage } from '../../src/lib/supabaseConfig.ts';

test('a missing Supabase URL is reported', () => {
  assert.deepEqual(
    missingSupabaseConfig({ anonKey: 'anon-key' }),
    ['VITE_SUPABASE_URL'],
  );
});

test('a missing browser key is reported when neither publishable nor anon key is set', () => {
  assert.deepEqual(
    missingSupabaseConfig({ url: 'https://example.supabase.co' }),
    ['VITE_SUPABASE_ANON_KEY'],
  );
});

test('a publishable key is enough when the anon key is unset', () => {
  assert.deepEqual(
    missingSupabaseConfig({
      url: 'https://example.supabase.co',
      publishableKey: 'sb_publishable_test',
    }),
    [],
  );
});

test('blank values count as missing', () => {
  assert.deepEqual(
    missingSupabaseConfig({ url: '  ', anonKey: '' }),
    ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'],
  );
});

test('the configuration message names the missing settings in British English', () => {
  assert.equal(
    supabaseConfigMessage(['VITE_SUPABASE_URL']),
    'VITE_SUPABASE_URL is missing. Add the missing value to the site configuration, then refresh the page.',
  );
  assert.equal(
    supabaseConfigMessage(['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY']),
    'VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are missing. Add the missing values to the site configuration, then refresh the page.',
  );
});

test('the app shows the configuration screen before loading Supabase', () => {
  const main = readFileSync(new URL('../../src/main.tsx', import.meta.url), 'utf8');
  const screen = readFileSync(new URL('../../src/components/common/ConfigError/ConfigError.tsx', import.meta.url), 'utf8');
  assert.equal(main.includes('missingSupabaseConfig'), true);
  assert.equal(main.includes('<ConfigError'), true);
  assert.equal(main.includes("import('./App.tsx')"), true);
  assert.equal(main.includes("import App from './App.tsx'"), false);
  assert.equal(screen.includes('This site is not configured yet'), true);
  assert.equal(screen.includes('style={{'), false);
  assert.equal(screen.includes("from '../index'"), false);
  assert.equal(screen.includes("from '../../../lib/supabase'"), false);
  assert.equal(screen.includes('supabaseConfig'), true);
});
