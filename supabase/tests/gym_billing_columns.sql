-- T4: an owner cannot set subscription_status, platform_fee_percent,
-- custom_domain_status or stripe_account_id. The same lock covers the
-- other Stripe and domain columns. The owner can still rename the gym.
-- The service role can still write the locked columns.

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('20000000-0000-0000-0000-0000000000a1', 't4-owner@example.com', '{"name":"Owner"}');

INSERT INTO public.gyms (id, name, slug, owner_id, status) VALUES
  ('a2000000-0000-0000-0000-00000000000a', 'T4 Gym', 't4-gym', '20000000-0000-0000-0000-0000000000a1', 'active');

DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '20000000-0000-0000-0000-0000000000a1', true);
  SET ROLE authenticated;

  BEGIN
    UPDATE public.gyms SET subscription_status = 'active' WHERE id = 'a2000000-0000-0000-0000-00000000000a';
    RAISE EXCEPTION 'T4: owner set subscription_status';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.gyms SET platform_fee_percent = 0 WHERE id = 'a2000000-0000-0000-0000-00000000000a';
    RAISE EXCEPTION 'T4: owner set platform_fee_percent';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.gyms SET custom_domain_status = 'verified' WHERE id = 'a2000000-0000-0000-0000-00000000000a';
    RAISE EXCEPTION 'T4: owner set custom_domain_status';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.gyms SET stripe_account_id = 'acct_attacker' WHERE id = 'a2000000-0000-0000-0000-00000000000a';
    RAISE EXCEPTION 'T4: owner set stripe_account_id';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.gyms SET stripe_onboarding_complete = true WHERE id = 'a2000000-0000-0000-0000-00000000000a';
    RAISE EXCEPTION 'T4: owner set stripe_onboarding_complete';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.gyms SET custom_domain = 'evil.example' WHERE id = 'a2000000-0000-0000-0000-00000000000a';
    RAISE EXCEPTION 'T4: owner set custom_domain';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  UPDATE public.gyms
  SET name = 'T4 Gym Renamed', day_pass_price_pence = 1500
  WHERE id = 'a2000000-0000-0000-0000-00000000000a';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'T4: owner could not rename their gym';
  END IF;

  BEGIN
    INSERT INTO public.gyms (name, slug, owner_id, status, platform_fee_percent)
    VALUES ('Fee Gym', 't4-fee-gym', '20000000-0000-0000-0000-0000000000a1', 'active', 0);
    RAISE EXCEPTION 'T4: owner inserted a gym with platform_fee_percent';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  INSERT INTO public.gyms (
    name, slug, owner_id, status,
    address_line1, city, postcode, country, timezone,
    trial_start_date, trial_end_date, trial_member_limit, trial_status
  ) VALUES (
    'Onboarding Gym', 't4-onboarding', '20000000-0000-0000-0000-0000000000a1', 'active',
    '1 High Street', 'London', 'SW1A 1AA', 'GB', 'Europe/London',
    now(), now() + interval '14 days', 5, 'active'
  );

  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

DO $$
DECLARE
  fee numeric;
  account text;
  sub_status text;
  domain_status text;
  gym_name text;
BEGIN
  SELECT platform_fee_percent, stripe_account_id, subscription_status, custom_domain_status, name
  INTO fee, account, sub_status, domain_status, gym_name
  FROM public.gyms
  WHERE id = 'a2000000-0000-0000-0000-00000000000a';

  IF fee IS DISTINCT FROM 10 THEN
    RAISE EXCEPTION 'T4: platform_fee_percent is %', fee;
  END IF;
  IF account IS NOT NULL OR sub_status IS NOT NULL OR domain_status IS DISTINCT FROM 'none' THEN
    RAISE EXCEPTION 'T4: locked columns changed (account %, status %, domain %)', account, sub_status, domain_status;
  END IF;
  IF gym_name IS DISTINCT FROM 'T4 Gym Renamed' THEN
    RAISE EXCEPTION 'T4: gym name is %', gym_name;
  END IF;
END $$;

DO $$
DECLARE
  fee numeric;
  account text;
  sub_status text;
  domain_status text;
BEGIN
  SET ROLE service_role;
  UPDATE public.gyms
  SET
    platform_fee_percent = 0,
    stripe_account_id = 'acct_real',
    subscription_status = 'active',
    custom_domain_status = 'verified'
  WHERE id = 'a2000000-0000-0000-0000-00000000000a';
  RESET ROLE;

  SELECT platform_fee_percent, stripe_account_id, subscription_status, custom_domain_status
  INTO fee, account, sub_status, domain_status
  FROM public.gyms
  WHERE id = 'a2000000-0000-0000-0000-00000000000a';

  IF fee IS DISTINCT FROM 0 OR account IS DISTINCT FROM 'acct_real'
     OR sub_status IS DISTINCT FROM 'active' OR domain_status IS DISTINCT FROM 'verified' THEN
    RAISE EXCEPTION 'T4: service role write did not stick';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;
