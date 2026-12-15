-- SEC-11: is_gym_admin() was true for coaches, so coach accounts passed
-- owner policies. A coach helper is separate. Public coach profiles are
-- limited to a coach who belongs to a gym. The gym_id IS NULL fallbacks on
-- the other profile policies stay until step 1.16.

CREATE OR REPLACE FUNCTION public.is_gym_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND gym_id IS NOT NULL
  );
$$;

CREATE OR REPLACE FUNCTION public.is_gym_coach()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'coach'
      AND gym_id IS NOT NULL
  );
$$;

-- A signed-in coach can read profiles in their own gym. The null-gym
-- fallback stays for step 1.16. This no longer matches every profile.
DROP POLICY IF EXISTS "Coaches can view all profiles" ON public.profiles;
CREATE POLICY "Coaches can view all profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (
    (SELECT public.is_gym_coach())
    AND (
      gym_id = (SELECT public.get_user_gym_id())
      OR gym_id IS NULL
    )
  );

-- Public coaches page. Callers pass the gym. A coach with no gym is not public.
DROP POLICY IF EXISTS "Anyone can view coach profiles" ON public.profiles;
CREATE POLICY "Anyone can view coach profiles"
  ON public.profiles FOR SELECT
  USING (
    role = 'coach'
    AND gym_id IS NOT NULL
  );
