#!/usr/bin/env bash
# Apply every migration to a disposable database and run the logged-out RLS tests.
# Uses DATABASE_URL when set (CI). Otherwise creates a local database with the
# Postgres superuser. Never points at a hosted NoSweat project.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"

if grep -R --include='*.sql' -n "testtest123" "$root/supabase/migrations"; then
  echo "A production migration still seeds the test password." >&2
  exit 1
fi

export PGOPTIONS="${PGOPTIONS:--c search_path=public,extensions}"

if [[ -n "${DATABASE_URL:-}" ]]; then
  run_sql() { psql "$DATABASE_URL" -v ON_ERROR_STOP=1 "$@"; }
else
  if [[ "$(id -un)" == "postgres" ]]; then
    dropdb --if-exists nosweat_rls
    createdb nosweat_rls
    run_sql() { psql -d nosweat_rls -v ON_ERROR_STOP=1 "$@"; }
  else
    sudo -u postgres dropdb --if-exists nosweat_rls
    sudo -u postgres createdb nosweat_rls
    run_sql() { sudo -u postgres psql -d nosweat_rls -v ON_ERROR_STOP=1 "$@"; }
  fi
fi

echo "Bootstrapping disposable database"
run_sql -f "$root/supabase/tests/bootstrap.sql"

echo "Applying migrations"
for migration in "$root"/supabase/migrations/*.sql; do
  echo "  $(basename "$migration")"
  run_sql -f "$migration"
done

echo "Running logged-out RLS tests"
run_sql -f "$root/supabase/tests/logged_out_rls.sql"

echo "Running gym-scoped profile tests"
run_sql -f "$root/supabase/tests/gym_scoped_profiles.sql"

echo "Running gym billing column tests"
run_sql -f "$root/supabase/tests/gym_billing_columns.sql"

echo "Running profile role and gym tests"
run_sql -f "$root/supabase/tests/pin_role_and_gym.sql"

echo "Running public gym column tests"
run_sql -f "$root/supabase/tests/gym_public_columns.sql"

echo "Running owner and coach helper tests"
run_sql -f "$root/supabase/tests/owner_coach_helpers.sql"

echo "RLS tests passed"
