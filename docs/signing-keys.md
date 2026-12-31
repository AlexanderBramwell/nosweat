# JWT signing keys

Recorded on 16 December 2026. The hosted project was not created, and its signing key was not changed.

The API does not check sessions with the legacy shared JWT secret. `api/_lib/auth.ts` sends the bearer token to `supabase.auth.getUser`. Supabase Auth accepts a valid session and rejects an invalid one, including when the project uses an asymmetric signing key. A missing or invalid token is a 401.

The new project's signing key itself waits on step 0.7.
