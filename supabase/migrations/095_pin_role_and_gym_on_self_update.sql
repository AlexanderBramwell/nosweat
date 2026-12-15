-- SEC-06: a person updating their own profile could change role or gym_id.
-- The member policy pinned role and not gym. The coach policy checked the
-- caller's current role and ignored the new role, so a coach could become
-- admin. Permissive policies are OR'd, so both checks have to pin both columns.

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING ((SELECT auth.uid()) = id)
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND role = (SELECT public.user_role())
    AND gym_id IS NOT DISTINCT FROM (SELECT public.get_user_gym_id())
  );

DROP POLICY IF EXISTS "Coaches can update own profile" ON public.profiles;
CREATE POLICY "Coaches can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (
    (SELECT auth.uid()) = id
    AND (SELECT public.user_role()) = 'coach'
  )
  WITH CHECK (
    (SELECT auth.uid()) = id
    AND role = (SELECT public.user_role())
    AND gym_id IS NOT DISTINCT FROM (SELECT public.get_user_gym_id())
  );
