# Personal data map

Recorded on 23 December 2026 from the tables, storage bucket and auth records on develop. Step DP.2 updated what gym deletion removes. Step DP.8 updated the owner CSV export. Step DP.6 records the agreed retention periods and the daily clean-up job.

For a member's data the gym is the controller and NoSweat is the processor. NoSweat is the controller only for a gym owner's own account data.

The privacy notice at `/privacy` and `/gym/:slug/privacy` lists what is kept, why, how long, and how to export or delete data in the app. This table names every place that data lives.

## Database tables

| Place | Personal data | Whose data | After gym deletion |
| --- | --- | --- | --- |
| `auth.users` | Email, password hash, sign-in metadata | Owner, coach, staff, member | Deleted for people in that gym. Member self-delete and `delete_user` also remove the auth user. |
| `profiles` | Name, email, phone, avatar, role, gym, Stripe customer id, coach title, bio, certifications, specialties. The app also reads and writes `emergency_contact` and `emergency_phone`; those columns are not in the numbered migrations. | Owner, coach, staff, member | Deleted for that gym |
| `bookings` | Who booked which class, and whether they turned up | Member | Deleted for that gym |
| `workout_bookings` | Who booked a workout, and attended or no-show | Member | Deleted for that gym |
| `service_bookings` | Member, coach, notes, payment status | Member and coach | Deleted for that gym |
| `trial_memberships` | Trial dates and Stripe setup ids | Member | Deleted for that gym |
| `payments` | Amount, Stripe payment intent, customer id, type | Member | Kept for tax. `user_id`, Stripe customer id, payment method and metadata are cleared. Amount, currency, status, type, date and payment intent id stay. Anonymised rows (`user_id` is null) are deleted 6 years after the transaction date. |
| `stripe_customers` | Stripe customer id | Member | Deleted for that gym |
| `member_subscriptions` | Stripe subscription and customer ids | Member | Deleted for that gym |
| `coach_services` | Which coach offers a service | Coach | Deleted for that gym |
| `coach_availability` | Weekly hours a provider is free | Coach or owner | Deleted for that gym |
| `coach_days_off` | One-off days a provider is away | Coach or owner | Deleted for that gym |
| `provider_payouts` | Payout choice, gym split, and the provider's Stripe Connect account id | Coach or owner | Deleted for that gym |
| `workouts` | `created_by` and `updated_by` | Coach or owner | Deleted for that gym |
| `gym_schedule` | `coach_id` | Coach | Deleted when the gym row is deleted |
| `gyms` | Owner id, contact email, contact phone, address | Owner | Deleted |
| `gym_branding` | Logo and image URLs that point at `gym-assets` | Owner | Deleted, and the files in that gym's folder are removed |
| `gym_promo_codes` | Gym codes, not a person's name | Gym | Deleted for that gym |
| `gym_features`, `gym_feature_billing`, `gym_programs`, `gym_stats`, `gym_memberships` | Gym setup, not a person's record | Gym | Deleted |
| `feature_votes` | Which signed-in user voted | Any signed-in user | Removed with the auth user (`ON DELETE CASCADE`) |
| `rate_limits` | A counter key, which can include an IP address | Visitor | Kept. Not tied to a gym. Rows older than 24 hours are deleted by the daily retention job. |
| `stripe_webhook_events` | Stripe event id and type | None of a person's name | Kept. Rows older than 90 days are deleted by the daily retention job. |

Accounting tables were dropped in migration 084. `oauth_states` was dropped with them.

## Storage

| Place | Personal data | After gym deletion |
| --- | --- | --- |
| Bucket `gym-assets`, folder `{gym_id}/` | Logos, hero images, gallery images. A photo of a person can be in those files. | Deleted for that gym |

## Outside this database

| Place | Personal data | After gym deletion |
| --- | --- | --- |
| Stripe | Card details stay in Stripe. Customer, payment and Connect account ids are also stored in the tables above. | Not deleted in Stripe. Local customer ids on kept payment rows are cleared. |
| Resend | Contact-form name, email and message are emailed, not stored in a table | Not touched |
| Browser `localStorage` | Sign-in session on that origin | Not touched |

## Retention periods

These periods were agreed for the trial:

| Data | How long it is kept |
| --- | --- |
| Active member and owner personal data | Kept while the account is active. Deleted immediately on self-delete, owner delete, or gym delete (DP.2 and DP.4). |
| Inactive or ex-member personal data | Deleted after 12 months, measured from when membership or activity ends. The daily clean-up job does not delete this data yet. |
| Anonymised `payments` rows | Kept for 6 years after the transaction date for UK tax and accounting, then purged. |
| `rate_limits` | Purged after 24 hours. |
| `stripe_webhook_events` | Purged after 90 days. |

`GET /api/cron/purge-retention` runs daily. It needs `Authorization: Bearer ${CRON_SECRET}` and refuses to run when `CRON_SECRET` is unset. It calls `purge_expired_retention_data` (`supabase/migrations/104_retention_cleanup.sql`).

## What deletion does now

The owner Data tab calls `/api/gyms/delete`. That endpoint checks the owner, then `delete_gym_data` (`supabase/migrations/102_gym_deletion_removes_personal_data.sql`) anonymises payment rows, deletes the gym's people, auth users and `gym-assets` files, and deletes the gym. The endpoint then asks Storage and Auth to remove any leftover files or accounts.

`supabase/tests/gym_deletion.sql` checks this on a throwaway Postgres.

A signed-in member can delete their own account from Profile Settings. `POST /api/members/delete-account` checks the session, then `remove_person_data` (`supabase/migrations/103_member_self_delete.sql`) removes that person's profile, bookings, memberships and auth user, and anonymises their payment rows. A gym owner who still owns a gym is refused and pointed to gym deletion on the Data tab.

`delete_user` now uses the same cleanup, so an owner deleting someone in their gym also removes the auth user.

## What the owner export includes

The owner Data tab exports every gym-owned table in the list above as a CSV file, scoped to that gym: `gyms`, `gym_branding`, `gym_features`, `gym_feature_billing`, `gym_programs`, `gym_stats`, `gym_memberships`, `gym_schedule`, `gym_promo_codes`, `profiles`, `bookings`, `workout_bookings`, `workouts`, `payments`, `trial_memberships`, `coach_services`, `coach_availability`, `coach_days_off`, `provider_payouts`, `service_bookings`, `stripe_customers` and `member_subscriptions`.

`auth.users` is not exported, because it holds password hashes. `feature_votes`, `rate_limits` and `stripe_webhook_events` are not tied to one gym, so they are not in that export. CSV cells that start with `=`, `+`, `-` or `@` are prefixed so a spreadsheet does not treat them as formulas.
