-- JRN-01: signup metadata cannot choose a role or a gym. join_gym attaches
-- a new member to the gym slug they signed up on. Booking and services
-- then see that gym.

INSERT INTO public.gyms (id, name, slug, status) VALUES
  ('a6000000-0000-0000-0000-00000000000a', 'Join Gym A', 'join-gym-a', 'active'),
  ('b6000000-0000-0000-0000-00000000000b', 'Join Gym B', 'join-gym-b', 'active');

INSERT INTO public.gym_features (gym_id, feature_key, enabled)
VALUES ('a6000000-0000-0000-0000-00000000000a', 'class_booking', true);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES (
  '60000000-0000-0000-0000-0000000000a1',
  'join-member@example.com',
  '{"name":"New Member","role":"admin","gym_id":"a6000000-0000-0000-0000-00000000000a"}'
);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES (
  '60000000-0000-0000-0000-0000000000c1',
  'join-coach@example.com',
  '{"name":"Coach"}'
);

UPDATE public.profiles
SET role = 'coach', gym_id = NULL
WHERE id = '60000000-0000-0000-0000-0000000000c1';

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES (
  '60000000-0000-0000-0000-0000000000d1',
  'service-coach@example.com',
  '{"name":"Service Coach"}'
);

UPDATE public.profiles
SET role = 'coach', gym_id = 'a6000000-0000-0000-0000-00000000000a', full_name = 'Service Coach'
WHERE id = '60000000-0000-0000-0000-0000000000d1';

INSERT INTO public.coach_services (coach_id, service_type, is_active, gym_id)
VALUES ('60000000-0000-0000-0000-0000000000d1', 'pt', true, 'a6000000-0000-0000-0000-00000000000a');

-- A member needs a membership, and a class on the timetable, to book.
INSERT INTO public.gym_schedule (id, gym_id, day_of_week, start_time, class_name)
VALUES ('7e34d000-0000-4000-8000-000000000001', 'a6000000-0000-0000-0000-00000000000a', to_char(current_date + 7, 'FMday'), '06:00', 'Morning');
INSERT INTO public.member_subscriptions (gym_id, user_id, stripe_subscription_id, status)
VALUES ('a6000000-0000-0000-0000-00000000000a', '60000000-0000-0000-0000-0000000000a1', 'sub_join', 'active');

DO $$
DECLARE
  new_role text;
  new_gym uuid;
BEGIN
  SELECT role, gym_id INTO new_role, new_gym
  FROM public.profiles
  WHERE id = '60000000-0000-0000-0000-0000000000a1';

  IF new_role IS DISTINCT FROM 'member' OR new_gym IS NOT NULL THEN
    RAISE EXCEPTION 'JRN-01: signup created role % gym %', new_role, new_gym;
  END IF;
END $$;

-- Before the join, a class booking for the gym is rejected.
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '60000000-0000-0000-0000-0000000000a1', true);
  SET ROLE authenticated;
  BEGIN
    INSERT INTO public.bookings (user_id, class_id, class_day, class_time, class_name, booking_type, status, gym_id)
    VALUES (
      '60000000-0000-0000-0000-0000000000a1',
      '7e34d000-0000-4000-8000-000000000001__' || to_char(current_date + 7, 'YYYY-FMMM-FMDD'),
      'monday',
      '06:00',
      'Morning',
      'membership',
      'confirmed',
      'a6000000-0000-0000-0000-00000000000a'
    );
    RAISE EXCEPTION 'JRN-01: booking succeeded before the member joined';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

DO $$
DECLARE
  joined uuid;
  new_role text;
  new_gym uuid;
  seen integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SET ROLE anon;
  BEGIN
    PERFORM public.join_gym('join-gym-a');
    RAISE EXCEPTION 'JRN-01: anon called join_gym';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claim.sub', '60000000-0000-0000-0000-0000000000c1', true);
  SET ROLE authenticated;
  BEGIN
    PERFORM public.join_gym('join-gym-a');
    RAISE EXCEPTION 'JRN-01: a coach joined as a member';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%new member%' THEN
        RAISE;
      END IF;
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claim.sub', '60000000-0000-0000-0000-0000000000a1', true);
  SET ROLE authenticated;
  SELECT public.join_gym('join-gym-a') INTO joined;

  BEGIN
    PERFORM public.join_gym('join-gym-b');
    RAISE EXCEPTION 'JRN-01: member moved to another gym';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%already belong%' THEN
        RAISE;
      END IF;
  END;

  INSERT INTO public.bookings (user_id, class_id, class_day, class_time, class_name, booking_type, status, gym_id)
  VALUES (
    '60000000-0000-0000-0000-0000000000a1',
    '7e34d000-0000-4000-8000-000000000001__' || to_char(current_date + 7, 'YYYY-FMMM-FMDD'),
    'monday',
    '06:00',
    'Morning',
    'membership',
    'confirmed',
    'a6000000-0000-0000-0000-00000000000a'
  );

  SELECT count(*) INTO seen
  FROM public.coach_services
  WHERE gym_id = 'a6000000-0000-0000-0000-00000000000a'
    AND is_active = true;

  RESET ROLE;

  SELECT role, gym_id INTO new_role, new_gym
  FROM public.profiles
  WHERE id = '60000000-0000-0000-0000-0000000000a1';

  IF joined IS DISTINCT FROM 'a6000000-0000-0000-0000-00000000000a' THEN
    RAISE EXCEPTION 'JRN-01: join returned %', joined;
  END IF;
  IF new_role IS DISTINCT FROM 'member' OR new_gym IS DISTINCT FROM 'a6000000-0000-0000-0000-00000000000a' THEN
    RAISE EXCEPTION 'JRN-01: after join role % gym %', new_role, new_gym;
  END IF;
  IF seen <> 1 THEN
    RAISE EXCEPTION 'JRN-01: member saw % services', seen;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;
