# HTTPS on the public hosts

Checked read-only on 16 December 2026. No domain, certificate, or Vercel setting was changed. The remaining gaps are step 0.12 and need Alex's approval.

| Host | What happened |
| --- | --- |
| `http://nosweat.fitness` | 308 to `https://nosweat.fitness/`. The certificate is valid for `nosweat.fitness` until 19 January 2027. |
| `http://www.nosweat.fitness` | 421. The certificate is only for `nosweat.fitness`, not `www`. |
| `http://comet.nosweat.fitness` | 200 over plain HTTP. HTTPS on that subdomain did not complete a TLS handshake. |

The app already sends `Strict-Transport-Security` with `includeSubDomains` from `vercel.json`. Browsers only honour that header over a valid HTTPS response, so it does not fix `www` or a gym subdomain by itself.

The shipped pages do not link to `http://nosweat.fitness`. Local `http://localhost` addresses stay in development only.
