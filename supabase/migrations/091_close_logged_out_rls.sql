-- Close the logged-out holes from the 15 Dec audit.
-- SEC-01: member_subscriptions writes are service-role only. Members and owners can read.
-- SEC-02: update_user_role, delete_user (and invite_user, which had the same null-role check)
--         require a signed-in admin, and anon cannot execute them.
-- SEC-08: anon and authenticated cannot execute check_rate_limit.
-- SEC-09: every public SECURITY DEFINER function pins search_path.

-- ---------------------------------------------------------------------------
-- member_subscriptions (SEC-01)
-- The old member_subscriptions_service policy was FOR ALL USING (true) with no
-- role, so it applied to anon. Reads for the signed-in member and for that
-- gym's admin/owner stay. Writes stay with the service role (webhooks and API).
-- ---------------------------------------------------------------------------

DROP POLICY IF EXISTS "member_subscriptions_service" ON public.member_subscriptions;
DROP POLICY IF EXISTS "member_subscriptions_select_own" ON public.member_subscriptions;
DROP POLICY IF EXISTS "member_subscriptions_select_admin" ON public.member_subscriptions;

CREATE POLICY "member_subscriptions_select_own"
  ON public.member_subscriptions
  FOR SELECT
  TO authenticated
  USING ((SELECT auth.uid()) = user_id);

CREATE POLICY "member_subscriptions_select_admin"
  ON public.member_subscriptions
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid())
        AND gym_id = member_subscriptions.gym_id
        AND role IN ('admin', 'owner')
    )
    OR public.is_gym_owner(member_subscriptions.gym_id)
  );

CREATE POLICY "member_subscriptions_service"
  ON public.member_subscriptions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

REVOKE ALL ON TABLE public.member_subscriptions FROM anon;
REVOKE INSERT, UPDATE, DELETE ON TABLE public.member_subscriptions FROM authenticated;
GRANT SELECT ON TABLE public.member_subscriptions TO authenticated;

-- ---------------------------------------------------------------------------
-- Privileged functions (SEC-02). A null role must not slip through: anon has
-- no profile, so `role != 'admin'` was unknown rather than true and the old
-- functions kept going.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.invite_user(
  user_email TEXT,
  user_name TEXT,
  user_role TEXT DEFAULT 'member',
  user_coach_id TEXT DEFAULT NULL
)
RETURNS JSON
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  calling_user_role TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role INTO calling_user_role
  FROM public.profiles
  WHERE id = auth.uid();

  IF calling_user_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only admins can invite users';
  END IF;

  IF user_role NOT IN ('member', 'coach', 'admin') THEN
    RAISE EXCEPTION 'Invalid role: %', user_role;
  END IF;

  RETURN json_build_object(
    'email', user_email,
    'name', user_name,
    'role', user_role,
    'coach_id', user_coach_id
  );
END;
$$;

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
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role INTO calling_user_role
  FROM public.profiles
  WHERE id = auth.uid();

  IF calling_user_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only admins can update user roles';
  END IF;

  IF new_role NOT IN ('member', 'coach', 'admin') THEN
    RAISE EXCEPTION 'Invalid role: %', new_role;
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
  target_user_email TEXT;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT role INTO calling_user_role
  FROM public.profiles
  WHERE id = auth.uid();

  IF calling_user_role IS DISTINCT FROM 'admin' THEN
    RAISE EXCEPTION 'Only admins can delete users';
  END IF;

  IF target_user_id = auth.uid() THEN
    RAISE EXCEPTION 'You cannot delete your own account';
  END IF;

  SELECT email INTO target_user_email
  FROM public.profiles
  WHERE id = target_user_id;

  IF target_user_email IS NULL THEN
    RAISE EXCEPTION 'User not found';
  END IF;

  DELETE FROM public.profiles WHERE id = target_user_id;

  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.invite_user(text, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_user_role(uuid, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.delete_user(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.invite_user(text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_user_role(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_user(uuid) TO authenticated;

-- The rate limiter is an API-only counter. Anon could call it because
-- REVOKE FROM PUBLIC does not remove the grant Supabase gives anon directly.
REVOKE ALL ON FUNCTION public.check_rate_limit(text, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_rate_limit(text, integer, integer) TO service_role;

-- SEC-09: pin search_path on every public SECURITY DEFINER function, including
-- ones defined in earlier migrations. pg_temp goes last so a temporary object
-- cannot shadow public.
DO $$
DECLARE
  fn record;
BEGIN
  FOR fn IN
    SELECT n.nspname AS schema_name,
           p.proname AS function_name,
           pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE p.prosecdef
      AND n.nspname = 'public'
  LOOP
    EXECUTE format(
      'ALTER FUNCTION %I.%I(%s) SET search_path = public, pg_temp',
      fn.schema_name,
      fn.function_name,
      fn.args
    );
  END LOOP;
END $$;
