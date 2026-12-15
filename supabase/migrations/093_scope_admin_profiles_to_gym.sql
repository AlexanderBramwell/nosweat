-- SEC-04: admin profile policies only checked user_role() = 'admin'.
-- Any gym owner could read, edit and delete every profile.
-- update_user_role and delete_user are SECURITY DEFINER, so they skip RLS
-- and need the same gym check.
--
-- "Coaches can view all profiles" also matched admins. Permissive policies
-- are OR'd, so that policy kept the cross-gym read open for owners.

DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    (SELECT public.user_role()) = 'admin'
    AND gym_id IS NOT NULL
    AND gym_id = (SELECT public.get_user_gym_id())
  );

DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
CREATE POLICY "Admins can update all profiles"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (
    (SELECT public.user_role()) = 'admin'
    AND gym_id IS NOT NULL
    AND gym_id = (SELECT public.get_user_gym_id())
  )
  WITH CHECK (
    (SELECT public.user_role()) = 'admin'
    AND gym_id IS NOT NULL
    AND gym_id = (SELECT public.get_user_gym_id())
  );

DROP POLICY IF EXISTS "Admins can insert profiles" ON public.profiles;
CREATE POLICY "Admins can insert profiles"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT public.user_role()) = 'admin'
    AND gym_id IS NOT NULL
    AND gym_id = (SELECT public.get_user_gym_id())
  );

DROP POLICY IF EXISTS "Admins can delete profiles" ON public.profiles;
CREATE POLICY "Admins can delete profiles"
  ON public.profiles FOR DELETE
  TO authenticated
  USING (
    (SELECT public.user_role()) = 'admin'
    AND gym_id IS NOT NULL
    AND gym_id = (SELECT public.get_user_gym_id())
  );

-- Same hole under the gym-named insert policy: an admin could insert a
-- profile into any gym. Keep the policy, but pin it to their gym.
DROP POLICY IF EXISTS "Gym admins can insert profiles" ON public.profiles;
CREATE POLICY "Gym admins can insert profiles"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    (SELECT public.user_role()) = 'admin'
    AND gym_id IS NOT NULL
    AND gym_id = (SELECT public.get_user_gym_id())
  );

DROP POLICY IF EXISTS "Coaches can view all profiles" ON public.profiles;
CREATE POLICY "Coaches can view all profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING ((SELECT public.user_role()) = 'coach');

CREATE OR REPLACE FUNCTION public.update_user_role(
  target_user_id UUID,
  new_role TEXT,
  new_coach_id TEXT DEFAULT NULL
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  calling_user_role TEXT;
  calling_gym_id UUID;
  target_gym_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role, gym_id
  INTO calling_user_role, calling_gym_id
  FROM public.profiles
  WHERE id = auth.uid();

  IF calling_user_role IS DISTINCT FROM 'admin' OR calling_gym_id IS NULL THEN
    RAISE EXCEPTION 'Only admins can update user roles';
  END IF;

  IF new_role NOT IN ('member', 'coach', 'admin') THEN
    RAISE EXCEPTION 'Invalid role: %', new_role;
  END IF;

  SELECT gym_id
  INTO target_gym_id
  FROM public.profiles
  WHERE id = target_user_id;

  IF target_gym_id IS DISTINCT FROM calling_gym_id THEN
    RAISE EXCEPTION 'You can only change roles in your own gym';
  END IF;

  UPDATE public.profiles
  SET
    role = new_role,
    coach_id = new_coach_id,
    updated_at = NOW()
  WHERE id = target_user_id;

  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_user(
  target_user_id UUID
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  calling_user_role TEXT;
  calling_gym_id UUID;
  target_gym_id UUID;
  target_user_email TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role, gym_id
  INTO calling_user_role, calling_gym_id
  FROM public.profiles
  WHERE id = auth.uid();

  IF calling_user_role IS DISTINCT FROM 'admin' OR calling_gym_id IS NULL THEN
    RAISE EXCEPTION 'Only admins can delete users';
  END IF;

  IF target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot delete your own account';
  END IF;

  SELECT email, gym_id
  INTO target_user_email, target_gym_id
  FROM public.profiles
  WHERE id = target_user_id;

  IF target_user_email IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  IF target_gym_id IS DISTINCT FROM calling_gym_id THEN
    RAISE EXCEPTION 'You can only delete users in your own gym';
  END IF;

  DELETE FROM public.profiles WHERE id = target_user_id;

  RETURN TRUE;
END;
$$;
