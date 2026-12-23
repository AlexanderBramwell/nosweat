-- DP.4: a member can delete their own account. Payment rows stay for tax,
-- with the person and Stripe customer ids stripped. A gym owner who still
-- owns a gym must delete the gym from the Data tab instead.

CREATE OR REPLACE FUNCTION public.remove_person_data(target_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF target_user_id IS NULL THEN
    RAISE EXCEPTION 'A person is required';
  END IF;

  IF EXISTS (SELECT 1 FROM public.gyms WHERE owner_id = target_user_id) THEN
    RAISE EXCEPTION 'Delete the gym from the Data tab before deleting this account';
  END IF;

  UPDATE public.payments
  SET
    user_id = NULL,
    stripe_customer_id = NULL,
    payment_method_id = NULL,
    metadata = NULL,
    updated_at = NOW()
  WHERE user_id = target_user_id;

  DELETE FROM public.service_bookings
  WHERE member_id = target_user_id OR coach_id = target_user_id;
  DELETE FROM public.coach_services WHERE coach_id = target_user_id;
  DELETE FROM public.workout_bookings WHERE user_id = target_user_id;
  DELETE FROM public.trial_memberships WHERE user_id = target_user_id;
  DELETE FROM public.bookings WHERE user_id = target_user_id;
  DELETE FROM public.stripe_customers WHERE user_id = target_user_id;
  DELETE FROM public.member_subscriptions WHERE user_id = target_user_id;
  DELETE FROM public.feature_votes WHERE user_id = target_user_id;

  UPDATE public.workouts SET created_by = NULL WHERE created_by = target_user_id;
  UPDATE public.workouts SET updated_by = NULL WHERE updated_by = target_user_id;
  UPDATE public.gym_schedule SET coach_id = NULL WHERE coach_id = target_user_id;

  DELETE FROM public.profiles WHERE id = target_user_id;
  DELETE FROM auth.users WHERE id = target_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.remove_person_data(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.remove_person_data(uuid) TO service_role;

CREATE OR REPLACE FUNCTION public.delete_own_account()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  caller_id uuid;
BEGIN
  caller_id := auth.uid();
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  IF EXISTS (SELECT 1 FROM public.gyms WHERE owner_id = caller_id) THEN
    RAISE EXCEPTION 'Delete the gym from the Data tab before deleting this account';
  END IF;

  PERFORM public.remove_person_data(caller_id);
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_own_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;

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

  PERFORM public.remove_person_data(target_user_id);
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.delete_user(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.delete_user(uuid) TO authenticated;
