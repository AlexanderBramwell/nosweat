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
