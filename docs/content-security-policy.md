# Content Security Policy

A report-only policy is sent beside the enforced one. Its `script-src` drops `'unsafe-inline'` and still allows the site's own scripts, `https://js.stripe.com` and `https://m.stripe.network`. Stripe's payment and 3-D Secure frames stay allowed in `frame-src`.

The enforced policy still includes `'unsafe-inline'` in `script-src`. There is no preview yet, so a report-only run has not shown whether any needed script would be blocked. The tighter script rule is not enforced until that run is clear.

Owner custom CSS is written into a `<style id="tenant-custom-css">` element in `useTenantTheme`. Some components also set style attributes. `style-src` therefore keeps `'unsafe-inline'` in both policies. Removing it would stop that custom CSS.

Which PCI questionnaire applies remains a question for Stripe or the acquirer.
