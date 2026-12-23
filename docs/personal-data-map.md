# Personal data map

Recorded on 23 December 2026 from the tables, storage bucket and auth records on develop. This is a map only. It does not change `delete_gym_data`, `delete_user`, or any hosted setting.

For a member's data the gym is the controller and NoSweat is the processor. NoSweat is the controller only for a gym owner's own account data.

The privacy notice already lists the main kinds of member data. This table names every place that data lives.

## Database tables

| Place | Personal data | Whose data | After gym deletion today |
| --- | --- | --- | --- |
| `auth.users` | Email, password hash, sign-in metadata | Owner, coach, staff, member | Kept. `delete_gym_data` does not delete auth users. `delete_user` does not either. |
| `profiles` | Name, email, phone, avatar, role, gym, Stripe customer id, coach title, bio, certifications, specialties. The app also reads and writes `emergency_contact` and `emergency_phone`; those columns are not in the numbered migrations. | Owner, coach, staff, member | Kept. `gym_id` is set to NULL. Name, email and phone stay. |
| `bookings` | Who booked which class | Member | Deleted for that gym |
| `workout_bookings` | Who booked a workout, and attended or no-show | Member | Deleted for that gym |
| `service_bookings` | Member, coach, notes, payment status | Member and coach | Deleted for that gym |
| `trial_memberships` | Trial dates and Stripe setup ids | Member | Deleted for that gym |
| `payments` | Amount, Stripe payment intent, customer id, type | Member | Deleted for that gym. Not anonymised. |
| `stripe_customers` | Stripe customer id | Member | Deleted for that gym |
| `member_subscriptions` | Stripe subscription and customer ids | Member | Deleted when the gym row is deleted (`ON DELETE CASCADE`). The function does not name this table. |
| `coach_services` | Which coach offers a service | Coach | Deleted for that gym |
| `workouts` | `created_by` and `updated_by` | Coach or owner | Deleted for that gym |
| `gym_schedule` | `coach_id` | Coach | Deleted when the gym row is deleted |
| `gyms` | Owner id, contact email, contact phone, address | Owner | Deleted |
| `gym_branding` | Logo and image URLs that point at `gym-assets` | Owner | Deleted. The files themselves stay. |
| `gym_promo_codes` | Gym codes, not a person's name | Gym | Deleted when the gym row is deleted |
| `gym_features`, `gym_feature_billing`, `gym_programs`, `gym_stats`, `gym_memberships` | Gym setup, not a person's record | Gym | Deleted |
| `feature_votes` | Which signed-in user voted | Any signed-in user | Kept. Not tied to a gym. |
| `rate_limits` | A counter key, which can include an IP address | Visitor | Kept. Not tied to a gym. |
| `stripe_webhook_events` | Stripe event id and type | None of a person's name | Kept |

Accounting tables were dropped in migration 084. `oauth_states` was dropped with them.

## Storage

| Place | Personal data | After gym deletion today |
| --- | --- | --- |
| Bucket `gym-assets`, folder `{gym_id}/` | Logos, hero images, gallery images. A photo of a person can be in those files. | Kept. `delete_gym_data` does not remove storage objects. |

## Outside this database

| Place | Personal data | After gym deletion today |
| --- | --- | --- |
| Stripe | Card details stay in Stripe. Customer, payment and Connect account ids are also stored in the tables above. | Not touched by `delete_gym_data` |
| Resend | Contact-form name, email and message are emailed, not stored in a table | Not touched |
| Browser `localStorage` | Sign-in session on that origin | Not touched |

## What deletion does today

`delete_gym_data` (`supabase/migrations/084_remove_accounting_integration.sql`) is what the owner Data tab calls. It deletes the gym's bookings, payments, branding and related gym rows, then sets every profile in that gym to `gym_id` NULL, then deletes the gym.

Known gaps, confirmed by `supabase/tests/gym_deletion.sql` on a throwaway Postgres:

- Members' profiles stay, with `gym_id` set to NULL.
- Auth users stay.
- Files in `gym-assets` stay.
- `delete_user` (`supabase/migrations/093_scope_admin_profiles_to_gym.sql`) removes the profile row only, not the auth user.

The Data tab says deleting the gym removes all associated data including members. That is not what the function does today. Fixing deletion is step DP.2, not this map.
