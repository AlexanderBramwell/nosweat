# Stripe Connect account version

Checked on 16 December 2026. No migration.

The Connect routes use the Accounts v1 API:

- `api/_lib/handlers/connect/create-account.ts` creates an Express account with `stripe.accounts.create`.
- `api/_lib/handlers/connect/account-status.ts` reads it with `stripe.accounts.retrieve`.
- `api/_lib/handlers/connect/onboarding-link.ts` sends the owner to Stripe-hosted onboarding with `stripe.accountLinks.create`.
- `api/_lib/handlers/connect/dashboard-link.ts` opens the Express dashboard with `stripe.accounts.createLoginLink`.

There is no Accounts v2 call and no embedded onboarding component. Stripe says a v2 account id still works with these v1 endpoints. Hosted Express onboarding already does the job, so there is no reason to move.
