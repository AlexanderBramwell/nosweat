-- Record how a service payment was split, and the transfer ids created
-- after a split charge. A replayed webhook uses these ids so it does not
-- pay the coach or the gym twice.

ALTER TABLE public.service_bookings
  ADD COLUMN IF NOT EXISTS payout_mode text NOT NULL DEFAULT 'gym'
    CHECK (payout_mode IN ('gym', 'coach', 'split')),
  ADD COLUMN IF NOT EXISTS coach_stripe_account_id text,
  ADD COLUMN IF NOT EXISTS gym_stripe_account_id text,
  ADD COLUMN IF NOT EXISTS coach_amount_pence integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS gym_amount_pence integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS coach_transfer_id text,
  ADD COLUMN IF NOT EXISTS gym_transfer_id text;
