# Security readiness before the trial

Recorded on 16 December 2026 from what is already on develop. This is a checklist only. It changes no Supabase, Vercel, Stripe, DNS, or certificate setting.

Alex has not signed off. A trial gym must not onboard until he does.

Owner authenticator-app MFA stays optional and is never required.

A short data processing agreement, accepted when a gym onboards, is still to do. That is not done.

| Step | Mark | What is already on develop |
| --- | --- | --- |
| S.1 | Done | The session stays in localStorage on one origin. It is not a cookie or an iframe. A member is signed out on a gym subdomain or on a gym's own domain. |
| S.2 | Done | Password reset and verification return to `/gym/:slug`, and stay on a nosweat.fitness subdomain. An unlisted host, including a custom domain, is not used. The hosted allow list was not changed. |
| S.3 | Done | Google sign-in uses the Supabase redirect. No Google Identity Services script is loaded, so FedCM does not apply. It was not tried with a live Google account. |
| S.4 | Done | Sign-in uses the Supabase client's own session key. |
| S.5 | Done | No passkeys for the trial. A gym's own domain cannot share NoSweat's passkeys. Sign-in does not offer one. |
| S.6 | Deferred | Watch only. The session stays in browser storage and is refreshed with tokens, so device-bound cookies do not fit. Revisit only if sessions move to server-set cookies. |
| S.7 | Done | Public pages do not call localhost, loopback, or a private address. There is no service worker. |
| S.8 | Deferred | nosweat.fitness already redirects to HTTPS and the certificate is valid. www is not on that certificate, and a gym subdomain still answers over plain HTTP. Those settings stay unchanged until Alex approves step 0.12. |
| S.9 | Deferred | The code can use a publishable key in the browser and a secret key on the API, and it refuses a secret key in the browser. The hosted project does not exist, so those keys are not set up there. Older anon and service-role keys still work. |
| S.10 | Deferred | The API checks a session by asking Supabase Auth, not the legacy shared JWT secret. The hosted signing key was not changed, because the project does not exist. |
| S.11 | Deferred | The local auth server matches the form: 12 characters, with an uppercase letter, a lowercase letter, a number, and a symbol. Leaked-password protection stays off until a hosted Pro project exists. |
| S.12 | Done | An owner can add an authenticator app. Owners who have not enrolled are not asked. It stays optional and is never required. |
| S.13 | Done | Card number, expiry and CVC stay inside Stripe's iframe. The scripts on the payment pages are listed. Which PCI questionnaire applies is still a question for Stripe or the acquirer. |
| S.14 | Deferred | A report-only policy drops 'unsafe-inline' from script-src and still allows Stripe. The enforced policy is unchanged until a preview shows nothing needed is blocked. Previews are not set up (step 0.14). |
| S.15 | Deferred | Card payments let the bank ask for 3-D Secure when needed. A service booking is marked paid by the webhook, not by the screen. The test-card check was not run. There are no Stripe test keys. |
| S.16 | Done | Stripe Connect stays on Accounts v1. The routes create an Express account and send the owner to Stripe-hosted onboarding. There is no reason to move to v2. |
| S.17 | Done | The privacy notice lists the member data and why it is held. For a member's data the gym is the controller and NoSweat is the processor. NoSweat is the controller only for a gym owner's own account data. |
| S.18 | Deferred | Auth email through Resend is not turned on. Sign-up and password-reset mail still use Supabase's sender. That needs the hosted project and a Resend key. |
| S.19 | Deferred | Security notification emails for a password change, an email change, and authenticator enrolment stay off until a hosted project exists and auth mail can be sent. |
