-- DP.1: delete a gym on a throwaway Postgres and record what is left.
-- This records today's behaviour. It does not change delete_gym_data.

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
  user_id, stripe_payment_intent_id, stripe_customer_id, amount, status, payment_type, gym_id
) VALUES (
  'd1000000-0000-0000-0000-0000000000a2',
  'pi_delete_a',
  'cus_delete_a',
  1000,
  'succeeded',
  'day-pass',
  'd1a00000-0000-0000-0000-00000000000a'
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

INSERT INTO storage.objects (bucket_id, name)
VALUES ('gym-assets', 'd1a00000-0000-0000-0000-00000000000a/logo.png');

-- delete_user removes the profile row only. Run this on gym B so gym A's
-- deletion check still has its member profile.
DO $$
DECLARE
  profile_left integer;
  auth_left integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'd1000000-0000-0000-0000-0000000000b1', true);
  SET ROLE authenticated;
  PERFORM public.delete_user('d1000000-0000-0000-0000-0000000000b2');
  RESET ROLE;

  SELECT count(*) INTO profile_left
  FROM public.profiles
  WHERE id = 'd1000000-0000-0000-0000-0000000000b2';

  SELECT count(*) INTO auth_left
  FROM auth.users
  WHERE id = 'd1000000-0000-0000-0000-0000000000b2';

  IF profile_left <> 0 THEN
    RAISE EXCEPTION 'DP.1: delete_user left the profile row';
  END IF;
  IF auth_left <> 1 THEN
    RAISE EXCEPTION 'DP.1: delete_user removed the auth user; expected the auth user to remain';
  END IF;

  RAISE NOTICE 'DP.1 leftover after delete_user: profile %, auth user %', profile_left, auth_left;
END $$;

DO $$
DECLARE
  gym_left integer;
  other_gym integer;
  booking_left integer;
  payment_left integer;
  profile_left integer;
  profile_gym uuid;
  profile_email text;
  auth_left integer;
  storage_left integer;
  subscription_left integer;
  promo_left integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'd1000000-0000-0000-0000-0000000000a1', true);
  SET ROLE authenticated;
  PERFORM public.delete_gym_data();
  RESET ROLE;

  SELECT count(*) INTO gym_left FROM public.gyms WHERE id = 'd1a00000-0000-0000-0000-00000000000a';
  SELECT count(*) INTO other_gym FROM public.gyms WHERE id = 'd1b00000-0000-0000-0000-00000000000b';
  SELECT count(*) INTO booking_left FROM public.bookings WHERE gym_id = 'd1a00000-0000-0000-0000-00000000000a';
  SELECT count(*) INTO payment_left FROM public.payments WHERE stripe_payment_intent_id = 'pi_delete_a';
  SELECT count(*) INTO profile_left FROM public.profiles WHERE id = 'd1000000-0000-0000-0000-0000000000a2';
  SELECT gym_id, email INTO profile_gym, profile_email
  FROM public.profiles
  WHERE id = 'd1000000-0000-0000-0000-0000000000a2';
  SELECT count(*) INTO auth_left FROM auth.users WHERE id IN (
    'd1000000-0000-0000-0000-0000000000a1',
    'd1000000-0000-0000-0000-0000000000a2',
    'd1000000-0000-0000-0000-0000000000a3'
  );
  SELECT count(*) INTO storage_left
  FROM storage.objects
  WHERE bucket_id = 'gym-assets'
    AND name = 'd1a00000-0000-0000-0000-00000000000a/logo.png';
  SELECT count(*) INTO subscription_left
  FROM public.member_subscriptions
  WHERE stripe_subscription_id = 'sub_delete_a';
  SELECT count(*) INTO promo_left
  FROM public.gym_promo_codes
  WHERE code = 'DELETEA';

  RAISE NOTICE 'DP.1 leftover after delete_gym_data: gym %, bookings %, payments %, profiles %, profile gym %, auth users %, gym-assets files %, subscriptions %, promo codes %',
    gym_left, booking_left, payment_left, profile_left, profile_gym, auth_left, storage_left, subscription_left, promo_left;

  IF gym_left <> 0 THEN
    RAISE EXCEPTION 'DP.1: gym A was not deleted';
  END IF;
  IF other_gym <> 1 THEN
    RAISE EXCEPTION 'DP.1: gym B was deleted';
  END IF;
  IF booking_left <> 0 OR payment_left <> 0 THEN
    RAISE EXCEPTION 'DP.1: gym A bookings or payments were left';
  END IF;
  IF profile_left <> 1 OR profile_gym IS NOT NULL OR profile_email IS DISTINCT FROM 'delete-member-a@example.com' THEN
    RAISE EXCEPTION 'DP.1: expected member profile kept with gym_id NULL, got count % gym % email %',
      profile_left, profile_gym, profile_email;
  END IF;
  IF auth_left <> 3 THEN
    RAISE EXCEPTION 'DP.1: expected auth users kept, got %', auth_left;
  END IF;
  IF storage_left <> 1 THEN
    RAISE EXCEPTION 'DP.1: expected gym-assets file kept, got %', storage_left;
  END IF;
END $$;
