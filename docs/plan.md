# Working plan

The running plan for `develop`, kept here so that anyone picking up the work (Claude Code, Grok or a person) can see what is next and what changed. It replaces the handoff note of 1 January 2027. Account details, test logins and trial gym details are left out on purpose, because this repository is public.

**Each PR that merges adds a line to the change log at the bottom.**

## How we work

- Small, single-purpose PRs into `develop`. Squash-merge once all five required CI checks pass.
- Nothing goes to `main` or the live site until Alex says so.
- No stacked PRs. If B depends on A, merge A first.
- A change to Supabase, Vercel, Stripe, Resend, Cloudflare or DNS needs Alex's OK first. That includes applying a merged migration to the hosted development database.
- `AGENTS.md` has the rest of the rules.

## Why the order changed

A read-through of the whole platform on 1 January 2027 found that most layers are built, but some do not connect. The first four points below were reproduced against a disposable database. The rest come from reading the code.

- A workout could not be saved, and a workout could not be booked from the homepage, because the gym was not sent.
- Members book classes in `bookings`. The coach's class roster reads `workout_bookings`, so a coach cannot see who is coming.
- Class capacity and the membership check run only in the browser.
- A member can change the end date of their own free trial.
- A day pass is for a weekday, not a date, and is not counted in the class places.
- A free trial starts before the card is confirmed.
- If saving a paid membership fails, the webhook still reports success, so Stripe does not retry.
- The homepage promises attendance tracking, but there is no screen for it.

## Next steps

### 1. Make the everyday journeys work

1. Save workouts with their gym.
2. Show coaches a real class roster, from the same bookings members make. Remove the second booking system from the homepage workout.
3. Let coaches mark attendance.
4. Check class places and membership on the server.
5. Stop members editing their own trial, and start a trial only when the card is confirmed.
6. Put a date on day passes and count them in the class places.
7. Make the webhook fail loudly when a paid membership or day pass cannot be saved.

### 2. Check it in a browser

8. A fresh `develop` preview and a smoke test of every role.
9. Service payouts in the Stripe sandbox: Straight to me, Split, and a refund for each. Steps are in #179.

### 3. Member import

10. A CSV reader and uploader, with a generic column mapper.
11. An owner-only preview that flags invalid rows and duplicates.
12. A server-side import that creates members in the owner's gym only, and sends no email.
13. Free class access for a set period, which ends by itself.
14. Batch sign-in emails, with a report of failures.
15. Mark a member's trial as `converted` when they subscribe.

`trial_member_limit` does not block an import. Its trigger runs when a profile is created, and a new profile has no gym yet.

### 4. Workout import

16. A Workouts link for coaches. It is owner only today.
17. A CSV template, a preview, then save as drafts. Skip dates that already have a workout.

### Waiting on a decision from Alex

- What happens when a gym's NoSweat trial ends. Nothing is locked today, and the owner has a Reset trial button.
- Whether the gym's own visitors should see the NoSweat trial banner.
- Whether a provider can offer two services of the same type, such as a 30 and a 60 minute massage. Today it is one of each type.
- Whether to add a therapist role. Today a therapist is added as a coach.

## Change log

Format: `YYYY-MM-DD: what changed (PR), why`

- 2027-01-01: #167 to #179 merged. Coach services, provider hours, booking emails and payouts.
- 2027-01-01: This plan added and reordered after the platform read-through.
- 2027-01-01: Workouts are saved with their gym. Before this, the database refused every new workout.
- 2027-01-01: The database tests check is called "Logged-out RLS tests" again, the name the `develop` branch rule waits for. It still runs the whole suite.
- 2027-01-01: The published Storybook builds on Node 22 again. It had failed to publish since 16 December.
- 2027-01-01: CI keeps the Storybook screenshots that differ, so a design change is reviewed from the same images the check uses.
- 2027-01-01: Coach View lists the real bookings for each class, by day. Before this, it read a separate booking table that members' class bookings never reach.
- 2027-01-01: The homepage workout links to the timetable instead of taking its own bookings. Classes are now booked in one place.
- 2027-01-01: Coaches and owners can mark who turned up, in Today's Class. Members cannot change it. Needs migration 111.
- 2027-01-01: Dates read in British order across the app, such as Thursday 15 January.
- 2027-01-01: The database checks membership, the timetable and free places on every class booking. The last place can only go once. Needs migration 112.
- 2027-01-01: A free trial starts when Stripe confirms the card, not when the card form opens, and members can no longer edit their trial. Needs migration 113.
- 2027-01-01: The trial form says the trial ends after 7 days and no payment is taken. Alex agreed the wording should match what the app does.
- 2027-01-01: The unused day pass route on the timetable is gone. Nothing linked to it. Day passes are bought from the gym's homepage.
- 2027-01-01: A day pass is for one class on one date, shows on the class list and uses up a place. A full class is refused before payment. If two people pay for the last place at the same moment, both are kept. Needs migration 114.
- 2027-01-01: The day pass confirmation shows the amount paid, not a fixed £10.
- 2027-01-01: Creating an account while buying a day pass asks for a name and joins the gym, and the class list names every visitor. Needs migration 115.
- 2027-01-01: If a paid day pass, membership or platform subscription is not saved, the webhook reports an error and Stripe tries again. Retries never save anything twice.
- 2027-01-02: First walk through the preview as every role. On a phone the site builder covered the owner's dashboard and could not be closed. It now starts closed on phones, with a close button on the panel.
- 2027-01-02: Cancelling a class asks first, because one tap on "Booked ×" used to cancel it.
- 2027-01-02: A mistyped address goes to the homepage of the gym, or of NoSweat, instead of an empty page.
- 2027-01-02: The site builder says "Colour", not "Color".
