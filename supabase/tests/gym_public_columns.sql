-- T2: anon cannot read stripe_account_id, owner_id or platform_fee_percent.
-- The public view still returns the name and slug, and hides a gym that is
-- not active.

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('40000000-0000-0000-0000-0000000000a1', 't2-owner@example.com', '{"name":"Owner"}');

INSERT INTO public.gyms (
  id, name, slug, owner_id, status, stripe_account_id, platform_fee_percent
) VALUES (
  'a4000000-0000-0000-0000-00000000000a',
  'T2 Gym',
  't2-gym',
  '40000000-0000-0000-0000-0000000000a1',
  'active',
  'acct_SECRET_A',
  0
);

INSERT INTO public.gyms (id, name, slug, owner_id, status) VALUES (
  'a4000000-0000-0000-0000-00000000000b',
  'T2 Hidden',
  't2-hidden',
  '40000000-0000-0000-0000-0000000000a1',
  'onboarding'
);

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'gyms_public'
      AND column_name IN ('stripe_account_id', 'owner_id', 'platform_fee_percent')
  ) THEN
    RAISE EXCEPTION 'T2: gyms_public exposes a private column';
  END IF;
END $$;

DO $$
DECLARE
  gym_name text;
  hidden integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SET ROLE anon;

  BEGIN
    PERFORM stripe_account_id FROM public.gyms WHERE id = 'a4000000-0000-0000-0000-00000000000a';
    RAISE EXCEPTION 'T2: anon read stripe_account_id';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM owner_id FROM public.gyms WHERE id = 'a4000000-0000-0000-0000-00000000000a';
    RAISE EXCEPTION 'T2: anon read owner_id';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM platform_fee_percent FROM public.gyms WHERE id = 'a4000000-0000-0000-0000-00000000000a';
    RAISE EXCEPTION 'T2: anon read platform_fee_percent';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    PERFORM * FROM public.gyms WHERE id = 'a4000000-0000-0000-0000-00000000000a';
    RAISE EXCEPTION 'T2: anon read every gym column';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  SELECT name INTO gym_name
  FROM public.gyms_public
  WHERE id = 'a4000000-0000-0000-0000-00000000000a';

  SELECT count(*) INTO hidden
  FROM public.gyms_public
  WHERE id = 'a4000000-0000-0000-0000-00000000000b';

  RESET ROLE;

  IF gym_name IS DISTINCT FROM 'T2 Gym' THEN
    RAISE EXCEPTION 'T2: public view name is %', gym_name;
  END IF;
  IF hidden <> 0 THEN
    RAISE EXCEPTION 'T2: public view showed a gym that is not active';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;
