#!/usr/bin/env bash
# Apply migrations to a disposable database, seed one account per role, and
# check the seed refuses anything that is not local or the staging project.
# Credentials are generated here. They are not committed.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "DATABASE_URL is required (a disposable Postgres, never production)." >&2
  exit 1
fi

export PGOPTIONS="${PGOPTIONS:--c search_path=public,extensions}"

run_sql() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 "$@"; }

echo "Bootstrapping disposable database"
run_sql -f "$root/supabase/tests/bootstrap.sql"

echo "Applying migrations"
for migration in "$root"/supabase/migrations/*.sql; do
  echo "  $(basename "$migration")"
  run_sql -f "$migration"
done

expect_refuse() {
  local label="$1"
  shift
  if env "$@" node "$root/scripts/seed-role-accounts.js"; then
    echo "Expected the seed to refuse: ${label}" >&2
    exit 1
  fi
  echo "Refused: ${label}"
}

echo "Checking the seed refuses production and other targets"
expect_refuse "missing target" \
  -u NOSWEAT_SEED_TARGET \
  DATABASE_URL="$DATABASE_URL"
expect_refuse "production target" \
  NOSWEAT_SEED_TARGET=production DATABASE_URL="$DATABASE_URL"
expect_refuse "local target on a hosted host" \
  NOSWEAT_SEED_TARGET=local \
  DATABASE_URL="postgres://postgres.abcdefghijklmnopqrst@aws-1-eu-north-1.pooler.supabase.com:5432/postgres"
expect_refuse "staging target on localhost" \
  NOSWEAT_SEED_TARGET=staging \
  NOSWEAT_STAGING_PROJECT_REF=bbbbbbbbbbbbbbbbbbbb \
  SUPABASE_PROD_PROJECT_REF=aaaaaaaaaaaaaaaaaaaa \
  DATABASE_URL="$DATABASE_URL"
expect_refuse "staging ref equal to production" \
  NOSWEAT_SEED_TARGET=staging \
  NOSWEAT_STAGING_PROJECT_REF=aaaaaaaaaaaaaaaaaaaa \
  SUPABASE_PROD_PROJECT_REF=aaaaaaaaaaaaaaaaaaaa \
  DATABASE_URL="postgres://postgres.aaaaaaaaaaaaaaaaaaaa:secret@aws-1-eu-north-1.pooler.supabase.com:5432/postgres"
expect_refuse "database URL is the production project" \
  NOSWEAT_SEED_TARGET=staging \
  NOSWEAT_STAGING_PROJECT_REF=bbbbbbbbbbbbbbbbbbbb \
  SUPABASE_PROD_PROJECT_REF=aaaaaaaaaaaaaaaaaaaa \
  DATABASE_URL="postgres://postgres.aaaaaaaaaaaaaaaaaaaa:secret@aws-1-eu-north-1.pooler.supabase.com:5432/postgres"

stamp="$(date +%s)"
export NOSWEAT_SEED_TARGET=local
export SEED_OWNER_EMAIL="owner-${stamp}@role-demo.test"
export SEED_COACH_EMAIL="coach-${stamp}@role-demo.test"
export SEED_STAFF_EMAIL="staff-${stamp}@role-demo.test"
export SEED_MEMBER_EMAIL="member-${stamp}@role-demo.test"
export SEED_OWNER_PASSWORD="$(openssl rand -base64 18)"
export SEED_COACH_PASSWORD="$(openssl rand -base64 18)"
export SEED_STAFF_PASSWORD="$(openssl rand -base64 18)"
export SEED_MEMBER_PASSWORD="$(openssl rand -base64 18)"

echo "Seeding role accounts"
node "$root/scripts/seed-role-accounts.js"
echo "Seeding again to check it can be re-run"
node "$root/scripts/seed-role-accounts.js"

echo "Checking the demo gym and one profile per role"
run_sql <<SQL
DO \$\$
DECLARE
  gym_count int;
  owner_id uuid;
BEGIN
  SELECT count(*) INTO gym_count FROM public.gyms WHERE slug = 'role-demo' AND status = 'active';
  IF gym_count <> 1 THEN
    RAISE EXCEPTION 'expected 1 role-demo gym, found %', gym_count;
  END IF;

  SELECT g.owner_id INTO owner_id FROM public.gyms g WHERE g.slug = 'role-demo';

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = owner_id AND role = 'admin' AND lower(email) = lower('${SEED_OWNER_EMAIL}')
  ) THEN
    RAISE EXCEPTION 'owner profile is not the admin who owns role-demo';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.gyms g ON g.id = p.gym_id
    WHERE g.slug = 'role-demo' AND p.role = 'coach' AND lower(p.email) = lower('${SEED_COACH_EMAIL}')
  ) THEN
    RAISE EXCEPTION 'coach profile missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.gyms g ON g.id = p.gym_id
    WHERE g.slug = 'role-demo' AND p.role = 'staff' AND lower(p.email) = lower('${SEED_STAFF_EMAIL}')
  ) THEN
    RAISE EXCEPTION 'staff profile missing';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.profiles p
    JOIN public.gyms g ON g.id = p.gym_id
    WHERE g.slug = 'role-demo' AND p.role = 'member' AND lower(p.email) = lower('${SEED_MEMBER_EMAIL}')
  ) THEN
    RAISE EXCEPTION 'member profile missing';
  END IF;

  IF (
    SELECT count(*) FROM public.profiles p
    JOIN public.gyms g ON g.id = p.gym_id
    WHERE g.slug = 'role-demo' AND p.role IN ('admin', 'coach', 'staff', 'member')
  ) <> 4 THEN
    RAISE EXCEPTION 'expected exactly one profile for each role on role-demo';
  END IF;

  IF (
    SELECT count(*) FROM public.gym_schedule s
    JOIN public.gyms g ON g.id = s.gym_id
    WHERE g.slug = 'role-demo' AND s.is_active = true
  ) < 7 THEN
    RAISE EXCEPTION 'role-demo is missing the weekly demo classes';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.gym_memberships m
    JOIN public.gyms g ON g.id = m.gym_id
    WHERE g.slug = 'role-demo' AND m.slug = 'unlimited' AND m.is_active = true
  ) THEN
    RAISE EXCEPTION 'role-demo is missing the Unlimited membership plan';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.trial_memberships t
    JOIN public.profiles p ON p.id = t.user_id
    JOIN public.gyms g ON g.id = t.gym_id
    WHERE g.slug = 'role-demo'
      AND p.role = 'member'
      AND t.status = 'active'
      AND t.trial_end_date > now()
  ) THEN
    RAISE EXCEPTION 'the demo member does not have an active trial';
  END IF;
END \$\$;
SQL

echo "Role seed tests passed"
