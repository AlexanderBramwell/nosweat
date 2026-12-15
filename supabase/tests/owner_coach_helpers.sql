-- SEC-11: a coach is not an admin. Owner policies that call is_gym_admin()
-- refuse a coach. Public coach rows are coaches who belong to a gym.

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('50000000-0000-0000-0000-0000000000a1', 't12-owner@example.com', '{"name":"Owner"}'),
  ('50000000-0000-0000-0000-0000000000b1', 't12-owner-b@example.com', '{"name":"Owner B"}');

INSERT INTO public.gyms (id, name, slug, owner_id, status) VALUES
  ('a5000000-0000-0000-0000-00000000000a', 'T12 Gym A', 't12-gym-a', '50000000-0000-0000-0000-0000000000a1', 'active'),
  ('b5000000-0000-0000-0000-00000000000b', 'T12 Gym B', 't12-gym-b', '50000000-0000-0000-0000-0000000000b1', 'active');

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('50000000-0000-0000-0000-0000000000c1', 't12-coach-a@example.com', '{"name":"Coach A"}'),
  ('50000000-0000-0000-0000-0000000000c2', 't12-coach-b@example.com', '{"name":"Coach B"}'),
  ('50000000-0000-0000-0000-0000000000c3', 't12-coach-none@example.com', '{"name":"Coach None"}');

UPDATE public.profiles
SET role = 'coach', gym_id = 'a5000000-0000-0000-0000-00000000000a'
WHERE id = '50000000-0000-0000-0000-0000000000c1';

UPDATE public.profiles
SET role = 'coach', gym_id = 'b5000000-0000-0000-0000-00000000000b'
WHERE id = '50000000-0000-0000-0000-0000000000c2';

UPDATE public.profiles
SET role = 'coach', gym_id = NULL
WHERE id = '50000000-0000-0000-0000-0000000000c3';

DO $$
DECLARE
  admin_flag boolean;
  coach_flag boolean;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '50000000-0000-0000-0000-0000000000c1', true);
  SET ROLE authenticated;
  SELECT public.is_gym_admin(), public.is_gym_coach() INTO admin_flag, coach_flag;
  RESET ROLE;

  IF admin_flag IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'SEC-11: coach was treated as an admin';
  END IF;
  IF coach_flag IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'SEC-11: coach helper was false for a coach';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', '50000000-0000-0000-0000-0000000000a1', true);
  SET ROLE authenticated;
  SELECT public.is_gym_admin(), public.is_gym_coach() INTO admin_flag, coach_flag;
  RESET ROLE;

  IF admin_flag IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'SEC-11: owner admin was not an admin';
  END IF;
  IF coach_flag IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'SEC-11: owner was treated as a coach';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

-- A coach cannot create a program. The owner of that gym can.
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '50000000-0000-0000-0000-0000000000c1', true);
  SET ROLE authenticated;
  BEGIN
    INSERT INTO public.gym_programs (gym_id, slug, title)
    VALUES ('a5000000-0000-0000-0000-00000000000a', 'coach-program', 'Coach program');
    RAISE EXCEPTION 'SEC-11: coach inserted a gym program';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claim.sub', '50000000-0000-0000-0000-0000000000a1', true);
  SET ROLE authenticated;
  INSERT INTO public.gym_programs (gym_id, slug, title)
  VALUES ('a5000000-0000-0000-0000-00000000000a', 'owner-program', 'Owner program');
  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

-- Public coach list for one gym does not include the other gym, or a coach with no gym.
DO $$
DECLARE
  seen integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);
  SET ROLE anon;

  SELECT count(*) INTO seen
  FROM public.profiles
  WHERE role = 'coach'
    AND gym_id = 'a5000000-0000-0000-0000-00000000000a';
  IF seen <> 1 THEN
    RAISE EXCEPTION 'SEC-11: gym A public coaches returned %', seen;
  END IF;

  SELECT count(*) INTO seen
  FROM public.profiles
  WHERE role = 'coach'
    AND id = '50000000-0000-0000-0000-0000000000c3';
  IF seen <> 0 THEN
    RAISE EXCEPTION 'SEC-11: a coach with no gym was public';
  END IF;

  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;
