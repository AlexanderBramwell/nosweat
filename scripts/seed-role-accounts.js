// Creates the role-demo gym and one test account per profile role.
// Emails and passwords come from the environment. This file must not contain either.
//
// Roles in the schema: member, staff, coach, admin.
// There is no separate owner role. The owner account is the admin who owns the gym.
// There is no platform super-admin role, so none is created.
//
// Refuses to connect unless the target is local or the staging project.

import { readFileSync, existsSync } from 'fs';
import { dirname, join, resolve } from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import { assertSeedTargetAllowed } from './lib/seed-target.js';

const { Client } = pg;

const GYM_SLUG = 'role-demo';
const GYM_NAME = 'Role Demo Gym';

const ACCOUNTS = [
  { key: 'OWNER', role: 'admin', ownsGym: true, fullName: 'Demo Owner', firstName: 'Demo', lastName: 'Owner' },
  { key: 'COACH', role: 'coach', ownsGym: false, fullName: 'Demo Coach', firstName: 'Demo', lastName: 'Coach' },
  { key: 'STAFF', role: 'staff', ownsGym: false, fullName: 'Demo Staff', firstName: 'Demo', lastName: 'Staff' },
  { key: 'MEMBER', role: 'member', ownsGym: false, fullName: 'Demo Member', firstName: 'Demo', lastName: 'Member' },
];

const FEATURES = [
  'class_booking',
  'wod_programming',
  'coach_profiles',
  'day_passes',
  'trial_memberships',
  'service_booking',
  'coach_analytics',
  'member_management',
];

const EMAIL = /^[^\s@]+@[^\s@]+$/;

function productionRefFromDisk() {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  const refFile = join(root, 'supabase', '.temp', 'project-ref');
  if (!existsSync(refFile)) return '';
  return readFileSync(refFile, 'utf8').trim();
}

function accountFromEnv(env, account) {
  const email = String(env[`SEED_${account.key}_EMAIL`] || '').trim().toLowerCase();
  const password = String(env[`SEED_${account.key}_PASSWORD`] || '');
  if (!EMAIL.test(email)) {
    throw new Error(`SEED_${account.key}_EMAIL must be an email address. It is not committed.`);
  }
  if (password.length < 8) {
    throw new Error(`SEED_${account.key}_PASSWORD must be at least 8 characters. It is not committed.`);
  }
  return { ...account, email, password };
}

function accountsFromEnv(env) {
  const accounts = ACCOUNTS.map((account) => accountFromEnv(env, account));
  const emails = accounts.map((account) => account.email);
  if (new Set(emails).size !== emails.length) {
    throw new Error('Each seeded role needs its own email address.');
  }
  return accounts;
}

// A row written straight into auth.users is not a user GoTrue will sign in.
// When this runs against the local stack, ask GoTrue to create the account so
// the password, audience and identity match what the login page expects.
async function upsertUserViaGotrue(client, account) {
  const base = String(process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base || !key) return null;

  const headers = {
    apikey: key,
    Authorization: `Bearer ${key}`,
    'Content-Type': 'application/json',
  };
  const created = await fetch(`${base}/auth/v1/admin/users`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      email: account.email,
      password: account.password,
      email_confirm: true,
      user_metadata: { name: account.fullName },
    }),
  });
  if (created.ok) {
    const body = await created.json();
    if (!body.id) throw new Error(`Auth did not return an id for the ${account.role} account.`);
    return body.id;
  }

  const failure = await created.text();
  const existing = await client.query(
    `SELECT id FROM auth.users WHERE lower(email::text) = lower($1::text)`,
    [account.email],
  );
  if (!existing.rows[0]) {
    throw new Error(`Could not create the ${account.role} account. ${failure}`);
  }
  const updated = await fetch(`${base}/auth/v1/admin/users/${existing.rows[0].id}`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      password: account.password,
      email_confirm: true,
      user_metadata: { name: account.fullName },
    }),
  });
  if (!updated.ok) {
    throw new Error(`Could not update the ${account.role} account. ${await updated.text()}`);
  }
  return existing.rows[0].id;
}

async function upsertUser(client, account) {
  const viaGotrue = await upsertUserViaGotrue(client, account);
  if (viaGotrue) return viaGotrue;

  const inserted = await client.query(
    `INSERT INTO auth.users (
       instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
       raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
       confirmation_token, email_change, email_change_token_new, recovery_token
     )
     SELECT
       '00000000-0000-0000-0000-000000000000',
       gen_random_uuid(),
       'authenticated',
       'authenticated',
       $1::text,
       extensions.crypt($2, extensions.gen_salt('bf')),
       now(),
       '{"provider":"email","providers":["email"]}'::jsonb,
       jsonb_build_object('name', $3::text),
       now(),
       now(),
       '',
       '',
       '',
       ''
     -- email is varchar on the local Supabase stack and text in the disposable
     -- role-seed database. Cast both uses, or Postgres cannot type $1.
     WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE lower(email::text) = lower($1::text))
     RETURNING id`,
    [account.email, account.password, account.fullName],
  );

  if (inserted.rows[0]) return inserted.rows[0].id;

  const updated = await client.query(
    `UPDATE auth.users
     SET encrypted_password = extensions.crypt($2, extensions.gen_salt('bf')),
         email_confirmed_at = COALESCE(email_confirmed_at, now()),
         updated_at = now()
     WHERE lower(email::text) = lower($1::text)
     RETURNING id`,
    [account.email, account.password],
  );
  if (!updated.rows[0]) {
    throw new Error(`Could not create the ${account.role} account.`);
  }
  return updated.rows[0].id;
}

