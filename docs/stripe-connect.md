# Stripe Connect account version

Checked on 16 December 2026. No migration.

The Connect routes use the Accounts v1 API:

- `api/_lib/handlers/connect/create-account.ts` creates an Express account with `stripe.accounts.create`.
- `api/_lib/handlers/connect/account-status.ts` reads it with `stripe.accounts.retrieve`.
- `api/_lib/handlers/connect/onboarding-link.ts` sends the owner to Stripe-hosted onboarding with `stripe.accountLinks.create`.
- `api/_lib/handlers/connect/dashboard-link.ts` opens the Express dashboard with `stripe.accounts.createLoginLink`.

There is no Accounts v2 call and no embedded onboarding component. Stripe says a v2 account id still works with these v1 endpoints. Hosted Express onboarding already does the job, so there is no reason to move.

Provider payouts use the same Accounts v1 Express accounts. A coach, or the owner when they provide a service, connects their own account from Coach View, My Services, or from Gym Admin, Payments. The contact email is the provider's personal account email.

Straight to me is a destination charge to the provider, with the same platform application fee as today. Split with the gym charges the platform, keeps that fee, and transfers the rest to the coach and the gym. A refund reverses those transfers. Until the provider account is ready, the payment stays a destination charge to the gym.
