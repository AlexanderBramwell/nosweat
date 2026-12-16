-- JRN-01 and SEC-11: if a member's own rows already name one gym, give
-- them that gym. Then drop the policy fallback that treated a blank
-- gym_id as belonging to every gym. A member with no evidence of a gym
-- stays unset.

CREATE OR REPLACE FUNCTION public.backfill_known_member_gyms()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  updated_count integer;
BEGIN
  WITH refs AS (
    SELECT user_id, gym_id FROM public.bookings
      WHERE user_id IS NOT NULL AND gym_id IS NOT NULL
    UNION
    SELECT user_id, gym_id FROM public.payments
      WHERE user_id IS NOT NULL AND gym_id IS NOT NULL
    UNION
    SELECT user_id, gym_id FROM public.trial_memberships
      WHERE user_id IS NOT NULL AND gym_id IS NOT NULL
    UNION
    SELECT user_id, gym_id FROM public.workout_bookings
      WHERE user_id IS NOT NULL AND gym_id IS NOT NULL
    UNION
    SELECT member_id, gym_id FROM public.service_bookings
      WHERE member_id IS NOT NULL AND gym_id IS NOT NULL
    UNION
    SELECT coach_id, gym_id FROM public.coach_services
      WHERE coach_id IS NOT NULL AND gym_id IS NOT NULL
  ),
  known AS (
    SELECT user_id, (array_agg(DISTINCT gym_id))[1] AS gym_id
    FROM refs
    GROUP BY user_id
    HAVING count(DISTINCT gym_id) = 1
  )
  UPDATE public.profiles AS p
  SET gym_id = known.gym_id,
      updated_at = now()
  FROM known
  WHERE p.id = known.user_id
    AND p.gym_id IS NULL
    AND p.role = 'member';

  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$$;

REVOKE ALL ON FUNCTION public.backfill_known_member_gyms() FROM PUBLIC, anon, authenticated;

SELECT public.backfill_known_member_gyms();

-- Rewrite every public policy that still says "or gym_id is null".
DO $$
DECLARE
  rec record;
  using_expr text;
  check_expr text;
  role_list text;
  command_name text;
BEGIN
  CREATE TEMP TABLE policies_to_fix ON COMMIT DROP AS
  SELECT pol.polname,
         n.nspname,
         c.relname,
         pol.polcmd,
         pol.polpermissive,
         pol.polroles,
         pg_get_expr(pol.polqual, pol.polrelid) AS using_expr,
         pg_get_expr(pol.polwithcheck, pol.polrelid) AS check_expr
  FROM pg_policy pol
  JOIN pg_class c ON c.oid = pol.polrelid
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND (
      COALESCE(pg_get_expr(pol.polqual, pol.polrelid), '') ~* 'gym_id IS NULL'
      OR COALESCE(pg_get_expr(pol.polwithcheck, pol.polrelid), '') ~* 'gym_id IS NULL'
    );

  FOR rec IN SELECT * FROM policies_to_fix LOOP
    using_expr := regexp_replace(COALESCE(rec.using_expr, ''), '\s+[Oo][Rr]\s+\(?gym_id IS NULL\)?', '', 'g');
    check_expr := regexp_replace(COALESCE(rec.check_expr, ''), '\s+[Oo][Rr]\s+\(?gym_id IS NULL\)?', '', 'g');

    IF using_expr ~* 'gym_id IS NULL' OR check_expr ~* 'gym_id IS NULL' THEN
      RAISE EXCEPTION 'Could not remove the null-gym fallback from policy %', rec.polname;
    END IF;

    SELECT string_agg(quote_ident(r.rolname), ', ')
    INTO role_list
    FROM pg_roles r
    WHERE r.oid = ANY(rec.polroles)
      AND r.oid <> 0;

    command_name := CASE rec.polcmd
      WHEN 'r' THEN 'SELECT'
      WHEN 'a' THEN 'INSERT'
      WHEN 'w' THEN 'UPDATE'
      WHEN 'd' THEN 'DELETE'
      WHEN '*' THEN 'ALL'
    END;

    EXECUTE format('DROP POLICY %I ON %I.%I', rec.polname, rec.nspname, rec.relname);
    EXECUTE format(
      'CREATE POLICY %I ON %I.%I AS %s FOR %s%s%s%s',
      rec.polname,
      rec.nspname,
      rec.relname,
      CASE WHEN rec.polpermissive THEN 'PERMISSIVE' ELSE 'RESTRICTIVE' END,
      command_name,
      CASE WHEN role_list IS NULL THEN '' ELSE ' TO ' || role_list END,
      CASE WHEN using_expr = '' THEN '' ELSE ' USING (' || using_expr || ')' END,
      CASE WHEN check_expr = '' THEN '' ELSE ' WITH CHECK (' || check_expr || ')' END
    );
  END LOOP;
END $$;
