-- PAY-03: remember each Stripe event so a replay does nothing twice.
-- The webhook uses the service role. Signed-in users cannot read or write
-- these rows.

CREATE TABLE public.stripe_webhook_events (
  event_id text PRIMARY KEY,
  event_type text NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.stripe_webhook_events FROM PUBLIC, anon, authenticated;
