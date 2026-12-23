# Screen map: keep, merge or cut

Recorded on 23 December 2026 from develop at `c718814`. This is a proposal for Alex to agree (decision D11, plan step 4.4). It changes no screen. Nothing in this list is cut or merged until he agrees.

Alex has not agreed this map.

The three layers stay as they are: the NoSweat marketing site, each gym's website, and the signed-in area inside that gym. Favour cutting and merging over adding a screen.

## Marketing site

Gym owners, before they sign up. Platform routes in `src/App.tsx`.

| Screen | Path | Mark | Why |
| --- | --- | --- | --- |
| Home, with Gym Owners / Coaches / Members tabs, How it works, and the contact modal | `/` | Keep | The front door for gym owners. |
| Log in | `/login` | Keep | Platform sign-in for owners. |
| Sign up | `/signup` | Keep | Owner account creation. |
| Onboarding: Your Details, Your Gym, Your gym is ready | `/onboarding` | Keep | Creates the gym. The ready step still mentions a 14-day trial; that waits for the gate (B.3 or F.2). |
| Owner dashboard | `/dashboard` | Cut | This is the same `GymAdmin` screen as `/gym/:slug/gym-admin`, wrapped in the platform layout. After agreement, drop this second copy and send the owner to their gym's owner area. |
| Guide | `/guide` | Keep | Product features. |
| Docs | `/docs` | Keep | Setup notes. |
| Roadmap | `/roadmap` | Keep | Voting is already gone. |
| Payments | `/payments` | Keep | How gyms get paid. |
| Subscribe and Subscribe complete | `/subscribe`, `/subscribe/complete` | Keep | Platform billing stays until the gate (B.3 or F.2). |
| Terms | `/terms` | Keep | Legal. |
| Privacy | `/privacy` | Keep | Privacy notice. |
| Reset password | `/reset-password` | Keep | Returns to the gym when the gym is known. |
| Email verified | `/email-verified` | Keep | Same return path. |
| Test reset | `/test-reset` | Keep | Development only. Production builds leave it out. |

## Gym website

Visitors and members of that gym. The gym shell is `/gym/:slug/*`. Paths below sit under `/gym/:slug`, or at `/` on a custom domain.

| Screen | Path | Mark | Why |
| --- | --- | --- | --- |
| Home: hero, programs, workout, stats, memberships, gallery, call to action | `/gym/:slug` | Keep | The gym's public site. |
| Schedule | `/gym/:slug/schedule` | Keep | Public timetable. |
| Coaches | `/gym/:slug/coaches` | Keep | Public coach list. |
| About | `/gym/:slug/about` | Keep | Gym story and contact. |
| Privacy | `/gym/:slug/privacy` | Keep | Same notice, on the gym. |
| Email verified | `/gym/:slug/email-verified` | Keep | After sign-up mail. |
| Reset password | `/gym/:slug/reset-password` | Keep | After a reset mail. |
| Booking confirmation | `/gym/:slug/booking-confirmation` | Keep | After a day pass. |
| Gym not found | unknown slug | Keep | Clear error when the gym is missing. |
| Sign-in modal: login, create account, reset, change password, Account Created Successfully | gym navbar | Keep | One form. The Coach Login label is step 4.5, not this map. The success screen with three next steps is step 4.7. |
| Free trial modal | home and schedule | Keep | Trial booking. |
| Day pass modal and day pass payment | home and schedule | Keep | Drop-in purchase. |
| Program modal | home programs | Keep | Program detail. |
| Session warning | signed-in gym pages | Keep | 30-minute timeout. |
| Trial banner | every gym page | Keep | Shown to everyone today. Cut or replace at the gate (B.3 or F.2). |

## Signed-in area

Members, coaches and owners, inside the gym site.

### Member

