# Where the signed-in session lives

Checked against the code on 16 December 2026. This is a map only. It does not change sign-in.

The session is the Supabase auth session. The browser keeps it in `localStorage` on the page's own origin. The client turns on `persistSession` and does not set a custom storage driver, so this is the Supabase client's own local storage, not a cookie. The app also reads and writes that value by hand under `sb-<first label of the Supabase URL>-auth-token` in `AuthContext` and `AuthModal`.

Nothing in the sign-in path uses a cookie, a third-party cookie, or an iframe. Stripe's card fields and the gallery or map embeds use iframes, and those iframes do not hold the session. `sessionStorage` is used for the gym the member is joining, the custom-domain slug cache, and a registration intent. Those values are also limited to one origin, and they are not the session.

| Host | Example | Where the session is | What the member sees |
| --- | --- | --- | --- |
| Platform, path gym | `https://nosweat.fitness/gym/comet`, `www`, localhost, a `*.vercel.app` preview | `localStorage` for that origin | Moving between `/gym/comet` and `/gym/other`, or reloading, stays signed in. The role still comes from the profile. |
| Gym subdomain | `https://comet.nosweat.fitness` | Not a supported host. It is not in the platform host list, so it is treated as an unknown host. | No shared session with `nosweat.fitness`. A known custom domain shows that gym signed out. An unknown host falls back to the marketing site. |
| Gym's own domain | `https://www.ironforge.fit` | `localStorage` for that domain only | Arriving from `nosweat.fitness`, or from another gym's domain, the member is signed out and must sign in again. Going back to the first host shows the original session, still stored there. |

A session does not travel from `nosweat.fitness` to a gym's own domain, or from one gym domain to another. Each host has its own sign-in.
