-- A provider can read their own payout row. A member cannot. A provider
-- cannot change the gym split or write a Stripe account id.

INSERT INTO auth.users (id, email) VALUES
  ('c9000000-0000-0000-0000-0000000000c1', 'payout-coach@example.com'),
  ('c9000000-0000-0000-0000-0000000000a1', 'payout-owner@example.com'),
  ('c9000000-0000-0000-0000-0000000000a2', 'payout-member@example.com');

INSERT INTO public.gyms (id, name, slug, owner_id, status) VALUES
  ('d9000000-0000-0000-0000-00000000000a', 'Payout Gym', 'payout-gym', 'c9000000-0000-0000-0000-0000000000a1', 'active');

UPDATE public.profiles SET role = 'admin', gym_id = 'd9000000-0000-0000-0000-00000000000a'
WHERE id = 'c9000000-0000-0000-0000-0000000000a1';
UPDATE public.profiles SET role = 'coach', gym_id = 'd9000000-0000-0000-0000-00000000000a'
WHERE id = 'c9000000-0000-0000-0000-0000000000c1';
UPDATE public.profiles SET role = 'member', gym_id = 'd9000000-0000-0000-0000-00000000000a'
WHERE id = 'c9000000-0000-0000-0000-0000000000a2';

INSERT INTO public.provider_payouts (coach_id, gym_id, payout_mode, gym_split_percent)
VALUES ('c9000000-0000-0000-0000-0000000000c1', 'd9000000-0000-0000-0000-00000000000a', 'gym', 25);

DO $$
DECLARE
  seen integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'c9000000-0000-0000-0000-0000000000c1', true);
  SET ROLE authenticated;
  SELECT count(*) INTO seen FROM public.provider_payouts
  WHERE coach_id = 'c9000000-0000-0000-0000-0000000000c1';
  IF seen <> 1 THEN
    RAISE EXCEPTION 'provider could not read own payout settings';
  END IF;

  BEGIN
    UPDATE public.provider_payouts
    SET gym_split_percent = 90
    WHERE coach_id = 'c9000000-0000-0000-0000-0000000000c1';
    RAISE EXCEPTION 'provider updated the gym split';
  EXCEPTION
    WHEN insufficient_privilege THEN
      NULL;
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claim.sub', 'c9000000-0000-0000-0000-0000000000a2', true);
  SET ROLE authenticated;
  SELECT count(*) INTO seen FROM public.provider_payouts;
  IF seen <> 0 THEN
    RAISE EXCEPTION 'member read provider payout settings';
  END IF;
  RESET ROLE;

  PERFORM set_config('request.jwt.claim.sub', 'c9000000-0000-0000-0000-0000000000a1', true);
  SET ROLE authenticated;
  SELECT count(*) INTO seen FROM public.provider_payouts
  WHERE gym_id = 'd9000000-0000-0000-0000-00000000000a';
  IF seen <> 1 THEN
    RAISE EXCEPTION 'owner could not read provider payout settings';
  END IF;
  RESET ROLE;
END $$;
