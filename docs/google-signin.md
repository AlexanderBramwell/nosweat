# Google sign-in and FedCM

Checked against the code on 16 December 2026. Google sign-in was not tried with a live account. This environment has no Google OAuth credentials, and there is no preview deployment.

The sign-in button calls Supabase `signInWithOAuth`. The browser leaves for Supabase, then Google, then comes back to the address from `authReturnUrl`. On the platform that is `/gym/:slug/dashboard`. On a `nosweat.fitness` subdomain it stays on that subdomain. An unlisted host is not used.

No Google Identity Services script is loaded. `index.html` does not include `accounts.google.com/gsi/client`, and the sign-in code does not call `google.accounts`. FedCM applies to the Google Identity Services One Tap and button library. It does not apply to this redirect. That is recorded here either way: FedCM does not apply.

Fonts are loaded from `fonts.googleapis.com`. That is not the sign-in library.
