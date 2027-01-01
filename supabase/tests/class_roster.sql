-- Coaches and the owner can read who booked a class in their own gym,
-- with names. A member cannot see another member, and a coach at another gym
-- sees nothing.

INSERT INTO public.gyms (id, name, slug, status) VALUES
  ('7e21a000-0000-4000-8000-00000000000a', 'Roster Gym', 'roster-gym', 'active'),
  ('7e21b000-0000-4000-8000-00000000000b', 'Other Roster Gym', 'other-roster-gym', 'active');

INSERT INTO public.gym_features (gym_id, feature_key, enabled)
VALUES ('7e21a000-0000-4000-8000-00000000000a', 'class_booking', true);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('7e21c000-0000-4000-8000-000000000001', 'roster-member@example.com', '{"name":"Roster Member"}'),
  ('7e21c000-0000-4000-8000-000000000002', 'roster-member2@example.com', '{"name":"Second Member"}'),
  ('7e21c000-0000-4000-8000-000000000004', 'roster-coach@example.com', '{"name":"Coach"}'),
  ('7e21c000-0000-4000-8000-000000000005', 'roster-admin@example.com', '{"name":"Admin"}'),
  ('7e21c000-0000-4000-8000-000000000006', 'roster-other@example.com', '{"name":"Other Coach"}');

UPDATE public.profiles AS p
SET role = v.role, gym_id = v.gym::uuid
FROM (VALUES
  ('roster-member@example.com', 'member', '7e21a000-0000-4000-8000-00000000000a'),
  ('roster-member2@example.com', 'member', '7e21a000-0000-4000-8000-00000000000a'),
  ('roster-coach@example.com', 'coach', '7e21a000-0000-4000-8000-00000000000a'),
  ('roster-admin@example.com', 'admin', '7e21a000-0000-4000-8000-00000000000a'),
  ('roster-other@example.com', 'coach', '7e21b000-0000-4000-8000-00000000000b')
) AS v(email, role, gym)
WHERE p.email = v.email;

INSERT INTO public.bookings (user_id, gym_id, class_id, class_day, class_time, class_name, booking_type, status)
VALUES (
  '7e21c000-0000-4000-8000-000000000001', '7e21a000-0000-4000-8000-00000000000a',
  'roster-class', 'Monday', '6:00 AM', 'Group Training', 'membership', 'confirmed'
);

DO $$
DECLARE
  viewer record;
  seen integer;
  named integer;
BEGIN
  FOR viewer IN
    SELECT id, email, email IN ('roster-coach@example.com', 'roster-admin@example.com') AS allowed
    FROM public.profiles
    WHERE email LIKE 'roster-%' AND email <> 'roster-member@example.com'
  LOOP
    PERFORM set_config('request.jwt.claim.sub', viewer.id::text, true);
    SET ROLE authenticated;
    SELECT count(*) INTO seen FROM public.bookings WHERE class_id = 'roster-class';
    SELECT count(*) INTO named FROM public.profiles
    WHERE id = '7e21c000-0000-4000-8000-000000000001' AND full_name = 'Roster Member';
    RESET ROLE;

    IF seen <> viewer.allowed::integer OR named <> viewer.allowed::integer THEN
      RAISE EXCEPTION 'roster: % saw % bookings and % names', viewer.email, seen, named;
    END IF;
  END LOOP;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

-- A booking that would be accepted, if it did not claim to be attended.
INSERT INTO public.gym_schedule (id, gym_id, day_of_week, start_time, class_name)
VALUES ('7e35d000-0000-4000-8000-000000000001', '7e21a000-0000-4000-8000-00000000000a', to_char(current_date + 7, 'FMday'), '06:00', 'Morning');
INSERT INTO public.member_subscriptions (gym_id, user_id, stripe_subscription_id, status)
VALUES ('7e21a000-0000-4000-8000-00000000000a', '7e21c000-0000-4000-8000-000000000001', 'sub_roster', 'active');

-- Attendance: a coach and the owner can mark it in their own gym. Nobody else
-- can, and a member cannot write it on their own booking.
DO $$
DECLARE
  viewer record;
  target uuid;
  refused boolean;
  saved boolean;
