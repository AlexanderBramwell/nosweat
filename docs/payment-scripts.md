# Scripts on the payment pages

Checked on 16 December 2026. The day pass, service payment, and card-setup screens all use the same page shell and the same card fields.

| Script | Where it comes from | Why it is there |
| --- | --- | --- |
| The app bundle | `index.html` loads `/src/main.tsx`, which the build turns into the site's own JavaScript | Draws the payment screen and calls Stripe.js. It does not read the card number. |
| Stripe.js | `loadStripe` in `src/lib/stripe.ts` loads `https://js.stripe.com` | Creates the card fields and confirms the payment. |
| Stripe helper frames | Stripe.js may load `https://m.stripe.network` and `https://hooks.stripe.com` | Stripe uses these for its own checks and for 3-D Secure. The Content-Security-Policy in `vercel.json` allows those hosts and no other script host. |

`index.html` has no other script. Fonts from `fonts.googleapis.com` are stylesheets, not scripts.

Card number, expiry and CVC are Stripe Elements (`CardNumberElement`, `CardExpiryElement`, `CardCvcElement`) inside an iframe. The day-pass modal, the service payment form, and the card-setup form all use `CardFields` for that. There is no plain input for the card number.

Which PCI questionnaire applies is a question for Stripe or the acquirer. It is not decided here.