| Screen | Path or tab | Mark | Why |
| --- | --- | --- | --- |
| Member dashboard | `/gym/:slug/dashboard` | Keep | Member home. |
| Daily WOD | tab | Keep | Today's workout. |
| Book Classes | tab | Keep | Class booking. |
| Services | tab | Keep | PT and other services, plus My Bookings. |
| Profile Settings | tab | Keep | Membership, Choose a membership, promo code, personal details, password. Membership Overview is already gone (MEM-01, step 2.12). |
| Service booking modal | Services tab | Keep | Book and pay for a service. |

### Coach and staff

| Screen | Path or tab | Mark | Why |
| --- | --- | --- | --- |
| Coach View | `/gym/:slug/coach-view` | Keep | Day-to-day coaching. Staff use this too. |
| Today's Class | tab | Keep | Class list and attendance. |
| Calendar | tab | Keep | Month view of classes and service bookings. |
| My Services | tab | Keep | Rates and service bookings. |
| My Profile | tab | Keep | Public coach profile. |
| Workout view drawer | Coach View | Keep | Read a workout. |

### Owner

| Screen | Path or tab | Mark | Why |
| --- | --- | --- | --- |
| Owner area | `/gym/:slug/gym-admin` | Keep | One owner area. Members already live here (step 4.2). |
| Getting Started | above the tabs | Keep | Checklist of real owner actions (step 4.1). Invite a coach still needs step 4.8. Add your first class currently opens Settings, and Settings has no class editor. |
| Features | tab | Cut | The site builder already has a Features accordion. After agreement, keep that one place to turn features on. |
| Members | tab | Keep | Manage Members and Manage Staff. |
| Pricing & Plans | tab | Keep | Day pass, membership plans, promo codes. |
| Payments | tab | Keep | Connect Stripe. |
| Settings | tab | Keep | Contact, address, social links, custom domain, optional owner authenticator. |
| Billing | tab | Keep | Platform subscription. Waits for the gate (B.3 or F.2). |
| Data | tab | Keep | Export and delete the gym. |
| Site builder | `/gym/:slug/site-builder` | Keep | Live preview and branding. |
| Builder sidebar | owner pages, not the coach dashboard | Keep | Same branding tools while walking the gym site. |
| Builder accordions | Color Palette, Typography, Shape & Theme, Brand Assets, Features, Sections & Order, Hero, Hero Action Cards, Call to Action, About Content, About: Value Cards, Gallery, Footer, SEO & Sharing, Custom CSS | Keep | Site content. Opening one at a time is B.12 or F.5. |
| Workouts (labelled Admin View) | `/gym/:slug/coach-dashboard` | Keep | Overview, Create Workout, Manage Workouts, Analytics. The owner menu still says Admin View and opens this page. After agreement, name it Workouts. |
| Draft workouts | overview card, no tab in the bar | Merge | After agreement, list drafts on Manage Workouts. |
| Workout editor modal | Create Workout | Keep | Build a workout. Whether the builder stays is decision D5. |
| Movement picker | workout editor | Keep | Choose a movement. |
| Workout summary drawer | workout editor | Keep | Review before save. |
| Feature disable modal | Features | Keep | Warn before turning a feature off. |
| Custom domain setup modal | Settings | Keep | Domain steps. Cut from the demo only on the portfolio route (F.1). |
| Delete gym modal | Data | Keep | Confirm deletion. |
| Delete member modal and coach services modal | Members | Keep | Owner member actions. |
| Owner authenticator challenge | owner sign-in, when enrolled | Keep | Optional. Never required. |

## Already done, so not proposed again

- Members tab is on the owner area; member management is off the coach dashboard (step 4.2).
- Membership Overview, Upgrade, Freeze and Update Payment Method are gone from Profile Settings (step 2.12).
- Hard-coded 78% and 65% analytics scores are gone (step 4.3).
- Roadmap voting, waitlist and SMS claims are gone (steps 2.8 and 2.10).

## What this map does not do

It does not change a route, tab or modal. Later Phase 4 steps (4.5 to 4.8) wait until Alex agrees this map, except where a later instruction says otherwise.
