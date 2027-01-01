# Rules for cloud agents

These rules apply to every cloud agent working in this repository.

Alex works in the cloud only. He never runs the app, the database, or the tests on his own machine. Do the work here. Do not ask him to install anything, start a server, or run a command locally.

## The three layers

NoSweat has three layers. Keep each change in the layer it belongs to.

1. **NoSweat marketing site.** This is for gym owners, before they sign up. It is the platform site: home, guide, docs, roadmap, payments, terms, sign-up and onboarding.
2. **Each gym's website.** Visitors and members of that gym use it. It is served on `/gym/:slug`, or on the gym's custom domain. Links and redirects on a gym site stay on that gym.
3. **The signed-in area.** Members, coaches and owners use this inside the gym site: the member dashboard, the coach view, and the owner tools. A person signs in on their gym, then lands in the area for their role.

## Simplicity first

Favour cutting and merging screens over adding one. If two screens do the same job, merge them. If a screen does nothing useful, remove it. Do not add a page, tab or modal when an existing one can carry the change.

## Reuse what is already there

Use the components in `src/components`, especially `src/components/common` (buttons, cards, modals and layout). Style with the design tokens in `src/styles/_variables.scss`: `--color-*`, the matching `*-rgb` channels, `--font-*` and `--border-radius`. Gym colours are applied through `src/hooks/useTenantTheme.ts`.

No one-off styles. Do not add a new colour, font or component for a single screen when a token or an existing component will do.

## British English

Copy that a person reads is British English. Use British spelling and UK formats for phone numbers, currency (£) and dates.

## Small pull requests

Each pull request does one thing. Open it against `develop`. Keep the diff to that purpose, and do not start the next piece of work in the same change.

## Previews

Once preview deployments exist, every pull request that changes a screen includes:

- the preview URL, when one exists
- a "What to click" section: a handful of clicks that show the change. Each check names the seeded test role to sign in as, for example "Sign in as: owner"

The seeded roles are owner, coach, staff and member. A change with no screen does not need that list.

The "Sign in as" panel on the login page is for Preview and development only. It is included when `VITE_ENABLE_DEV_LOGINS` is set for a Vercel Preview or for development. A production build fails if that flag is set, and the panel is left out of the production bundle.

## Stripe

No live Stripe keys. Payment work uses Stripe test keys only. Never commit a key, and never put a live key in a pull request or a preview. If a test key is missing, show a clear error instead of calling Stripe.

## Checks that must pass

A pull request to `develop` or `main` is not finished until CI is green. `.github/workflows/ci.yml` requires all of the following:

- `npm run lint` passes with no errors
- `npm run build` passes (`tsc -b`, then the Vite build)
- no `console.log` or `console.debug` under `src/`
- `api/` and `server/` do not import from `src/`
- no `import.meta.env` in `api/` or `server/` (use `process.env`)
- a production build does not contain the Sign in as panel, and fails if `VITE_ENABLE_DEV_LOGINS` is set

Do not weaken these checks to make a change pass.

## Seeded test roles

The profile roles are `member`, `staff`, `coach` and `admin`. There is no separate owner role: the owner is the admin who owns the gym (`gyms.owner_id`). There is no platform super-admin role.

`npm run db:seed-roles` creates the demo gym `role-demo` and one account for each of those roles. The owner account is the admin. The same run writes a weekly class timetable, one membership plan, and an active trial for the member account. Emails and passwords come from environment variables (`SEED_OWNER_EMAIL`, `SEED_OWNER_PASSWORD`, and the same pair for `COACH`, `STAFF` and `MEMBER`). Do not commit them.

The script refuses to run unless `NOSWEAT_SEED_TARGET` is `local` (a localhost database) or `staging`. A staging run must set `NOSWEAT_STAGING_PROJECT_REF` and `SUPABASE_PROD_PROJECT_REF`, and those refs must differ. The database URL has to match the staging ref and must not be the production project. Production is never seeded.

CI runs the seed against disposable Postgres. Signing in through the app still needs a staging database, which is not set up yet.
