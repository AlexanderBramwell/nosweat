-- Hosted advisor follow-up: coach_accounts is gone, anon cannot call
-- privileged functions, reset_test_account is closed to anon and
-- authenticated, and the signed-in flows the app still uses keep working.

DO $$
BEGIN
  IF to_regclass('public.coach_accounts') IS NOT NULL THEN
    RAISE EXCEPTION 'coach_accounts view is still present';
  END IF;
END $$;

DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SET ROLE anon;
  BEGIN
    PERFORM 1 FROM public.coach_accounts;
    RAISE EXCEPTION 'anon read coach_accounts';
  EXCEPTION
    WHEN undefined_table THEN
      NULL;
    WHEN insufficient_privilege THEN
      NULL;
  END;
  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

-- Anon cannot execute the functions named by the advisor, nor the leftover
-- SECURITY DEFINER helpers the app does not call.
DO $$
BEGIN
  IF has_function_privilege('anon', 'public.reset_test_account()', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still has EXECUTE on reset_test_account';
  END IF;
  IF has_function_privilege('anon', 'public.delete_user(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still has EXECUTE on delete_user';
  END IF;
  IF has_function_privilege('anon', 'public.invite_user(text, text, text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still has EXECUTE on invite_user';
  END IF;
  IF has_function_privilege('anon', 'public.update_user_role(uuid, text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still has EXECUTE on update_user_role';
  END IF;
  IF has_function_privilege('anon', 'public.delete_gym_data()', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still has EXECUTE on delete_gym_data';
  END IF;
  IF has_function_privilege('anon', 'public.delete_own_account()', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still has EXECUTE on delete_own_account';
  END IF;
  IF has_function_privilege('anon', 'public.join_gym(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still has EXECUTE on join_gym';
  END IF;
  IF has_function_privilege('anon', 'public.get_class_booking_summary(text[])', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still has EXECUTE on get_class_booking_summary';
  END IF;
  IF has_function_privilege('anon', 'public.get_gym_by_slug(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still has EXECUTE on get_gym_by_slug';
  END IF;
  IF has_function_privilege('anon', 'public.gym_member_count(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still has EXECUTE on gym_member_count';
  END IF;
  IF has_function_privilege('anon', 'public.handle_new_user()', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still has EXECUTE on handle_new_user';
  END IF;
  IF has_function_privilege('anon', 'public.grant_owner_admin_on_gym_create()', 'EXECUTE') THEN
    RAISE EXCEPTION 'anon still has EXECUTE on grant_owner_admin_on_gym_create';
  END IF;

  IF has_function_privilege('authenticated', 'public.reset_test_account()', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated still has EXECUTE on reset_test_account';
  END IF;
  IF has_function_privilege('authenticated', 'public.delete_user(uuid)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated still has EXECUTE on delete_user';
  END IF;
  IF has_function_privilege('authenticated', 'public.invite_user(text, text, text, text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated still has EXECUTE on invite_user';
  END IF;
  IF has_function_privilege('authenticated', 'public.delete_own_account()', 'EXECUTE') THEN
    RAISE EXCEPTION 'authenticated still has EXECUTE on delete_own_account';
  END IF;
END $$;

DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SET ROLE anon;

  BEGIN
    PERFORM public.reset_test_account();
    RAISE EXCEPTION 'anon called reset_test_account';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  BEGIN
    PERFORM public.delete_user('00000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'anon called delete_user';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  BEGIN
    PERFORM public.invite_user('a@example.com', 'A', 'member', NULL);
    RAISE EXCEPTION 'anon called invite_user';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  BEGIN
    PERFORM public.update_user_role('00000000-0000-0000-0000-000000000001', 'admin', NULL);
    RAISE EXCEPTION 'anon called update_user_role';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  BEGIN
    PERFORM public.delete_gym_data();
    RAISE EXCEPTION 'anon called delete_gym_data';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  BEGIN
    PERFORM public.join_gym('any-gym');
    RAISE EXCEPTION 'anon called join_gym';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  BEGIN
    PERFORM public.get_class_booking_summary(ARRAY['class-1']);
    RAISE EXCEPTION 'anon called get_class_booking_summary';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;

  BEGIN
    PERFORM public.get_gym_by_slug('any-gym');
    RAISE EXCEPTION 'anon called get_gym_by_slug';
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
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000aa', true);
  SET ROLE authenticated;
  BEGIN
    PERFORM public.reset_test_account();
    RAISE EXCEPTION 'authenticated called reset_test_account';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;
  BEGIN
    PERFORM public.delete_user('00000000-0000-0000-0000-000000000001');
    RAISE EXCEPTION 'authenticated called delete_user';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;
  BEGIN
    PERFORM public.invite_user('a@example.com', 'A', 'member', NULL);
    RAISE EXCEPTION 'authenticated called invite_user';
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

-- Every public function pins search_path, including the nine that were
-- not SECURITY DEFINER.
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

-- Visitor reads still work. Those policies call the RLS helpers.
INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('10500000-0000-0000-0000-0000000000a1', 'grant-owner@example.com', '{"name":"Grant Owner"}'),
  ('10500000-0000-0000-0000-0000000000a2', 'grant-member@example.com', '{"name":"Grant Member"}');

INSERT INTO public.gyms (id, name, slug, owner_id, status)
VALUES (
  'a1050000-0000-0000-0000-00000000000a',
  'Grant Gym',
  'grant-gym',
  '10500000-0000-0000-0000-0000000000a1',
  'active'
);

INSERT INTO public.gym_branding (gym_id)
VALUES ('a1050000-0000-0000-0000-00000000000a');

INSERT INTO public.gym_features (gym_id, feature_key, enabled)
VALUES ('a1050000-0000-0000-0000-00000000000a', 'class_booking', true);

INSERT INTO public.gym_schedule (gym_id, day_of_week, start_time, class_name, is_active)
VALUES ('a1050000-0000-0000-0000-00000000000a', 'monday', '06:00', 'Morning', true);

DO $$
DECLARE
  branding integer;
  schedule integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SET ROLE anon;
  SELECT count(*) INTO branding
  FROM public.gym_branding
  WHERE gym_id = 'a1050000-0000-0000-0000-00000000000a';
  SELECT count(*) INTO schedule
  FROM public.gym_schedule
  WHERE gym_id = 'a1050000-0000-0000-0000-00000000000a';
  RESET ROLE;

  IF branding <> 1 THEN
    RAISE EXCEPTION 'visitor could not read gym branding, saw %', branding;
  END IF;
  IF schedule <> 1 THEN
    RAISE EXCEPTION 'visitor could not read the gym schedule, saw %', schedule;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

-- A member needs a membership, and a class on the timetable, to book.
INSERT INTO public.gym_schedule (id, gym_id, day_of_week, start_time, class_name)
VALUES ('7e33d000-0000-4000-8000-000000000001', 'a1050000-0000-0000-0000-00000000000a', to_char(current_date + 7, 'FMday'), '06:00', 'Morning');
INSERT INTO public.member_subscriptions (gym_id, user_id, stripe_subscription_id, status)
VALUES ('a1050000-0000-0000-0000-00000000000a', '10500000-0000-0000-0000-0000000000a2', 'sub_grant', 'active');

-- Signed-in member can still join, book, and read the class summary.
-- The owner can still change a role in their gym.
DO $$
DECLARE
  joined uuid;
  booking_id uuid;
  summary_count bigint;
  changed boolean;
  member_role text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '10500000-0000-0000-0000-0000000000a2', true);
  SET ROLE authenticated;

  SELECT public.join_gym('grant-gym') INTO joined;

  INSERT INTO public.bookings (
    user_id, gym_id, class_id, class_day, class_time, class_name,
    booking_type, status, class_date
  )
  VALUES (
    '10500000-0000-0000-0000-0000000000a2',
    'a1050000-0000-0000-0000-00000000000a',
    '7e33d000-0000-4000-8000-000000000001__' || to_char(current_date + 7, 'YYYY-FMMM-FMDD'),
    'monday',
    '06:00',
    'Morning',
    'membership',
    'confirmed',
    '2026-12-21 06:00:00+00'
  )
  RETURNING id INTO booking_id;

  SELECT booking_count INTO summary_count
  FROM public.get_class_booking_summary(ARRAY['7e33d000-0000-4000-8000-000000000001__' || to_char(current_date + 7, 'YYYY-FMMM-FMDD')]);

  RESET ROLE;

  IF joined IS DISTINCT FROM 'a1050000-0000-0000-0000-00000000000a' THEN
    RAISE EXCEPTION 'member join_gym returned %', joined;
  END IF;
  IF booking_id IS NULL THEN
    RAISE EXCEPTION 'member could not book a class';
  END IF;
  IF summary_count IS DISTINCT FROM 1 THEN
    RAISE EXCEPTION 'class booking summary count is %', summary_count;
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '10500000-0000-0000-0000-0000000000a1', true);
  SET ROLE authenticated;
  SELECT public.update_user_role('10500000-0000-0000-0000-0000000000a2', 'coach', NULL) INTO changed;
  RESET ROLE;

  IF changed IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'owner could not change a role in their gym';
  END IF;

  SELECT role INTO member_role
  FROM public.profiles
  WHERE id = '10500000-0000-0000-0000-0000000000a2';
  IF member_role IS DISTINCT FROM 'coach' THEN
    RAISE EXCEPTION 'owner role change left role as %', member_role;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;
