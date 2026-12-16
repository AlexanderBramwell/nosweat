# Password rules

The sign-up form asks for at least 12 characters, with an uppercase letter, a lowercase letter, a number, and a symbol. The local auth server uses the same rule: `minimum_password_length = 12` and `password_requirements = "lower_upper_letters_digits_symbols"`.

Leaked-password protection, which rejects passwords found in published breaches, is a hosted Supabase setting and needs the Pro plan. The hosted project does not exist yet (step 0.7), so that setting was not turned on. The sign-up form already refuses a breached password before it is sent.
