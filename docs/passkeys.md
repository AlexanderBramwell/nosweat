# Passkeys for the trial

Decision recorded on 16 December 2026: no passkeys for the trial.

Supabase Auth passkeys are experimental. A passkey is tied to one relying party. Each allowed origin must be that site, or a subdomain of it, and there is a limit of 10 origins. A gym's own domain is neither `nosweat.fitness` nor a subdomain of it, so it cannot share NoSweat's passkeys. Related Origin Requests can link other domains, but Firefox support was still undecided as of January 2026.

Nothing experimental goes in front of the trial gym without Alex's OK. The sign-in screen does not offer a passkey. This can be revisited if Alex later asks for passkeys only on `nosweat.fitness` and its subdomains.
