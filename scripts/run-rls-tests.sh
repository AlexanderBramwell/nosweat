#!/usr/bin/env bash
# Apply every migration to a disposable database and run the RLS tests.
# T1, T7 and T8 are the logged-out checks. T2 to T6 are the signed-in
# gym checks. Uses DATABASE_URL when set (CI). Otherwise creates a local
# database with the Postgres superuser. Never points at a hosted NoSweat project.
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

# T2 to T6 have to stay in this run. Each marker is the assertion label in the file.
require_marker() {
  local marker="$1"
  local file="$2"
  if ! grep -q "$marker" "$file"; then
    echo "Missing ${marker} in ${file}" >&2
    exit 1
  fi
}

require_marker "T2:" "$root/supabase/tests/gym_public_columns.sql"
require_marker "T3:" "$root/supabase/tests/gym_scoped_profiles.sql"
require_marker "T4:" "$root/supabase/tests/gym_billing_columns.sql"
require_marker "T5:" "$root/supabase/tests/pin_role_and_gym.sql"
require_marker "T6:" "$root/supabase/tests/logged_out_rls.sql"

echo "Running logged-out RLS tests (T1, T6, T7, T8)"
run_sql -f "$root/supabase/tests/logged_out_rls.sql"

echo "Running T2: public gym columns"
run_sql -f "$root/supabase/tests/gym_public_columns.sql"

echo "Running T3: gym-scoped profiles"
run_sql -f "$root/supabase/tests/gym_scoped_profiles.sql"

echo "Running T4: gym billing columns"
run_sql -f "$root/supabase/tests/gym_billing_columns.sql"

echo "Running T5: profile role and gym"
run_sql -f "$root/supabase/tests/pin_role_and_gym.sql"

echo "Running owner and coach helper tests"
run_sql -f "$root/supabase/tests/owner_coach_helpers.sql"

echo "Running gym join tests"
run_sql -f "$root/supabase/tests/join_gym.sql"

echo "Running null gym fallback tests"
run_sql -f "$root/supabase/tests/null_gym_fallbacks.sql"

echo "Running signup books a class"
run_sql -f "$root/supabase/tests/signup_books_class.sql"

echo "Running class booking rule tests"
run_sql -f "$root/supabase/tests/class_booking_rules.sql"

echo "Running workout gym tests"
run_sql -f "$root/supabase/tests/workout_gym.sql"

echo "Running class roster tests"
run_sql -f "$root/supabase/tests/class_roster.sql"

echo "Running service booking paid tests"
run_sql -f "$root/supabase/tests/service_booking_paid.sql"

echo "Running service provider name tests"
run_sql -f "$root/supabase/tests/service_provider_names.sql"

echo "Running provider availability tests"
run_sql -f "$root/supabase/tests/provider_availability.sql"

echo "Running provider payout tests"
run_sql -f "$root/supabase/tests/provider_payouts.sql"

echo "Running gym deletion (DP.2)"
run_sql -f "$root/supabase/tests/gym_deletion.sql"

echo "Running member self-delete (DP.4)"
run_sql -f "$root/supabase/tests/member_self_delete.sql"

echo "Running retention clean-up (DP.6)"
run_sql -f "$root/supabase/tests/retention_cleanup.sql"

echo "Running security definer grant tests"
run_sql -f "$root/supabase/tests/security_definer_grants.sql"

echo "RLS tests T1 to T8 passed"
