-- JRN-01: a new member is created with no gym. Signup metadata still
-- cannot set role or gym_id. The member joins by slug, and only while
-- they are a member with no gym yet. The function never changes role.

CREATE OR REPLACE FUNCTION public.join_gym(gym_slug text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  caller_id uuid;
  caller_role text;
  caller_gym uuid;
  target_gym uuid;
BEGIN
  caller_id := auth.uid();
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role, gym_id
  INTO caller_role, caller_gym
  FROM public.profiles
  WHERE id = caller_id;

  IF caller_role IS DISTINCT FROM 'member' THEN
    RAISE EXCEPTION 'Only a new member can join a gym';
  END IF;

  SELECT id
  INTO target_gym
  FROM public.gyms
  WHERE slug = gym_slug
    AND status = 'active';

  IF target_gym IS NULL THEN
    RAISE EXCEPTION 'Gym not found';
  END IF;

  IF caller_gym IS NOT NULL THEN
    IF caller_gym = target_gym THEN
      RETURN caller_gym;
    END IF;
    RAISE EXCEPTION 'You already belong to a gym';
  END IF;

  UPDATE public.profiles
  SET gym_id = target_gym,
      updated_at = now()
  WHERE id = caller_id
    AND role = 'member'
    AND gym_id IS NULL;

  RETURN target_gym;
END;
$$;

REVOKE ALL ON FUNCTION public.join_gym(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_gym(text) TO authenticated;
