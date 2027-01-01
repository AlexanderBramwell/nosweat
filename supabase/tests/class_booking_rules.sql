-- A member books only with a membership or trial, only a class on their gym's
-- timetable, and only while there is a place. Cancelling frees the place, and a
-- cancelled booking cannot be switched back on.

INSERT INTO public.gyms (id, name, slug, status) VALUES
  ('7e31a000-0000-4000-8000-00000000000a', 'Places Gym', 'places-gym', 'active'),
  ('7e31b000-0000-4000-8000-00000000000b', 'Other Places Gym', 'other-places-gym', 'active');
INSERT INTO public.gym_features (gym_id, feature_key, enabled) VALUES
  ('7e31a000-0000-4000-8000-00000000000a', 'class_booking', true),
  ('7e31a000-0000-4000-8000-00000000000a', 'trial_memberships', true),
  ('7e31b000-0000-4000-8000-00000000000b', 'class_booking', true);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('7e31c000-0000-4000-8000-000000000001', 'places-member@example.com', '{"name":"Member"}'),
  ('7e31c000-0000-4000-8000-000000000002', 'places-trial@example.com', '{"name":"Trial"}'),
  ('7e31c000-0000-4000-8000-000000000003', 'places-ended@example.com', '{"name":"Ended"}'),
  ('7e31c000-0000-4000-8000-000000000004', 'places-none@example.com', '{"name":"None"}');
UPDATE public.profiles SET role = 'member', gym_id = '7e31a000-0000-4000-8000-00000000000a'
WHERE email LIKE 'places-%';

INSERT INTO public.member_subscriptions (gym_id, user_id, stripe_subscription_id, status) VALUES
  ('7e31a000-0000-4000-8000-00000000000a', '7e31c000-0000-4000-8000-000000000001', 'sub_places', 'active');
INSERT INTO public.trial_memberships (gym_id, user_id, status, trial_end_date) VALUES
  ('7e31a000-0000-4000-8000-00000000000a', '7e31c000-0000-4000-8000-000000000002', 'active', now() + interval '3 days'),
  ('7e31a000-0000-4000-8000-00000000000a', '7e31c000-0000-4000-8000-000000000003', 'active', now() - interval '1 day');

-- One place, on the weekday that falls seven days from now.
INSERT INTO public.gym_schedule (id, gym_id, day_of_week, start_time, class_name, max_capacity, is_active)
SELECT v.id::uuid, v.gym::uuid, to_char(current_date + 7, 'FMday'), '18:30', v.name, 1, v.active
FROM (VALUES
  ('7e31d000-0000-4000-8000-000000000001', '7e31a000-0000-4000-8000-00000000000a', 'Evening', true),
  ('7e31d000-0000-4000-8000-000000000002', '7e31a000-0000-4000-8000-00000000000a', 'Retired', false),
  ('7e31d000-0000-4000-8000-000000000003', '7e31b000-0000-4000-8000-00000000000b', 'Elsewhere', true)
) AS v(id, gym, name, active);

CREATE FUNCTION pg_temp.try_booking(
  who integer, class text,
  kind text DEFAULT 'membership', state text DEFAULT 'confirmed'
) RETURNS text LANGUAGE plpgsql AS $$
DECLARE
  member uuid := ('7e31c000-0000-4000-8000-00000000000' || who)::uuid;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', member::text, true);
  SET LOCAL ROLE authenticated;
  INSERT INTO public.bookings (user_id, gym_id, class_id, class_day, class_time, class_name, booking_type, status)
  VALUES (member, '7e31a000-0000-4000-8000-00000000000a', class, 'Wrong', 'Wrong', 'Wrong', kind, state);
  RESET ROLE;
  RETURN 'booked';
EXCEPTION WHEN OTHERS THEN
  RESET ROLE;
  RETURN SQLERRM;
END $$;

DO $$
DECLARE
  day date := current_date + 7;
  evening text := '7e31d000-0000-4000-8000-000000000001__' || to_char(day, 'YYYY-FMMM-FMDD');
  needs text := 'You need an active membership or trial%';
  missing text := 'That class is not on the timetable';
  full_up text := 'A class you chose is now full%';
  direct text := 'This kind of booking cannot be made directly';
  t record;
  got text;
  saved public.bookings%ROWTYPE;
