-- DP.2: gym deletion removes member profiles, auth users and gym-assets files.
-- Payment rows stay for tax, with the person and Stripe customer ids stripped.
-- For a member's data the gym is the controller and NoSweat is the processor.

DO $$
DECLARE
  r record;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.payments'::regclass
      AND contype = 'f'
  LOOP
    EXECUTE format('ALTER TABLE public.payments DROP CONSTRAINT %I', r.conname);
  END LOOP;
END $$;

ALTER TABLE public.payments
  ALTER COLUMN user_id DROP NOT NULL,
  ALTER COLUMN gym_id DROP NOT NULL,
  ALTER COLUMN stripe_customer_id DROP NOT NULL;

ALTER TABLE public.payments
  ADD CONSTRAINT payments_user_id_fkey
    FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE OR REPLACE FUNCTION public.delete_gym_data()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id uuid;
  v_gym_id uuid;
  v_user_ids uuid[];
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  SELECT p.gym_id INTO v_gym_id
  FROM public.profiles p
  JOIN public.gyms g ON g.id = p.gym_id
  WHERE p.id = v_user_id
    AND g.owner_id = v_user_id;

  IF v_gym_id IS NULL THEN
    RAISE EXCEPTION 'No gym found or you are not the owner';
  END IF;

  SELECT COALESCE(array_agg(DISTINCT uid), ARRAY[]::uuid[])
  INTO v_user_ids
  FROM (
    SELECT id AS uid FROM public.profiles WHERE gym_id = v_gym_id
    UNION
    SELECT owner_id FROM public.gyms WHERE id = v_gym_id AND owner_id IS NOT NULL
  ) gym_people;

  UPDATE public.payments
  SET
    user_id = NULL,
    stripe_customer_id = NULL,
    payment_method_id = NULL,
    metadata = NULL,
    updated_at = NOW()
  WHERE gym_id = v_gym_id;

  DELETE FROM public.service_bookings WHERE gym_id = v_gym_id;
  DELETE FROM public.coach_services WHERE gym_id = v_gym_id;
  DELETE FROM public.workout_bookings WHERE gym_id = v_gym_id;
  DELETE FROM public.workouts WHERE gym_id = v_gym_id;
  DELETE FROM public.trial_memberships WHERE gym_id = v_gym_id;
  DELETE FROM public.bookings WHERE gym_id = v_gym_id;
  DELETE FROM public.stripe_customers WHERE gym_id = v_gym_id;
  DELETE FROM public.member_subscriptions WHERE gym_id = v_gym_id;
  DELETE FROM public.gym_promo_codes WHERE gym_id = v_gym_id;
  DELETE FROM public.gym_feature_billing WHERE gym_id = v_gym_id;
  DELETE FROM public.gym_features WHERE gym_id = v_gym_id;
  DELETE FROM public.gym_memberships WHERE gym_id = v_gym_id;
  DELETE FROM public.gym_stats WHERE gym_id = v_gym_id;
  DELETE FROM public.gym_schedule WHERE gym_id = v_gym_id;
  DELETE FROM public.gym_programs WHERE gym_id = v_gym_id;
  DELETE FROM public.gym_branding WHERE gym_id = v_gym_id;

  DELETE FROM storage.objects
  WHERE bucket_id = 'gym-assets'
    AND (name = v_gym_id::text OR name LIKE v_gym_id::text || '/%');

  DELETE FROM public.profiles WHERE gym_id = v_gym_id;

  DELETE FROM public.gyms WHERE id = v_gym_id;

  DELETE FROM auth.users WHERE id = ANY (v_user_ids);
END;
$$;

REVOKE ALL ON FUNCTION public.delete_gym_data() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_gym_data() TO authenticated;
