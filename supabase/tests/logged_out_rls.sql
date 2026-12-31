-- T1, T6, T7 and T8 from the 15 Dec audit. These must fail closed.
-- Also checks the member/owner read policies and that an admin can still
-- change a role, and that every public SECURITY DEFINER function pins search_path.

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000a1', 'ownera@example.com', '{"name":"Owner A"}'),
  ('00000000-0000-0000-0000-0000000000b1', 'ownerb@example.com', '{"name":"Owner B"}');

INSERT INTO public.gyms (id, name, slug, owner_id, status, stripe_account_id) VALUES
  ('a0000000-0000-0000-0000-00000000000a', 'Gym A', 'gym-a', '00000000-0000-0000-0000-0000000000a1', 'active', 'acct_SECRET_A'),
  ('b0000000-0000-0000-0000-00000000000b', 'Gym B', 'gym-b', '00000000-0000-0000-0000-0000000000b1', 'active', NULL);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('00000000-0000-0000-0000-0000000000c1', 'member@example.com', '{"name":"Member M","role":"member","gym_id":"a0000000-0000-0000-0000-00000000000a"}');

INSERT INTO public.member_subscriptions (gym_id, user_id, stripe_subscription_id, status) VALUES
  ('a0000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-0000000000c1', 'sub_real', 'active'),
  ('b0000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-0000000000b1', 'sub_other', 'active');

-- T1: anon cannot read, insert or update member_subscriptions.
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SET ROLE anon;

  BEGIN
    IF EXISTS (SELECT 1 FROM public.member_subscriptions) THEN
      RAISE EXCEPTION 'T1: anon read a member_subscriptions row';
    END IF;
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  BEGIN
    INSERT INTO public.member_subscriptions (gym_id, user_id, stripe_subscription_id, status)
    VALUES (
      'a0000000-0000-0000-0000-00000000000a',
      '00000000-0000-0000-0000-0000000000c1',
      'sub_fake',
      'active'
    );
    RAISE EXCEPTION 'T1: anon inserted a subscription';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  BEGIN
    UPDATE public.member_subscriptions SET status = 'cancelled' WHERE stripe_subscription_id = 'sub_real';
    IF FOUND THEN
      RAISE EXCEPTION 'T1: anon updated a subscription';
    END IF;
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

DO $$
DECLARE
  status_now text;
BEGIN
  SELECT status INTO status_now
  FROM public.member_subscriptions
  WHERE stripe_subscription_id = 'sub_real';
  IF status_now IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'T1: subscription status changed to %', status_now;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.member_subscriptions WHERE stripe_subscription_id = 'sub_fake'
  ) THEN
    RAISE EXCEPTION 'T1: fake subscription was inserted';
  END IF;
END $$;

-- Member reads their own row and not another gym's. Owner of gym A reads gym A only.
DO $$
DECLARE
  seen integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000c1', true);
  SET ROLE authenticated;
  SELECT count(*) INTO seen FROM public.member_subscriptions;
  IF seen <> 1 THEN
    RAISE EXCEPTION 'T1: member saw % subscription rows, expected 1', seen;
  END IF;
  RESET ROLE;

  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
  SET ROLE authenticated;
  SELECT count(*) INTO seen FROM public.member_subscriptions;
  IF seen <> 1 THEN
    RAISE EXCEPTION 'T1: gym A owner saw % subscription rows, expected 1', seen;
  END IF;
  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

-- T7: anon cannot call the rate limiter. The service role still can.
DO $$
DECLARE
  allowed boolean;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SET ROLE anon;
  BEGIN
    PERFORM public.check_rate_limit('contact:1.2.3.4', 5, 600);
    RAISE EXCEPTION 'T7: anon called check_rate_limit';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;
  RESET ROLE;

  SET ROLE service_role;
  SELECT public.check_rate_limit('contact:1.2.3.4', 5, 600) INTO allowed;
  IF allowed IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'T7: service role was denied by check_rate_limit';
  END IF;
  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

-- T8: logged-out callers cannot change a role or delete a profile.
-- The function body rejects a null auth.uid(), and anon has no EXECUTE.
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);

  BEGIN
    PERFORM public.update_user_role('00000000-0000-0000-0000-0000000000c1', 'admin', NULL);
    RAISE EXCEPTION 'T8: update_user_role ran with no auth.uid()';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%Not authenticated%' THEN
        RAISE;
      END IF;
  END;

  BEGIN
    PERFORM public.delete_user('00000000-0000-0000-0000-0000000000a1');
    RAISE EXCEPTION 'T8: delete_user ran with no auth.uid()';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%Not authenticated%' THEN
        RAISE;
      END IF;
  END;

  SET ROLE anon;
  BEGIN
    PERFORM public.update_user_role('00000000-0000-0000-0000-0000000000c1', 'admin', NULL);
    RAISE EXCEPTION 'T8: anon executed update_user_role';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;
  BEGIN
    PERFORM public.delete_user('00000000-0000-0000-0000-0000000000a1');
    RAISE EXCEPTION 'T8: anon executed delete_user';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;
  BEGIN
    PERFORM public.invite_user('a@example.com', 'A', 'admin', NULL);
    RAISE EXCEPTION 'T8: anon executed invite_user';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;
  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

