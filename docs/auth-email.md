# Auth email through Resend

Recorded on 16 December 2026. Custom SMTP is not turned on.

Sign-up and password-reset email still go out through Supabase's built-in sender. Sending those through Resend needs the hosted project (step 0.7) and a Resend key (step V3). Neither is available here, and no account setting was changed.

The contact form can already use Resend when `RESEND_API_KEY` is set. That is separate from sign-up and reset email.

Gym-branded auth templates are step 2.3. They are not written in this change.
