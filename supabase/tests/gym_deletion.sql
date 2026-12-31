-- DP.2: delete a gym on a throwaway Postgres and check what remains.
-- Member profiles, auth users and gym-assets files must go.
-- Anonymised payment records stay for tax.

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('d1000000-0000-0000-0000-0000000000a1', 'delete-owner-a@example.com', '{"name":"Owner A"}'),
  ('d1000000-0000-0000-0000-0000000000a2', 'delete-member-a@example.com', '{"name":"Member A"}'),
  ('d1000000-0000-0000-0000-0000000000a3', 'delete-coach-a@example.com', '{"name":"Coach A"}'),
  ('d1000000-0000-0000-0000-0000000000b1', 'delete-owner-b@example.com', '{"name":"Owner B"}'),
  ('d1000000-0000-0000-0000-0000000000b2', 'delete-member-b@example.com', '{"name":"Member B"}');

INSERT INTO public.gyms (id, name, slug, owner_id, status, contact_email, contact_phone) VALUES
  ('d1a00000-0000-0000-0000-00000000000a', 'Delete Gym A', 'delete-gym-a', 'd1000000-0000-0000-0000-0000000000a1', 'active', 'owner-a@example.com', '07000000001'),
  ('d1b00000-0000-0000-0000-00000000000b', 'Delete Gym B', 'delete-gym-b', 'd1000000-0000-0000-0000-0000000000b1', 'active', 'owner-b@example.com', '07000000002');

UPDATE public.profiles
SET gym_id = 'd1a00000-0000-0000-0000-00000000000a',
    phone = '07111111111',
    full_name = 'Member A'
WHERE id = 'd1000000-0000-0000-0000-0000000000a2';

UPDATE public.profiles
SET role = 'coach',
    gym_id = 'd1a00000-0000-0000-0000-00000000000a',
    full_name = 'Coach A',
    bio = 'Coach bio'
WHERE id = 'd1000000-0000-0000-0000-0000000000a3';

UPDATE public.profiles
SET gym_id = 'd1b00000-0000-0000-0000-00000000000b',
    full_name = 'Member B'
WHERE id = 'd1000000-0000-0000-0000-0000000000b2';

INSERT INTO public.gym_features (gym_id, feature_key, enabled) VALUES
  ('d1a00000-0000-0000-0000-00000000000a', 'class_booking', true),
  ('d1a00000-0000-0000-0000-00000000000a', 'trial_memberships', true);

INSERT INTO public.bookings (user_id, class_id, class_day, class_time, class_name, booking_type, gym_id)
VALUES (
  'd1000000-0000-0000-0000-0000000000a2',
  'class-del',
  'monday',
  '06:00',
  'Morning',
  'membership',
  'd1a00000-0000-0000-0000-00000000000a'
);

INSERT INTO public.payments (
  user_id, stripe_payment_intent_id, stripe_customer_id, amount, status, payment_type, gym_id, payment_method_id, metadata
) VALUES (
  'd1000000-0000-0000-0000-0000000000a2',
  'pi_delete_a',
  'cus_delete_a',
  1000,
  'succeeded',
  'day-pass',
  'd1a00000-0000-0000-0000-00000000000a',
  'pm_delete_a',
  '{"email":"delete-member-a@example.com"}'
);

INSERT INTO public.stripe_customers (user_id, stripe_customer_id, gym_id)
VALUES (
  'd1000000-0000-0000-0000-0000000000a2',
  'cus_delete_a',
  'd1a00000-0000-0000-0000-00000000000a'
);

INSERT INTO public.trial_memberships (user_id, gym_id, status)
VALUES (
  'd1000000-0000-0000-0000-0000000000a2',
  'd1a00000-0000-0000-0000-00000000000a',
  'active'
);

INSERT INTO public.member_subscriptions (gym_id, user_id, stripe_subscription_id, stripe_customer_id, status)
VALUES (
  'd1a00000-0000-0000-0000-00000000000a',
  'd1000000-0000-0000-0000-0000000000a2',
  'sub_delete_a',
  'cus_delete_a',
  'active'
);

INSERT INTO public.gym_promo_codes (gym_id, code, percent_off)
VALUES ('d1a00000-0000-0000-0000-00000000000a', 'DELETEA', 10);

INSERT INTO public.coach_services (coach_id, service_type, is_active, gym_id)
VALUES (
  'd1000000-0000-0000-0000-0000000000a3',
  'pt',
  true,
  'd1a00000-0000-0000-0000-00000000000a'
);

INSERT INTO storage.objects (bucket_id, name) VALUES
  ('gym-assets', 'd1a00000-0000-0000-0000-00000000000a/logo.png'),
  ('gym-assets', 'd1b00000-0000-0000-0000-00000000000b/logo.png');

-- delete_user still removes the profile and the auth user when the owner
-- calls it. Authenticated clients cannot execute it; the API uses the
-- service role. The jwt claim is what the function checks.
DO $$
DECLARE
  profile_left integer;
  auth_left integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'd1000000-0000-0000-0000-0000000000b1', true);
  PERFORM public.delete_user('d1000000-0000-0000-0000-0000000000b2');

  SELECT count(*) INTO profile_left
  FROM public.profiles
  WHERE id = 'd1000000-0000-0000-0000-0000000000b2';

  SELECT count(*) INTO auth_left
  FROM auth.users
  WHERE id = 'd1000000-0000-0000-0000-0000000000b2';

  IF profile_left <> 0 THEN
    RAISE EXCEPTION 'DP.2: delete_user left the profile row';
  END IF;
  IF auth_left <> 0 THEN
    RAISE EXCEPTION 'DP.4: delete_user left the auth user';
  END IF;