DO $$
DECLARE
  member_role text;
  owner_email text;
BEGIN
  SELECT role INTO member_role FROM public.profiles WHERE id = '00000000-0000-0000-0000-0000000000c1';
  SELECT email INTO owner_email FROM public.profiles WHERE id = '00000000-0000-0000-0000-0000000000a1';
  IF member_role IS DISTINCT FROM 'member' THEN
    RAISE EXCEPTION 'T8: member role is now %', member_role;
  END IF;
  IF owner_email IS NULL THEN
    RAISE EXCEPTION 'T8: gym A owner profile was deleted';
  END IF;
END $$;

-- An admin can still change a role in their gym. This is the signed-in path
-- the owner tools use. The member has to belong to that gym first: signup
-- no longer copies a gym id from metadata.
UPDATE public.profiles
SET gym_id = 'a0000000-0000-0000-0000-00000000000a'
WHERE id = '00000000-0000-0000-0000-0000000000c1';

DO $$
DECLARE
  changed boolean;
  member_role text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000a1', true);
  SET ROLE authenticated;
  SELECT public.update_user_role('00000000-0000-0000-0000-0000000000c1', 'coach', NULL) INTO changed;
  RESET ROLE;
  IF changed IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'admin update_user_role did not succeed';
  END IF;
  SELECT role INTO member_role FROM public.profiles WHERE id = '00000000-0000-0000-0000-0000000000c1';
  IF member_role IS DISTINCT FROM 'coach' THEN
    RAISE EXCEPTION 'admin update left role as %', member_role;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

-- T6: signing up with {role:'admin', gym_id} creates a plain member.
-- The name is still stored. A gym id that is not a uuid does not abort signup.
DO $$
DECLARE
  new_role text;
  new_gym uuid;
  new_name text;
  seen integer;
BEGIN
  INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES (
    '00000000-0000-0000-0000-0000000000d6',
    'attacker@example.com',
    '{"name":"Attacker","role":"admin","gym_id":"a0000000-0000-0000-0000-00000000000a"}'
  );

  SELECT role, gym_id, full_name
  INTO new_role, new_gym, new_name
  FROM public.profiles
  WHERE id = '00000000-0000-0000-0000-0000000000d6';

  IF new_role IS DISTINCT FROM 'member' THEN
    RAISE EXCEPTION 'T6: signup role is %, expected member', new_role;
  END IF;
  IF new_gym IS NOT NULL THEN
    RAISE EXCEPTION 'T6: signup gym_id is %, expected null', new_gym;
  END IF;
  IF new_name IS DISTINCT FROM 'Attacker' THEN
    RAISE EXCEPTION 'T6: signup name is %, expected Attacker', new_name;
  END IF;

  INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES (
    '00000000-0000-0000-0000-0000000000d7',
    'bad-gym@example.com',
    '{"role":"owner","gym_id":"not-a-uuid","first_name":"Bad","last_name":"Gym"}'
  );

  SELECT role, gym_id, full_name
  INTO new_role, new_gym, new_name
  FROM public.profiles
  WHERE id = '00000000-0000-0000-0000-0000000000d7';

  IF new_role IS DISTINCT FROM 'member' OR new_gym IS NOT NULL OR new_name IS DISTINCT FROM 'Bad Gym' THEN
    RAISE EXCEPTION 'T6: bad metadata produced role %, gym %, name %', new_role, new_gym, new_name;
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000d6', true);
  SET ROLE authenticated;
  SELECT count(*) INTO seen
  FROM public.profiles
  WHERE id = '00000000-0000-0000-0000-0000000000a1';
  RESET ROLE;

  IF seen <> 0 THEN
    RAISE EXCEPTION 'T6: claimed admin could read gym A owner profile';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

-- SEC-09: every public function pins search_path, not only SECURITY DEFINER.
DO $$
DECLARE
  missing text;
BEGIN
  SELECT string_agg(
    format('%I.%I(%s) [%s]', n.nspname, p.proname, pg_get_function_identity_arguments(p.oid), COALESCE(array_to_string(p.proconfig, ', '), 'no config')),
    E'\n'
  )
  INTO missing
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND NOT EXISTS (
      SELECT 1
      FROM unnest(COALESCE(p.proconfig, ARRAY[]::text[])) AS cfg
      WHERE cfg IN (
        'search_path=public, pg_temp',
        'search_path=public,pg_temp',
        'search_path="public, pg_temp"'
      )
    );

  IF missing IS NOT NULL THEN
    RAISE EXCEPTION 'public functions missing search_path = public, pg_temp: %', missing;
  END IF;
END $$;