BEGIN
  SELECT id INTO target FROM public.bookings WHERE class_id = 'roster-class';

  FOR viewer IN
    SELECT id, email, email IN ('roster-coach@example.com', 'roster-admin@example.com') AS allowed
    FROM public.profiles WHERE email LIKE 'roster-%'
  LOOP
    UPDATE public.bookings SET attended = NULL WHERE id = target;
    PERFORM set_config('request.jwt.claim.sub', viewer.id::text, true);
    SET ROLE authenticated;
    refused := false;
    BEGIN
      PERFORM public.mark_class_attendance(target, true);
    EXCEPTION WHEN insufficient_privilege OR no_data_found THEN
      refused := true;
    END;
    RESET ROLE;
    SELECT attended IS TRUE INTO saved FROM public.bookings WHERE id = target;
    IF refused = viewer.allowed OR saved <> viewer.allowed THEN
      RAISE EXCEPTION 'attendance: % refused % saved %', viewer.email, refused, saved;
    END IF;
  END LOOP;

  PERFORM set_config('request.jwt.claim.sub', '7e21c000-0000-4000-8000-000000000001', true);

  UPDATE public.bookings SET attended = NULL WHERE id = target;
  SET ROLE authenticated;
  BEGIN
    UPDATE public.bookings SET attended = true WHERE id = target;
    RAISE EXCEPTION 'attendance: a member marked their own booking';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public.bookings (user_id, gym_id, class_id, class_day, class_time, class_name, booking_type, status, attended)
    VALUES ('7e21c000-0000-4000-8000-000000000001', '7e21a000-0000-4000-8000-00000000000a',
      '7e35d000-0000-4000-8000-000000000001__' || to_char(current_date + 7, 'YYYY-FMMM-FMDD'), 'Monday', '6:00 AM', 'Group Training', 'membership', 'confirmed', true);
    RAISE EXCEPTION 'attendance: a member booked as already attended';
  EXCEPTION WHEN insufficient_privilege THEN
    IF SQLERRM NOT LIKE 'Only a coach%' THEN RAISE; END IF;
  END;
  RESET ROLE;

  UPDATE public.bookings SET attended = false WHERE id = target;
  SET ROLE authenticated;
  BEGIN
    UPDATE public.bookings SET status = 'cancelled' WHERE id = target;
    RAISE EXCEPTION 'attendance: a member cancelled a class already marked as missed';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  -- An unmarked booking can still be cancelled by its member.
  UPDATE public.bookings SET attended = NULL WHERE id = target;
  SET ROLE authenticated;
  UPDATE public.bookings SET status = 'cancelled' WHERE id = target;
  RESET ROLE;
  IF NOT EXISTS (SELECT 1 FROM public.bookings WHERE id = target AND status = 'cancelled') THEN
    RAISE EXCEPTION 'attendance: a member could not cancel an unmarked booking';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

-- The class list names everyone booked at the coach's gym, even a day pass
-- visitor whose account is at another gym. It never shows another gym's list.
INSERT INTO public.bookings (user_id, gym_id, class_id, class_day, class_time, class_name, booking_type, status)
VALUES (
  '7e21c000-0000-4000-8000-000000000006', '7e21a000-0000-4000-8000-00000000000a',
  'roster-visitor', 'Monday', '6:00 AM', 'Group Training', 'day-pass', 'confirmed'
);

DO $$
DECLARE
  viewer record;
  listed text;
  refused boolean;
BEGIN
  FOR viewer IN SELECT id, email FROM public.profiles WHERE email LIKE 'roster-%' LOOP
    PERFORM set_config('request.jwt.claim.sub', viewer.id::text, true);
    SET LOCAL ROLE authenticated;
    refused := false;
    listed := NULL;
    BEGIN
      SELECT string_agg(full_name, ',') INTO listed
      FROM public.class_roster(ARRAY['roster-visitor']);
    EXCEPTION WHEN insufficient_privilege THEN
      refused := true;
    END;
    RESET ROLE;

    IF refused <> (viewer.email LIKE 'roster-member%')
       OR listed IS DISTINCT FROM
         (CASE WHEN viewer.email IN ('roster-coach@example.com', 'roster-admin@example.com') THEN 'Other Coach' END) THEN
      RAISE EXCEPTION 'roster names: % refused % saw %', viewer.email, refused, listed;
    END IF;
  END LOOP;
END $$;