BEGIN
  FOR t IN SELECT * FROM (VALUES
    (1, 'no membership',     4, evening, 'membership', 'confirmed', needs),
    (2, 'trial has ended',   3, evening, 'membership', 'confirmed', needs),
    (3, 'made-up class',     1, 'class-1', 'membership', 'confirmed', missing),
    (4, 'retired class',     1, replace(evening, '0001__', '0002__'), 'membership', 'confirmed', missing),
    (5, 'another gym',       1, replace(evening, '0001__', '0003__'), 'membership', 'confirmed', missing),
    (6, 'wrong weekday',     1, '7e31d000-0000-4000-8000-000000000001__' || to_char(day + 1, 'YYYY-FMMM-FMDD'), 'membership', 'confirmed', missing),
    (7, 'past date',         1, '7e31d000-0000-4000-8000-000000000001__' || to_char(day - 14, 'YYYY-FMMM-FMDD'), 'membership', 'confirmed', missing),
    (8, 'date written another way', 1, '7e31d000-0000-4000-8000-000000000001__2040-01-0' ||
        (SELECT n FROM generate_series(1, 7) n
         WHERE to_char(make_date(2040, 1, n), 'FMday') = to_char(day, 'FMday')), 'membership', 'confirmed', missing),
    (9, 'unpaid day pass',   1, evening, 'day-pass', 'confirmed', direct),
    (10, 'odd status',       1, evening, 'membership', 'completed', direct),
    (11, 'member books',     1, evening, 'membership', 'confirmed', 'booked'),
    (12, 'class is full',    2, evening, 'membership', 'confirmed', full_up)
  ) AS v(n, label, who, class, kind, state, expected) ORDER BY n
  LOOP
    got := pg_temp.try_booking(t.who, t.class, t.kind, t.state);
    IF got NOT LIKE t.expected THEN
      RAISE EXCEPTION 'places: % gave "%"', t.label, got;
    END IF;
  END LOOP;

  SELECT * INTO saved FROM public.bookings WHERE class_id = evening;
  IF saved.class_name <> 'Evening' OR saved.class_time <> '6:30 PM'
     OR saved.class_day <> to_char(day, 'FMDay')
     OR saved.class_date <> (day + time '18:30') AT TIME ZONE 'Europe/London' THEN
    RAISE EXCEPTION 'places: saved % % % %', saved.class_name, saved.class_day, saved.class_time, saved.class_date;
  END IF;

  -- The member cannot change their booking, but can cancel it.
  PERFORM set_config('request.jwt.claim.sub', saved.user_id::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.bookings SET class_id = 'class-2' WHERE id = saved.id;
    RAISE EXCEPTION 'places: a member moved their booking';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  UPDATE public.bookings SET status = 'cancelled' WHERE id = saved.id;
  RESET ROLE;

  got := pg_temp.try_booking(2, evening);
  IF got <> 'booked' THEN
    RAISE EXCEPTION 'places: a cancelled place was not freed, "%"', got;
  END IF;

  PERFORM set_config('request.jwt.claim.sub', saved.user_id::text, true);
  SET LOCAL ROLE authenticated;
  BEGIN
    UPDATE public.bookings SET status = 'confirmed' WHERE id = saved.id;
    RAISE EXCEPTION 'places: a cancelled booking was switched back on';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
  IF (SELECT count(*) FROM public.bookings WHERE class_id = evening AND status = 'confirmed') <> 1 THEN
    RAISE EXCEPTION 'places: more bookings than places';
  END IF;
END $$;

-- A member can read their own trial but cannot extend it.
DO $$
DECLARE
  changed integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '7e31c000-0000-4000-8000-000000000003', true);
  SET LOCAL ROLE authenticated;
  IF NOT EXISTS (SELECT 1 FROM public.trial_memberships) THEN
    RAISE EXCEPTION 'trial: a member could not read their own trial';
  END IF;
  UPDATE public.trial_memberships SET trial_end_date = now() + interval '1 year';
  GET DIAGNOSTICS changed = ROW_COUNT;
  RESET ROLE;
  IF changed <> 0 THEN
    RAISE EXCEPTION 'trial: a member extended their own trial';
  END IF;
END $$;

-- A day pass is for one class on one date. It uses up a place, and the server is
-- told when a class is full or already booked before it takes any money.
DO $$
DECLARE
  day date := current_date + 7;
  evening text := '7e31d000-0000-4000-8000-000000000001__' || to_char(day, 'YYYY-FMMM-FMDD');
  gym uuid := '7e31a000-0000-4000-8000-00000000000a';
  visitor uuid := '7e31c000-0000-4000-8000-000000000004';
  other uuid := '7e31c000-0000-4000-8000-000000000003';
  pass record;
  got text;
BEGIN
  DELETE FROM public.bookings WHERE class_id = evening;

  SET LOCAL ROLE service_role;
  SELECT * INTO pass FROM public.day_pass_class(gym, visitor, evening);
  RESET ROLE;
  IF pass.is_full OR pass.already_booked OR pass.class_name <> 'Evening'
     OR pass.class_date <> (day + time '18:30') AT TIME ZONE 'Europe/London' THEN
    RAISE EXCEPTION 'day pass: an open class came back as %', pass;
  END IF;

  -- What the Stripe webhook saves.
  INSERT INTO public.bookings (user_id, gym_id, class_id, class_day, class_time, class_name, class_date, booking_type, status)
  VALUES (visitor, gym, evening, pass.class_day, pass.class_time, pass.class_name, pass.class_date, 'day-pass', 'confirmed');

  got := pg_temp.try_booking(1, evening);
  IF got NOT LIKE 'A class you chose is now full%' THEN
    RAISE EXCEPTION 'day pass: it did not use up the place, "%"', got;
  END IF;

  SELECT * INTO pass FROM public.day_pass_class(gym, visitor, evening);
  IF NOT pass.already_booked THEN
    RAISE EXCEPTION 'day pass: a second pass for the same class was allowed';
  END IF;
  SELECT * INTO pass FROM public.day_pass_class(gym, other, evening);
  IF NOT pass.is_full OR pass.already_booked THEN
    RAISE EXCEPTION 'day pass: a full class came back as %', pass;
  END IF;

  BEGIN
    PERFORM public.day_pass_class(gym, visitor, '7e31d000-0000-4000-8000-000000000001');
    RAISE EXCEPTION 'day pass: a class with no date was accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;

  -- The function can see who is booked, so only the server may call it.
  SET LOCAL ROLE authenticated;
  BEGIN
    PERFORM public.day_pass_class(gym, other, evening);
    RAISE EXCEPTION 'day pass: a signed-in person called the server function';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;
END $$;
