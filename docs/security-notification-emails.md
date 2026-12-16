# Security notification emails

Recorded on 16 December 2026. These emails stay off.

Supabase can email someone when their password changes, their email address changes, or they enrol an authenticator app. Those messages stay off until a hosted project exists (step 0.7) and auth mail can be sent (step S.18). There is no hosted project here, and no account setting was changed.

This change does not add a mailer. Sign-up and password-reset mail still use Supabase's built-in sender, as recorded in `docs/auth-email.md`.

Authenticator-app MFA stays optional and is never required. A notification about enrolment does not make enrolment compulsory.
