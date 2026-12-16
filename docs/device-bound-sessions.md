# Device Bound Session Credentials

Recorded on 16 December 2026: watch only. Do not build this.

Device Bound Session Credentials bind a server-set session cookie to a device hardware key. Chrome 145 on Windows can do that. macOS availability was not confirmed from an official source.

NoSweat does not use that kind of cookie. The Supabase client keeps the session in `localStorage` and refreshes it with tokens. Device Bound Session Credentials do not fit this design. Revisit only if sessions move to server-set cookies.
