-- Members can read a provider display name, including the owner, without
-- reading private profile columns such as email.

INSERT INTO auth.users (id, email) VALUES
  ('a6000000-0000-0000-0000-0000000000a1', 'provider-owner@example.com'),
  ('a6000000-0000-0000-0000-0000000000c1', 'provider-coach@example.com'),
  ('a6000000-0000-0000-0000-0000000000a2', 'provider-member@example.com');

INSERT INTO public.gyms (id, name, slug, owner_id, status) VALUES
  ('b6000000-0000-0000-0000-00000000000a', 'Provider Gym', 'provider-gym', 'a6000000-0000-0000-0000-0000000000a1', 'active');

UPDATE public.profiles
SET role = 'admin', gym_id = 'b6000000-0000-0000-0000-00000000000a', full_name = 'Gym Owner'
WHERE id = 'a6000000-0000-0000-0000-0000000000a1';

UPDATE public.profiles
SET role = 'coach', gym_id = 'b6000000-0000-0000-0000-00000000000a', full_name = 'Gym Coach', specialties = ARRAY['Olympic Lifting']
WHERE id = 'a6000000-0000-0000-0000-0000000000c1';

UPDATE public.profiles
SET role = 'member', gym_id = 'b6000000-0000-0000-0000-00000000000a', full_name = 'Gym Member'
WHERE id = 'a6000000-0000-0000-0000-0000000000a2';

DO $$
DECLARE
  owner_name text;
  coach_name text;
  owner_profile integer;
  email_column integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'a6000000-0000-0000-0000-0000000000a2', true);
  SET ROLE authenticated;

  SELECT full_name INTO owner_name
  FROM public.service_providers
  WHERE id = 'a6000000-0000-0000-0000-0000000000a1';

  SELECT full_name INTO coach_name
  FROM public.service_providers
  WHERE id = 'a6000000-0000-0000-0000-0000000000c1';

  SELECT count(*) INTO owner_profile
  FROM public.profiles
  WHERE id = 'a6000000-0000-0000-0000-0000000000a1';

  SELECT count(*) INTO email_column
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'service_providers'
    AND column_name = 'email';

  RESET ROLE;

  IF owner_name IS DISTINCT FROM 'Gym Owner' THEN
    RAISE EXCEPTION 'member could not read the owner display name';
  END IF;
  IF coach_name IS DISTINCT FROM 'Gym Coach' THEN
    RAISE EXCEPTION 'member could not read the coach display name';
  END IF;
  IF owner_profile <> 0 THEN
    RAISE EXCEPTION 'member read the owner profile row';
  END IF;
  IF email_column <> 0 THEN
    RAISE EXCEPTION 'service_providers exposes email';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;
