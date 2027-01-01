-- CQ-01 / JRN-01: a new member signs up on a gym, joins that gym,
-- books a class, and can see the booking. Someone at another gym cannot.

INSERT INTO public.gyms (id, name, slug, status) VALUES
  ('a8000000-0000-0000-0000-00000000000a', 'Signup Gym', 'signup-gym', 'active'),
  ('b8000000-0000-0000-0000-00000000000b', 'Other Signup Gym', 'other-signup-gym', 'active');

INSERT INTO public.gym_features (gym_id, feature_key, enabled)
VALUES ('a8000000-0000-0000-0000-00000000000a', 'class_booking', true);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES (
  '80000000-0000-0000-0000-0000000000a1',
  'signup-booker@example.com',
  '{"name":"Booker","role":"admin","gym_id":"b8000000-0000-0000-0000-00000000000b"}'
);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES (
  '80000000-0000-0000-0000-0000000000b1',
  'other-signup-member@example.com',
  '{"name":"Other"}'
);

UPDATE public.profiles
SET role = 'member', gym_id = 'b8000000-0000-0000-0000-00000000000b'
WHERE id = '80000000-0000-0000-0000-0000000000b1';

-- A member needs a membership, and a class on the timetable, to book.
INSERT INTO public.gym_schedule (id, gym_id, day_of_week, start_time, class_name)
VALUES ('7e32d000-0000-4000-8000-000000000001', 'a8000000-0000-0000-0000-00000000000a', to_char(current_date + 7, 'FMday'), '06:00', 'Morning');
INSERT INTO public.member_subscriptions (gym_id, user_id, stripe_subscription_id, status)
VALUES ('a8000000-0000-0000-0000-00000000000a', '80000000-0000-0000-0000-0000000000a1', 'sub_signup', 'active');

DO $$
DECLARE
  new_role text;
  new_gym uuid;
  joined uuid;
  booking_id uuid;
  seen_name text;
  seen_status text;
  seen_gym uuid;
  other_seen integer;
BEGIN
  SELECT role, gym_id INTO new_role, new_gym
  FROM public.profiles
  WHERE id = '80000000-0000-0000-0000-0000000000a1';

  IF new_role IS DISTINCT FROM 'member' OR new_gym IS NOT NULL THEN
    RAISE EXCEPTION '1.17: signup created role % gym %', new_role, new_gym;
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '80000000-0000-0000-0000-0000000000a1', true);
  SET ROLE authenticated;

  SELECT public.join_gym('signup-gym') INTO joined;

  INSERT INTO public.bookings (
    user_id, gym_id, class_id, class_day, class_time, class_name,
    booking_type, status, class_date
  )
  VALUES (
    '80000000-0000-0000-0000-0000000000a1',
    'a8000000-0000-0000-0000-00000000000a',
    '7e32d000-0000-4000-8000-000000000001__' || to_char(current_date + 7, 'YYYY-FMMM-FMDD'),
    'Monday',
    '06:00',
    'Morning',
    'membership',
    'confirmed',
    '2026-12-21 06:00:00+00'
  )
  RETURNING id INTO booking_id;

  SELECT class_name, status, gym_id
  INTO seen_name, seen_status, seen_gym
  FROM public.bookings
  WHERE id = booking_id;

  RESET ROLE;

  IF joined IS DISTINCT FROM 'a8000000-0000-0000-0000-00000000000a' THEN
    RAISE EXCEPTION '1.17: join returned %', joined;
  END IF;
  IF seen_name IS DISTINCT FROM 'Morning'
     OR seen_status IS DISTINCT FROM 'confirmed'
     OR seen_gym IS DISTINCT FROM 'a8000000-0000-0000-0000-00000000000a' THEN
    RAISE EXCEPTION '1.17: member saw name % status % gym %', seen_name, seen_status, seen_gym;
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '80000000-0000-0000-0000-0000000000b1', true);
  SET ROLE authenticated;
  SELECT count(*) INTO other_seen
  FROM public.bookings
  WHERE id = booking_id;
  RESET ROLE;

  IF other_seen <> 0 THEN
    RAISE EXCEPTION '1.17: another gym saw the booking';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;
