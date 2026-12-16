# Local network calls from public pages

Checked on 16 December 2026. A public page does not call localhost, loopback, or a private address. There is no service worker.

The production app (`src`, `api`, and `index.html`) never fetches `http://localhost`, `http://127.0.0.1`, or a private IP. Where those names appear, the code is only asking whether the current page is already on that host, so a local preview can use `/gym/:slug`. That check does not open a connection.

These local addresses are outside the public page:

- The Vite dev server can proxy API calls to `localhost:3001`. That runs only in development.
- `server/index.ts` is the local API process and prints a localhost URL.
- Scripts, tests, and Storybook defaults point at a local database or a local Supabase port.

None of those ship as a request from the public site.
