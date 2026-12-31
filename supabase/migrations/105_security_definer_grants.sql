-- Hosted advisor: drop the unused coach_accounts view, stop anon and
-- authenticated calling functions the app does not use, and pin search_path
-- on every public function.
--
-- Nothing in src/ or api/ reads coach_accounts. The view ran as its owner
-- and listed every coach and admin across gyms, bypassing profiles RLS.
--
-- RLS helpers stay executable where a policy calls them. PUBLIC policies
-- such as "Gym staff can view gym profiles" call user_role() and
-- get_user_gym_id(), so anon still needs EXECUTE on those helpers or a
-- visitor read fails. Trigger functions do not need EXECUTE for callers.

DROP VIEW IF EXISTS public.coach_accounts;

-- Pin search_path on every public function, including the nine that were
-- not SECURITY DEFINER. pg_temp goes last so a temporary object cannot
-- shadow public.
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
    WHERE n.nspname = 'public'
  LOOP
    EXECUTE format(
      'ALTER FUNCTION %I.%I(%s) SET search_path = public, pg_temp',
      fn.schema_name,
      fn.function_name,
      fn.args
    );
  END LOOP;
END $$;

-- Start from no caller grants, then put back only what a policy or the
-- app still needs. REVOKE FROM PUBLIC does not remove the grant Supabase
-- gives anon and authenticated directly.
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
    WHERE n.nspname = 'public'
  LOOP
    EXECUTE format(
      'REVOKE ALL ON FUNCTION %I.%I(%s) FROM PUBLIC, anon, authenticated',
      fn.schema_name,
      fn.function_name,
      fn.args
    );
  END LOOP;
END $$;

-- Policies that apply to PUBLIC, including a logged-out visitor.
GRANT EXECUTE ON FUNCTION public.get_user_gym_id() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.user_role() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_gym_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_gym_owner(uuid) TO anon, authenticated;

-- Signed-in policies and booking triggers.
GRANT EXECUTE ON FUNCTION public.is_gym_coach() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_feature_enabled(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.service_booking_payment_status(uuid) TO authenticated;

-- RPCs the app still calls. Each checks auth.uid() or gym ownership.
GRANT EXECUTE ON FUNCTION public.get_class_booking_summary(text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.join_gym(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_user_role(uuid, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_gym_data() TO authenticated;

-- New functions should not reopen the same grants. Later migrations grant
-- EXECUTE only where a caller still needs it.
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM authenticated;
