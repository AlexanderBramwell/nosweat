#!/usr/bin/env bash
# Start this job's own Supabase, then run the visitor, signup and booking smoke test.
# A preview (step 0.15) can reuse the same test by setting PLAYWRIGHT_BASE_URL.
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

npx playwright test
