#!/usr/bin/env bash
# Start this job's own Supabase, then run the visitor, signup and booking smoke test.
# On the local stack, also seed the role-demo gym and run axe on the 11 app pages.
# A preview (step 0.15) can reuse the smoke test by setting PLAYWRIGHT_BASE_URL.
# That preview is not seeded from here.
set -euo pipefail
cd "$(dirname "$0")/.."

if ! npx supabase status >/dev/null 2>&1; then
  npx supabase start
fi

set -a
# The CLI prints KEY="value" lines for this local stack only.
eval "$(npx supabase status -o env)"
set +a

export SUPABASE_URL="${API_URL:?Supabase did not print API_URL}"
export SUPABASE_SERVICE_ROLE_KEY="${SERVICE_ROLE_KEY:?Supabase did not print SERVICE_ROLE_KEY}"
export VITE_SUPABASE_URL="$SUPABASE_URL"
export VITE_SUPABASE_ANON_KEY="${ANON_KEY:?Supabase did not print ANON_KEY}"

npx playwright test e2e/visitor-signup-booking.spec.ts e2e/keyboard-accessibility.spec.ts

if [[ -n "${PLAYWRIGHT_BASE_URL:-}" ]]; then
  echo "Skipping the 11-page axe check. It runs against this job's Supabase, not a preview."
  exit 0
fi

export DATABASE_URL="${DB_URL:?Supabase did not print DB_URL}"
export NOSWEAT_SEED_TARGET=local
export SEED_OWNER_EMAIL="owner.axe@example.com"
export SEED_COACH_EMAIL="coach.axe@example.com"
export SEED_STAFF_EMAIL="staff.axe@example.com"
export SEED_MEMBER_EMAIL="member.axe@example.com"
# Local stack only. Must satisfy the auth password rules: 12 characters, upper,
# lower, a number and a symbol. A raw base64 string does not.
stamp="$(openssl rand -hex 4)"
export SEED_OWNER_PASSWORD="AxeOwner!${stamp}Aa1"
export SEED_COACH_PASSWORD="AxeCoach!${stamp}Aa1"
export SEED_STAFF_PASSWORD="AxeStaff!${stamp}Aa1"
export SEED_MEMBER_PASSWORD="AxeMember!${stamp}Aa1"

node scripts/seed-role-accounts.js
npx playwright test e2e/axe-app-pages.spec.ts
echo "App page axe summary:"
cat tests/a11y/axe-pages.json
