-- SEC-07: "Anyone can view active gyms" exposed every column, and the gym
-- page selected them all. A logged-out visitor could read the Stripe
-- account, the owner and the platform fee.
--
-- The public read is gyms_public. Anon keeps select on the columns that
-- view uses, and loses select on the billing, Stripe and domain columns.
-- A table-level select grant covers every column, so it has to be revoked
-- before the column grants mean anything. Signed-in owner tools still read
-- the gyms table.

CREATE OR REPLACE VIEW public.gyms_public
WITH (security_invoker = true) AS
SELECT
  id,
  name,
  slug,
  status,
  contact_email,
  contact_phone,
  address_line1,
  address_line2,
  city,
  postcode,
  country,
  timezone,
  website_url,
  google_maps_embed_url,
  social_facebook,
  social_instagram,
  social_twitter,
  day_pass_price_pence,
  trial_start_date,
  trial_end_date,
  trial_member_limit,
  trial_status,
  created_at,
  updated_at
FROM public.gyms;

COMMENT ON VIEW public.gyms_public IS
  'Columns a visitor may read for an active gym. Billing, Stripe, owner and domain columns stay on gyms.';

GRANT SELECT ON public.gyms_public TO anon, authenticated;

REVOKE SELECT ON TABLE public.gyms FROM PUBLIC, anon;

GRANT SELECT (
  id,
  name,
  slug,
  status,
  contact_email,
  contact_phone,
  address_line1,
  address_line2,
  city,
  postcode,
  country,
  timezone,
  website_url,
  google_maps_embed_url,
  social_facebook,
  social_instagram,
  social_twitter,
  day_pass_price_pence,
  trial_start_date,
  trial_end_date,
  trial_member_limit,
  trial_status,
  created_at,
  updated_at
) ON TABLE public.gyms TO anon;
