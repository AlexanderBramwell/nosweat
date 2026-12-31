-- DP.4: a member deletes their own account. Personal rows go. Payment rows
-- stay, anonymised. A gym owner is refused. Another member is left alone.

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('e4000000-0000-0000-0000-0000000000a1', 'self-owner@example.com', '{"name":"Owner"}'),
  ('e4000000-0000-0000-0000-0000000000a2', 'self-member@example.com', '{"name":"Member"}'),
  ('e4000000-0000-0000-0000-0000000000a3', 'self-other@example.com', '{"name":"Other"}');

INSERT INTO public.gyms (id, name, slug, owner_id, status)
VALUES ('e4a00000-0000-0000-0000-00000000000a', 'Self Delete Gym', 'self-delete-gym', 'e4000000-0000-0000-0000-0000000000a1', 'active');

UPDATE public.profiles
SET gym_id = 'e4a00000-0000-0000-0000-00000000000a', full_name = 'Member'
WHERE id = 'e4000000-0000-0000-0000-0000000000a2';

UPDATE public.profiles
SET gym_id = 'e4a00000-0000-0000-0000-00000000000a', full_name = 'Other'
WHERE id = 'e4000000-0000-0000-0000-0000000000a3';

INSERT INTO public.gym_features (gym_id, feature_key, enabled)
VALUES ('e4a00000-0000-0000-0000-00000000000a', 'class_booking', true);

INSERT INTO public.bookings (user_id, class_id, class_day, class_time, class_name, booking_type, gym_id) VALUES
  ('e4000000-0000-0000-0000-0000000000a2', 'self-class', 'monday', '06:00', 'Morning', 'membership', 'e4a00000-0000-0000-0000-00000000000a'),
  ('e4000000-0000-0000-0000-0000000000a3', 'other-class', 'monday', '07:00', 'Later', 'membership', 'e4a00000-0000-0000-0000-00000000000a');

INSERT INTO public.payments (
  user_id, stripe_payment_intent_id, stripe_customer_id, amount, status, payment_type, gym_id, payment_method_id, metadata
) VALUES
  ('e4000000-0000-0000-0000-0000000000a2', 'pi_self_member', 'cus_self_member', 1500, 'succeeded', 'day-pass', 'e4a00000-0000-0000-0000-00000000000a', 'pm_self', '{"email":"self-member@example.com"}'),
  ('e4000000-0000-0000-0000-0000000000a3', 'pi_self_other', 'cus_self_other', 1800, 'succeeded', 'day-pass', 'e4a00000-0000-0000-0000-00000000000a', 'pm_other', '{"email":"self-other@example.com"}');

INSERT INTO public.member_subscriptions (gym_id, user_id, stripe_subscription_id, status)
VALUES ('e4a00000-0000-0000-0000-00000000000a', 'e4000000-0000-0000-0000-0000000000a2', 'sub_self_member', 'active');

DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);
  BEGIN
    PERFORM public.delete_own_account();
    RAISE EXCEPTION 'DP.4: logged-out caller deleted an account';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%Not authenticated%' THEN
        RAISE;
      END IF;
  END;
END $$;

DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'e4000000-0000-0000-0000-0000000000a1', true);
  BEGIN
    PERFORM public.delete_own_account();
    RAISE EXCEPTION 'DP.4: gym owner deleted their account while the gym still exists';
  EXCEPTION
    WHEN OTHERS THEN
      IF SQLERRM NOT LIKE '%Data tab%' THEN
        RAISE;
      END IF;
  END;
END $$;

DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'e4000000-0000-0000-0000-0000000000a2', true);
  SET ROLE authenticated;
  BEGIN
    PERFORM public.delete_own_account();
    RAISE EXCEPTION 'DP.4: authenticated called delete_own_account';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;
  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;

DO $$
DECLARE
  profile_left integer;
  auth_left integer;
  booking_left integer;
  other_booking integer;
  payment_left integer;
  payment_user uuid;
  payment_customer text;
  payment_method text;
  payment_metadata jsonb;
  other_payment_user uuid;
  subscription_left integer;
  owner_auth integer;
BEGIN
  -- The app deletes the signed-in member through the API, which calls
  -- remove_person_data as the service role.
  SET ROLE service_role;
  PERFORM public.remove_person_data('e4000000-0000-0000-0000-0000000000a2');
  RESET ROLE;

  SELECT count(*) INTO profile_left FROM public.profiles WHERE id = 'e4000000-0000-0000-0000-0000000000a2';
  SELECT count(*) INTO auth_left FROM auth.users WHERE id = 'e4000000-0000-0000-0000-0000000000a2';
  SELECT count(*) INTO booking_left FROM public.bookings WHERE class_id = 'self-class';
  SELECT count(*) INTO other_booking FROM public.bookings WHERE class_id = 'other-class';
  SELECT count(*), min(user_id::text)::uuid, min(stripe_customer_id), min(payment_method_id), min(metadata::text)::jsonb
  INTO payment_left, payment_user, payment_customer, payment_method, payment_metadata
  FROM public.payments
  WHERE stripe_payment_intent_id = 'pi_self_member';
  SELECT user_id INTO other_payment_user FROM public.payments WHERE stripe_payment_intent_id = 'pi_self_other';
  SELECT count(*) INTO subscription_left FROM public.member_subscriptions WHERE stripe_subscription_id = 'sub_self_member';
  SELECT count(*) INTO owner_auth FROM auth.users WHERE id = 'e4000000-0000-0000-0000-0000000000a1';

  IF profile_left <> 0 OR auth_left <> 0 THEN
    RAISE EXCEPTION 'DP.4: member profile or auth user was left';
  END IF;
  IF booking_left <> 0 THEN
    RAISE EXCEPTION 'DP.4: member booking was left';
  END IF;
  IF other_booking <> 1 THEN
    RAISE EXCEPTION 'DP.4: another member''s booking was deleted';
  END IF;
  IF payment_left <> 1 THEN
    RAISE EXCEPTION 'DP.4: tax payment row was not kept';
  END IF;
  IF payment_user IS NOT NULL OR payment_customer IS NOT NULL OR payment_method IS NOT NULL OR payment_metadata IS NOT NULL THEN
    RAISE EXCEPTION 'DP.4: payment row was not anonymised';
  END IF;
  IF other_payment_user IS DISTINCT FROM 'e4000000-0000-0000-0000-0000000000a3' THEN
    RAISE EXCEPTION 'DP.4: another member''s payment was changed';
  END IF;
  IF subscription_left <> 0 THEN
    RAISE EXCEPTION 'DP.4: member subscription was left';
  END IF;
  IF owner_auth <> 1 THEN
    RAISE EXCEPTION 'DP.4: gym owner auth user was deleted';
  END IF;
END $$;