async function ensureIdentity(client, userId, email) {
  const columns = await client.query(
    `SELECT column_name, is_generated
     FROM information_schema.columns
     WHERE table_schema = 'auth' AND table_name = 'identities'`,
  );
  if (columns.rows.length === 0) return;

  const writable = new Set(
    columns.rows.filter((row) => row.is_generated !== 'ALWAYS').map((row) => row.column_name),
  );
  if (!writable.has('user_id') || !writable.has('provider')) return;

  const existing = await client.query(
    `SELECT 1 FROM auth.identities WHERE user_id = $1 AND provider = 'email' LIMIT 1`,
    [userId],
  );
  if (existing.rowCount) return;

  const identityData = { sub: userId, email, email_verified: true };
  const spec = [
    ['user_id', userId],
    ['provider', 'email'],
    ['provider_id', userId],
    ['identity_data', JSON.stringify(identityData)],
    ['email', email],
  ];
  const cols = [];
  const params = [];
  for (const [column, value] of spec) {
    if (!writable.has(column)) continue;
    cols.push(column);
    params.push(value);
  }
  const placeholders = params.map((_, index) => `$${index + 1}`);
  const identityDataIndex = cols.indexOf('identity_data');
  if (identityDataIndex >= 0) placeholders[identityDataIndex] += '::jsonb';

  await client.query(
    `INSERT INTO auth.identities (${cols.join(', ')})
     VALUES (${placeholders.join(', ')})`,
    params,
  );
}

async function upsertGym(client, ownerId, ownerEmail) {
  const result = await client.query(
    `INSERT INTO public.gyms (name, slug, owner_id, status, contact_email, country, timezone)
     VALUES ($1, $2, $3, 'active', $4, 'GB', 'Europe/London')
     ON CONFLICT (slug) DO UPDATE SET
       name = EXCLUDED.name,
       owner_id = EXCLUDED.owner_id,
       status = 'active',
       contact_email = EXCLUDED.contact_email,
       updated_at = now()
     RETURNING id`,
    [GYM_NAME, GYM_SLUG, ownerId, ownerEmail],
  );
  return result.rows[0].id;
}

async function upsertProfile(client, account, userId, gymId) {
  await client.query(
    `INSERT INTO public.profiles (id, email, full_name, first_name, last_name, role, gym_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (id) DO UPDATE SET
       email = EXCLUDED.email,
       full_name = EXCLUDED.full_name,
       first_name = EXCLUDED.first_name,
       last_name = EXCLUDED.last_name,
       role = EXCLUDED.role,
       gym_id = EXCLUDED.gym_id`,
    [userId, account.email, account.fullName, account.firstName, account.lastName, account.role, gymId],
  );
}

const DEMO_CLASSES = [
  ...['monday', 'tuesday', 'wednesday', 'thursday', 'friday'].flatMap((day) => [
    { day_of_week: day, start_time: '06:00', end_time: '07:00', class_name: 'Group Training', max_capacity: 16 },
    { day_of_week: day, start_time: '17:30', end_time: '18:30', class_name: 'Group Training', max_capacity: 16 },
  ]),
  { day_of_week: 'saturday', start_time: '09:00', end_time: '10:00', class_name: 'Group Training', max_capacity: 16 },
  { day_of_week: 'saturday', start_time: '10:00', end_time: '11:00', class_name: 'Open Gym', max_capacity: 20 },
];

async function ensureBrandingAndFeatures(client, gymId) {
  await client.query(
    `INSERT INTO public.gym_branding (gym_id, hero_headline, hero_subtitle)
     VALUES ($1, $2, 'A gym used to sign in as each role.')
     ON CONFLICT (gym_id) DO NOTHING`,
    [gymId, GYM_NAME],
  );

  for (const feature of FEATURES) {
    await client.query(
      `INSERT INTO public.gym_features (gym_id, feature_key, enabled, enabled_at)
       VALUES ($1, $2, true, now())
       ON CONFLICT (gym_id, feature_key) DO UPDATE SET enabled = true`,
      [gymId, feature],
    );
  }
}

