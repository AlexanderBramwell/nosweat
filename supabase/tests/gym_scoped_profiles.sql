-- T3: gym B's owner cannot see or change gym A profiles or roles.
-- The owner is the admin on gyms.owner_id. There is no separate owner role.

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('10000000-0000-0000-0000-0000000000a1', 't3-owner-a@example.com', '{"name":"Owner A"}'),
  ('10000000-0000-0000-0000-0000000000b1', 't3-owner-b@example.com', '{"name":"Owner B"}');

INSERT INTO public.gyms (id, name, slug, owner_id, status) VALUES
  ('a1000000-0000-0000-0000-00000000000a', 'T3 Gym A', 't3-gym-a', '10000000-0000-0000-0000-0000000000a1', 'active'),
  ('b1000000-0000-0000-0000-00000000000b', 'T3 Gym B', 't3-gym-b', '10000000-0000-0000-0000-0000000000b1', 'active');

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('10000000-0000-0000-0000-0000000000a2', 't3-member-a@example.com', '{"name":"Member A"}'),
  ('10000000-0000-0000-0000-0000000000b2', 't3-member-b@example.com', '{"name":"Member B"}'),
  ('10000000-0000-0000-0000-0000000000a3', 't3-delete-a@example.com', '{"name":"Delete A"}');

UPDATE public.profiles
SET gym_id = 'a1000000-0000-0000-0000-00000000000a', role = 'member'
WHERE id IN (
  '10000000-0000-0000-0000-0000000000a2',
  '10000000-0000-0000-0000-0000000000a3'
);

UPDATE public.profiles
SET gym_id = 'b1000000-0000-0000-0000-00000000000b', role = 'member'
WHERE id = '10000000-0000-0000-0000-0000000000b2';

-- Gym B's owner sees their own gym, not gym A.
DO $$
DECLARE
  seen_a integer;
  seen_b integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000b1', true);
  SET ROLE authenticated;

  SELECT count(*) INTO seen_a
  FROM public.profiles
  WHERE id IN (
    '10000000-0000-0000-0000-0000000000a1',
    '10000000-0000-0000-0000-0000000000a2'
  );

  SELECT count(*) INTO seen_b
  FROM public.profiles
  WHERE id IN (
    '10000000-0000-0000-0000-0000000000b1',
    '10000000-0000-0000-0000-0000000000b2'
  );

  RESET ROLE;

  IF seen_a <> 0 THEN
    RAISE EXCEPTION 'T3: gym B owner saw % gym A profiles', seen_a;
  END IF;
  IF seen_b <> 2 THEN
    RAISE EXCEPTION 'T3: gym B owner saw % of their own profiles, expected 2', seen_b;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

-- A direct update or delete of a gym A profile does nothing.
DO $$
DECLARE
  member_role text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000b1', true);
  SET ROLE authenticated;

  UPDATE public.profiles
  SET role = 'coach'
  WHERE id = '10000000-0000-0000-0000-0000000000a2';
  IF FOUND THEN
    RAISE EXCEPTION 'T3: gym B owner updated a gym A profile';
  END IF;

  DELETE FROM public.profiles
  WHERE id = '10000000-0000-0000-0000-0000000000a2';
  IF FOUND THEN
    RAISE EXCEPTION 'T3: gym B owner deleted a gym A profile';
  END IF;

  RESET ROLE;

  SELECT role INTO member_role
  FROM public.profiles
  WHERE id = '10000000-0000-0000-0000-0000000000a2';
  IF member_role IS DISTINCT FROM 'member' THEN
    RAISE EXCEPTION 'T3: gym A member role is now %', member_role;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

-- update_user_role and delete_user refuse another gym.
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000b1', true);
  SET ROLE authenticated;

  BEGIN
    PERFORM public.update_user_role('10000000-0000-0000-0000-0000000000a1', 'member', NULL);
    RAISE EXCEPTION 'T3: gym B owner changed gym A owner role';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%own gym%' THEN
        RAISE;
      END IF;
  END;

  BEGIN
    PERFORM public.delete_user('10000000-0000-0000-0000-0000000000a2');
    RAISE EXCEPTION 'T3: gym B owner deleted a gym A user';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%own gym%' THEN
        RAISE;
      END IF;
  END;

  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

-- The same owner can still change a role, and delete a member, in their own gym.
DO $$
DECLARE
  changed boolean;
  member_role text;
  deleted boolean;
  still_there integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '10000000-0000-0000-0000-0000000000a1', true);
  SET ROLE authenticated;

  SELECT public.update_user_role('10000000-0000-0000-0000-0000000000a2', 'coach', NULL) INTO changed;
  SELECT public.delete_user('10000000-0000-0000-0000-0000000000a3') INTO deleted;

  RESET ROLE;

  IF changed IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'T3: gym A owner could not change a role in their gym';
  END IF;
  IF deleted IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'T3: gym A owner could not delete a member in their gym';
  END IF;

  SELECT role INTO member_role
  FROM public.profiles
  WHERE id = '10000000-0000-0000-0000-0000000000a2';
  IF member_role IS DISTINCT FROM 'coach' THEN
    RAISE EXCEPTION 'T3: gym A member role is %, expected coach', member_role;
  END IF;

  SELECT count(*) INTO still_there
  FROM public.profiles
  WHERE id = '10000000-0000-0000-0000-0000000000a3';
  IF still_there <> 0 THEN
    RAISE EXCEPTION 'T3: gym A member was not deleted';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;
