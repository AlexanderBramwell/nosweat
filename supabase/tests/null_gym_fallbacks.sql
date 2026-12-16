-- After the backfill, a member with one known gym has that gym.
-- A member with no evidence stays unset. A blank gym_id is no longer
-- visible to every gym.

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('70000000-0000-0000-0000-0000000000a1', 'null-gym-owner-a@example.com', '{"name":"Owner A"}'),
  ('70000000-0000-0000-0000-0000000000b1', 'null-gym-owner-b@example.com', '{"name":"Owner B"}'),
  ('70000000-0000-0000-0000-0000000000c1', 'known-member@example.com', '{"name":"Known"}'),
  ('70000000-0000-0000-0000-0000000000d1', 'unknown-member@example.com', '{"name":"Unknown"}');

INSERT INTO public.gyms (id, name, slug, owner_id, status) VALUES
  ('a7000000-0000-0000-0000-00000000000a', 'Known Gym', 'known-gym', '70000000-0000-0000-0000-0000000000a1', 'active'),
  ('b7000000-0000-0000-0000-00000000000b', 'Other Gym', 'other-gym', '70000000-0000-0000-0000-0000000000b1', 'active');

UPDATE public.profiles
SET role = 'member', gym_id = NULL
WHERE id IN (
  '70000000-0000-0000-0000-0000000000c1',
  '70000000-0000-0000-0000-0000000000d1'
);

INSERT INTO public.gym_features (gym_id, feature_key, enabled)
VALUES ('a7000000-0000-0000-0000-00000000000a', 'class_booking', true);

INSERT INTO public.bookings (user_id, class_id, class_day, class_time, class_name, booking_type, gym_id)
VALUES (
  '70000000-0000-0000-0000-0000000000c1',
  'class-known',
  'monday',
  '06:00',
  'Morning',
  'membership',
  'a7000000-0000-0000-0000-00000000000a'
);

SELECT public.backfill_known_member_gyms();

DO $$
DECLARE
  known_gym uuid;
  unknown_gym uuid;
  seen integer;
BEGIN
  SELECT gym_id INTO known_gym
  FROM public.profiles
  WHERE id = '70000000-0000-0000-0000-0000000000c1';

  SELECT gym_id INTO unknown_gym
  FROM public.profiles
  WHERE id = '70000000-0000-0000-0000-0000000000d1';

  IF known_gym IS DISTINCT FROM 'a7000000-0000-0000-0000-00000000000a' THEN
    RAISE EXCEPTION 'backfill left the known member on gym %', known_gym;
  END IF;
  IF unknown_gym IS NOT NULL THEN
    RAISE EXCEPTION 'backfill assigned a gym that was not known';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_policy pol
    JOIN pg_class c ON c.oid = pol.polrelid
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public'
      AND (
        COALESCE(pg_get_expr(pol.polqual, pol.polrelid), '') ~* 'gym_id IS NULL'
        OR COALESCE(pg_get_expr(pol.polwithcheck, pol.polrelid), '') ~* 'gym_id IS NULL'
      )
  ) THEN
    RAISE EXCEPTION 'a policy still treats a blank gym as every gym';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '70000000-0000-0000-0000-0000000000b1', true);
  SET ROLE authenticated;
  SELECT count(*) INTO seen
  FROM public.profiles
  WHERE id = '70000000-0000-0000-0000-0000000000d1';
  RESET ROLE;

  IF seen <> 0 THEN
    RAISE EXCEPTION 'gym B owner saw a member with no gym';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;
