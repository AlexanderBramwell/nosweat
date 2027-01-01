-- Each coach, and the owner when they provide a service, can choose where
-- service money goes. Until they connect their own Stripe account, the
-- payment still goes to the gym, and members can still book.
--
-- payout_mode:
--   gym   - the gym Connect account, which is the default
--   coach - Straight to me
--   split - Split with the gym
-- gym_split_percent is the gym's share of the amount left after the
-- platform fee. Only the gym owner sets it. The provider can read it.

CREATE TABLE public.provider_payouts (
  coach_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  payout_mode text NOT NULL DEFAULT 'gym'
    CHECK (payout_mode IN ('gym', 'coach', 'split')),
  gym_split_percent numeric NOT NULL DEFAULT 0
    CHECK (gym_split_percent >= 0 AND gym_split_percent <= 100),
  stripe_account_id text UNIQUE,
  stripe_account_status text NOT NULL DEFAULT 'not_started'
    CHECK (stripe_account_status IN ('not_started', 'onboarding', 'active', 'restricted', 'disabled')),
  stripe_onboarding_complete boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_provider_payouts_gym ON public.provider_payouts(gym_id);
CREATE INDEX idx_provider_payouts_stripe ON public.provider_payouts(stripe_account_id);

ALTER TABLE public.provider_payouts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Providers can read own payout settings"
  ON public.provider_payouts FOR SELECT
  USING (auth.uid() = coach_id AND gym_id = public.get_user_gym_id());

CREATE POLICY "Gym admins can read provider payout settings"
  ON public.provider_payouts FOR SELECT
  USING (
    public.user_role() = 'admin'
    AND gym_id = public.get_user_gym_id()
  );

-- Writes go through the API with the service role. A provider must not
-- change the gym split, and nobody in the browser may write a Stripe account id.
REVOKE ALL ON public.provider_payouts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.provider_payouts TO authenticated;
