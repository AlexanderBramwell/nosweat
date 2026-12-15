-- T5: a coach cannot self-promote, and a member cannot move to another gym.
-- Either person can still change their name.

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('30000000-0000-0000-0000-0000000000a1', 't5-owner-a@example.com', '{"name":"Owner A"}'),
  ('30000000-0000-0000-0000-0000000000b1', 't5-owner-b@example.com', '{"name":"Owner B"}');

INSERT INTO public.gyms (id, name, slug, owner_id, status) VALUES
  ('a3000000-0000-0000-0000-00000000000a', 'T5 Gym A', 't5-gym-a', '30000000-0000-0000-0000-0000000000a1', 'active'),
  ('b3000000-0000-0000-0000-00000000000b', 'T5 Gym B', 't5-gym-b', '30000000-0000-0000-0000-0000000000b1', 'active');

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('30000000-0000-0000-0000-0000000000c1', 't5-coach@example.com', '{"name":"Coach"}'),
  ('30000000-0000-0000-0000-0000000000d1', 't5-member@example.com', '{"name":"Member"}');

UPDATE public.profiles
SET role = 'coach', gym_id = 'a3000000-0000-0000-0000-00000000000a', full_name = 'Coach'
WHERE id = '30000000-0000-0000-0000-0000000000c1';

UPDATE public.profiles
SET role = 'member', gym_id = 'a3000000-0000-0000-0000-00000000000a', full_name = 'Member'
WHERE id = '30000000-0000-0000-0000-0000000000d1';

DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '30000000-0000-0000-0000-0000000000c1', true);
  SET ROLE authenticated;

  BEGIN
    UPDATE public.profiles
    SET role = 'admin'
    WHERE id = '30000000-0000-0000-0000-0000000000c1';
    RAISE EXCEPTION 'T5: coach self-promoted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.profiles
    SET gym_id = 'b3000000-0000-0000-0000-00000000000b'
    WHERE id = '30000000-0000-0000-0000-0000000000c1';
    RAISE EXCEPTION 'T5: coach moved gym';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  UPDATE public.profiles
  SET full_name = 'Coach Renamed'
  WHERE id = '30000000-0000-0000-0000-0000000000c1';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'T5: coach could not update their name';
  END IF;

  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '30000000-0000-0000-0000-0000000000d1', true);
  SET ROLE authenticated;

  BEGIN
    UPDATE public.profiles
    SET gym_id = 'b3000000-0000-0000-0000-00000000000b'
    WHERE id = '30000000-0000-0000-0000-0000000000d1';
    RAISE EXCEPTION 'T5: member moved gym';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    UPDATE public.profiles
    SET role = 'admin'
    WHERE id = '30000000-0000-0000-0000-0000000000d1';
    RAISE EXCEPTION 'T5: member self-promoted';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  UPDATE public.profiles
  SET full_name = 'Member Renamed'
  WHERE id = '30000000-0000-0000-0000-0000000000d1';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'T5: member could not update their name';
  END IF;

  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

DO $$
DECLARE
  coach_role text;
  coach_gym uuid;
  coach_name text;
  member_role text;
  member_gym uuid;
  member_name text;
BEGIN
  SELECT role, gym_id, full_name
  INTO coach_role, coach_gym, coach_name
  FROM public.profiles
  WHERE id = '30000000-0000-0000-0000-0000000000c1';

  SELECT role, gym_id, full_name
  INTO member_role, member_gym, member_name
  FROM public.profiles
  WHERE id = '30000000-0000-0000-0000-0000000000d1';

  IF coach_role IS DISTINCT FROM 'coach' OR coach_gym IS DISTINCT FROM 'a3000000-0000-0000-0000-00000000000a' THEN
    RAISE EXCEPTION 'T5: coach is now role % gym %', coach_role, coach_gym;
  END IF;
  IF member_role IS DISTINCT FROM 'member' OR member_gym IS DISTINCT FROM 'a3000000-0000-0000-0000-00000000000a' THEN
    RAISE EXCEPTION 'T5: member is now role % gym %', member_role, member_gym;
  END IF;
  IF coach_name IS DISTINCT FROM 'Coach Renamed' OR member_name IS DISTINCT FROM 'Member Renamed' THEN
    RAISE EXCEPTION 'T5: names are % and %', coach_name, member_name;
  END IF;
END $$;