async function ensureDemoSchedule(client, gymId) {
  for (const entry of DEMO_CLASSES) {
    await client.query(
      `INSERT INTO public.gym_schedule (gym_id, day_of_week, start_time, end_time, class_name, max_capacity, is_active)
       SELECT $1, $2, $3::time, $4::time, $5, $6, true
       WHERE NOT EXISTS (
         SELECT 1 FROM public.gym_schedule
         WHERE gym_id = $1
           AND day_of_week = $2
           AND start_time = $3::time
           AND class_name = $5
       )`,
      [gymId, entry.day_of_week, entry.start_time, entry.end_time, entry.class_name, entry.max_capacity],
    );
  }
}

async function ensureDemoMembershipPlan(client, gymId) {
  await client.query(
    `INSERT INTO public.gym_memberships (gym_id, slug, display_name, description, price_pence, billing_period, features, sort_order, is_active)
     VALUES ($1, 'unlimited', 'Unlimited', 'Full access to every class', 7000, 'monthly', ARRAY['All classes'], 0, true)
     ON CONFLICT (gym_id, slug) DO UPDATE SET
       display_name = EXCLUDED.display_name,
       description = EXCLUDED.description,
       price_pence = EXCLUDED.price_pence,
       billing_period = EXCLUDED.billing_period,
       is_active = true,
       updated_at = now()`,
    [gymId],
  );
}

async function ensureMemberTrial(client, gymId, memberId) {
  await client.query(
    `INSERT INTO public.trial_memberships (user_id, gym_id, status, trial_start_date, trial_end_date, auto_convert_enabled)
     VALUES ($1, $2, 'active', now(), now() + interval '30 days', false)
     ON CONFLICT (user_id) DO UPDATE SET
       gym_id = EXCLUDED.gym_id,
       status = 'active',
       trial_end_date = GREATEST(public.trial_memberships.trial_end_date, now() + interval '30 days'),
       updated_at = now()`,
    [memberId, gymId],
  );
}

async function verify(client, accounts) {
  const gym = await client.query(
    `SELECT id, owner_id FROM public.gyms WHERE slug = $1 AND status = 'active'`,
    [GYM_SLUG],
  );
  if (gym.rowCount !== 1) {
    throw new Error(`Expected one active ${GYM_SLUG} gym.`);
  }

  const owner = accounts.find((account) => account.ownsGym);
  for (const account of accounts) {
    const profile = await client.query(
      `SELECT id, role, gym_id FROM public.profiles WHERE lower(email) = lower($1)`,
      [account.email],
    );
    if (profile.rowCount !== 1) {
      throw new Error(`Expected one profile for the ${account.role} account.`);
    }
    const row = profile.rows[0];
    if (row.role !== account.role || row.gym_id !== gym.rows[0].id) {
      throw new Error(`The ${account.role} profile is not on ${GYM_SLUG}.`);
    }
    if (account.ownsGym && gym.rows[0].owner_id !== row.id) {
      throw new Error('The owner account does not own the demo gym.');
    }
  }

  if (!owner) throw new Error('The seed has no owner account.');
}

export async function seedRoleAccounts(env = process.env) {
  const productionProjectRef = String(env.SUPABASE_PROD_PROJECT_REF || '').trim() || productionRefFromDisk();
  assertSeedTargetAllowed({
    target: env.NOSWEAT_SEED_TARGET,
    databaseUrl: env.DATABASE_URL,
    stagingProjectRef: env.NOSWEAT_STAGING_PROJECT_REF,
    productionProjectRef,
  });

  const accounts = accountsFromEnv(env);
  const client = new Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL search_path TO public, extensions, auth');

    const ids = new Map();
    for (const account of accounts) {
      const userId = await upsertUser(client, account);
      ids.set(account.key, userId);
      await ensureIdentity(client, userId, account.email);
    }

    const owner = accounts.find((account) => account.ownsGym);
    const gymId = await upsertGym(client, ids.get(owner.key), owner.email);

    for (const account of accounts) {
      await upsertProfile(client, account, ids.get(account.key), gymId);
    }
    await ensureBrandingAndFeatures(client, gymId);
    await ensureDemoSchedule(client, gymId);
    await ensureDemoMembershipPlan(client, gymId);
    await ensureMemberTrial(client, gymId, ids.get('MEMBER'));
    await verify(client, accounts);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }

  return {
    gym: GYM_SLUG,
    roles: accounts.map((account) => ({ role: account.role, ownsGym: account.ownsGym, email: account.email })),
  };
}

const isDirectRun = process.argv[1]
  && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  seedRoleAccounts()
    .then((result) => {
      const lines = result.roles.map((account) =>
        `${account.ownsGym ? 'owner (admin)' : account.role}: ${account.email}`,
      );
      console.log(`Seeded ${result.gym}.`);
      console.log(lines.join('\n'));
    })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : 'Seed failed.');
      process.exit(1);
    });
}