END $$;

DO $$
DECLARE
  gym_left integer;
  other_gym integer;
  booking_left integer;
  payment_left integer;
  payment_user uuid;
  payment_customer text;
  payment_method text;
  payment_metadata jsonb;
  payment_amount integer;
  profile_left integer;
  owner_profile_left integer;
  coach_profile_left integer;
  auth_left integer;
  other_auth integer;
  storage_left integer;
  other_storage integer;
  subscription_left integer;
  promo_left integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'd1000000-0000-0000-0000-0000000000a1', true);
  SET ROLE authenticated;
  PERFORM public.delete_gym_data();
  RESET ROLE;

  SELECT count(*) INTO gym_left FROM public.gyms WHERE id = 'd1a00000-0000-0000-0000-00000000000a';
  SELECT count(*) INTO other_gym FROM public.gyms WHERE id = 'd1b00000-0000-0000-0000-00000000000b';
  SELECT count(*) INTO booking_left FROM public.bookings WHERE class_id = 'class-del';
  SELECT count(*), min(user_id::text)::uuid, min(stripe_customer_id), min(payment_method_id), min(metadata::text)::jsonb, min(amount)
  INTO payment_left, payment_user, payment_customer, payment_method, payment_metadata, payment_amount
  FROM public.payments
  WHERE stripe_payment_intent_id = 'pi_delete_a';
  SELECT count(*) INTO profile_left FROM public.profiles WHERE id = 'd1000000-0000-0000-0000-0000000000a2';
  SELECT count(*) INTO owner_profile_left FROM public.profiles WHERE id = 'd1000000-0000-0000-0000-0000000000a1';
  SELECT count(*) INTO coach_profile_left FROM public.profiles WHERE id = 'd1000000-0000-0000-0000-0000000000a3';
  SELECT count(*) INTO auth_left FROM auth.users WHERE id IN (
    'd1000000-0000-0000-0000-0000000000a1',
    'd1000000-0000-0000-0000-0000000000a2',
    'd1000000-0000-0000-0000-0000000000a3'
  );
  SELECT count(*) INTO other_auth FROM auth.users WHERE id = 'd1000000-0000-0000-0000-0000000000b1';
  SELECT count(*) INTO storage_left
  FROM storage.objects
  WHERE bucket_id = 'gym-assets'
    AND name = 'd1a00000-0000-0000-0000-00000000000a/logo.png';
  SELECT count(*) INTO other_storage
  FROM storage.objects
  WHERE bucket_id = 'gym-assets'
    AND name = 'd1b00000-0000-0000-0000-00000000000b/logo.png';
  SELECT count(*) INTO subscription_left
  FROM public.member_subscriptions
  WHERE stripe_subscription_id = 'sub_delete_a';
  SELECT count(*) INTO promo_left
  FROM public.gym_promo_codes
  WHERE code = 'DELETEA';

  RAISE NOTICE 'DP.2 leftover after delete_gym_data: gym %, bookings %, payments %, profiles %, auth users %, gym-assets files %',
    gym_left, booking_left, payment_left, profile_left, auth_left, storage_left;

  IF gym_left <> 0 THEN
    RAISE EXCEPTION 'DP.2: gym A was not deleted';
  END IF;
  IF other_gym <> 1 THEN
    RAISE EXCEPTION 'DP.2: gym B was deleted';
  END IF;
  IF booking_left <> 0 THEN
    RAISE EXCEPTION 'DP.2: gym A bookings were left';
  END IF;
  IF payment_left <> 1 OR payment_amount <> 1000 THEN
    RAISE EXCEPTION 'DP.2: expected the tax payment row to remain, got count % amount %', payment_left, payment_amount;
  END IF;
  IF payment_user IS NOT NULL OR payment_customer IS NOT NULL OR payment_method IS NOT NULL OR payment_metadata IS NOT NULL THEN
    RAISE EXCEPTION 'DP.2: payment row was not anonymised';
  END IF;
  IF profile_left <> 0 OR owner_profile_left <> 0 OR coach_profile_left <> 0 THEN
    RAISE EXCEPTION 'DP.2: gym A profiles were left';
  END IF;
  IF auth_left <> 0 THEN
    RAISE EXCEPTION 'DP.2: gym A auth users were left, got %', auth_left;
  END IF;
  IF other_auth <> 1 THEN
    RAISE EXCEPTION 'DP.2: gym B owner auth user was deleted';
  END IF;
  IF storage_left <> 0 THEN
    RAISE EXCEPTION 'DP.2: gym A gym-assets file was left';
  END IF;
  IF other_storage <> 1 THEN
    RAISE EXCEPTION 'DP.2: gym B gym-assets file was deleted';
  END IF;
  IF subscription_left <> 0 OR promo_left <> 0 THEN
    RAISE EXCEPTION 'DP.2: gym A subscriptions or promo codes were left';
  END IF;
END $$;
