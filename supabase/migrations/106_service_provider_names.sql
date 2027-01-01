-- Members can see a provider's public name when they book a service.
-- Owner profiles stay private, so a join to profiles showed the owner as
-- Unknown. This view lists only the display fields for coaches and the
-- gym owner. Email and other private profile columns stay off the view.

CREATE OR REPLACE VIEW public.service_providers
WITH (security_invoker = false) AS
SELECT
  p.id,
  p.gym_id,
  p.full_name,
  p.specialties,
  p.avatar_url,
  p.title
FROM public.profiles AS p
JOIN public.gyms AS g ON g.id = p.gym_id
WHERE p.gym_id IS NOT NULL
  AND (
    p.role = 'coach'
    OR p.id = g.owner_id
  );

COMMENT ON VIEW public.service_providers IS
  'Public display names for coaches and the gym owner. No email or other private profile columns.';

REVOKE ALL ON public.service_providers FROM PUBLIC;
GRANT SELECT ON public.service_providers TO anon, authenticated;
