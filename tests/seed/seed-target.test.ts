import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { assertSeedTargetAllowed } from '../../scripts/lib/seed-target.js';

const localUrl = 'postgres://postgres:postgres@127.0.0.1:5432/postgres';
const stagingRef = 'bbbbbbbbbbbbbbbbbbbb';
const prodRef = 'aaaaaaaaaaaaaaaaaaaa';
const stagingUrl = `postgres://postgres.${stagingRef}:secret@aws-1-eu-north-1.pooler.supabase.com:5432/postgres`;
const prodUrl = `postgres://postgres.${prodRef}:secret@aws-1-eu-north-1.pooler.supabase.com:5432/postgres`;

test('local loopback is allowed', () => {
  assert.deepEqual(
    assertSeedTargetAllowed({ target: 'local', databaseUrl: localUrl }),
    { target: 'local', host: '127.0.0.1' },
  );
  assert.equal(
    assertSeedTargetAllowed({
      target: ' local ',
      databaseUrl: 'postgresql://postgres:postgres@localhost:54322/postgres',
    }).host,
    'localhost',
  );
});

test('production and unknown targets are refused', () => {
  assert.throws(
    () => assertSeedTargetAllowed({ target: 'production', databaseUrl: localUrl }),
    /Production is never seeded/,
  );
  assert.throws(
    () => assertSeedTargetAllowed({ target: '', databaseUrl: localUrl }),
    /NOSWEAT_SEED_TARGET/,
  );
  assert.throws(
    () => assertSeedTargetAllowed({ target: 'local', databaseUrl: '' }),
    /DATABASE_URL/,
  );
});

test('a local target cannot point at a hosted database', () => {
  assert.throws(
    () => assertSeedTargetAllowed({ target: 'local', databaseUrl: stagingUrl }),
    /not local/,
  );
});

test('staging is allowed only when the URL matches the staging ref and not production', () => {
  assert.deepEqual(
    assertSeedTargetAllowed({
      target: 'staging',
      databaseUrl: stagingUrl,
      stagingProjectRef: stagingRef,
      productionProjectRef: prodRef,
    }),
    { target: 'staging', host: 'aws-1-eu-north-1.pooler.supabase.com' },
  );

  assert.throws(
    () => assertSeedTargetAllowed({
      target: 'staging',
      databaseUrl: prodUrl,
      stagingProjectRef: stagingRef,
      productionProjectRef: prodRef,
    }),
    /production project/,
  );

  assert.throws(
    () => assertSeedTargetAllowed({
      target: 'staging',
      databaseUrl: stagingUrl,
      stagingProjectRef: prodRef,
      productionProjectRef: prodRef,
    }),
    /production project ref/,
  );

  assert.throws(
    () => assertSeedTargetAllowed({
      target: 'staging',
      databaseUrl: localUrl,
      stagingProjectRef: stagingRef,
      productionProjectRef: prodRef,
    }),
    /not a local database/,
  );

  assert.throws(
    () => assertSeedTargetAllowed({
      target: 'staging',
      databaseUrl: stagingUrl,
      stagingProjectRef: stagingRef,
    }),
    /SUPABASE_PROD_PROJECT_REF/,
  );
});

test('the seed script does not contain an email address or a password literal', () => {
  const source = readFileSync(new URL('../../scripts/seed-role-accounts.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/);
  assert.doesNotMatch(source, /password\s*[:=]\s*['"][^'"]+['"]/i);
});
