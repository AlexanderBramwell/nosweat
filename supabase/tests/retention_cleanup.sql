-- DP.6: the retention job deletes expired rate_limits, webhook events and
-- anonymised payments. Recent rows, and payments that still have a user_id,
-- stay. Inactive member personal data is not deleted.

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('e6000000-0000-0000-0000-0000000000a1', 'retention-member@example.com', '{"name":"Member"}');

INSERT INTO public.rate_limits (key, count, window_start) VALUES
  ('old-limit', 3, now() - interval '25 hours'),
  ('fresh-limit', 1, now() - interval '2 hours');

INSERT INTO public.stripe_webhook_events (event_id, event_type, processed_at) VALUES
  ('evt_old', 'payment_intent.succeeded', now() - interval '91 days'),
  ('evt_fresh', 'payment_intent.succeeded', now() - interval '10 days');

INSERT INTO public.payments (
  user_id, stripe_payment_intent_id, stripe_customer_id, amount, status, payment_type, created_at
) VALUES
  (NULL, 'pi_anon_old', NULL, 1500, 'succeeded', 'day-pass', now() - interval '7 years'),
  (NULL, 'pi_anon_recent', NULL, 1500, 'succeeded', 'day-pass', now() - interval '2 years'),
  ('e6000000-0000-0000-0000-0000000000a1', 'pi_member_old', 'cus_member', 1800, 'succeeded', 'day-pass', now() - interval '7 years');

DO $$
DECLARE
  result jsonb;
BEGIN
  result := public.purge_expired_retention_data();

  IF (result->>'rate_limits')::integer <> 1 THEN
    RAISE EXCEPTION 'DP.6 expected one expired rate_limits row to be deleted, got %', result;
  END IF;
  IF (result->>'stripe_webhook_events')::integer <> 1 THEN
    RAISE EXCEPTION 'DP.6 expected one expired webhook event to be deleted, got %', result;
  END IF;
  IF (result->>'payments')::integer <> 1 THEN
    RAISE EXCEPTION 'DP.6 expected one anonymised payment older than 6 years to be deleted, got %', result;
  END IF;

  IF EXISTS (SELECT 1 FROM public.rate_limits WHERE key = 'old-limit') THEN
    RAISE EXCEPTION 'DP.6 leftover expired rate_limits row';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.rate_limits WHERE key = 'fresh-limit') THEN
    RAISE EXCEPTION 'DP.6 deleted a rate_limits row that was still inside 24 hours';
  END IF;

  IF EXISTS (SELECT 1 FROM public.stripe_webhook_events WHERE event_id = 'evt_old') THEN
    RAISE EXCEPTION 'DP.6 leftover expired stripe_webhook_events row';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.stripe_webhook_events WHERE event_id = 'evt_fresh') THEN
    RAISE EXCEPTION 'DP.6 deleted a webhook event that was still inside 90 days';
  END IF;

  IF EXISTS (SELECT 1 FROM public.payments WHERE stripe_payment_intent_id = 'pi_anon_old') THEN
    RAISE EXCEPTION 'DP.6 leftover anonymised payment older than 6 years';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.payments WHERE stripe_payment_intent_id = 'pi_anon_recent') THEN
    RAISE EXCEPTION 'DP.6 deleted an anonymised payment that was still inside 6 years';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.payments WHERE stripe_payment_intent_id = 'pi_member_old') THEN
    RAISE EXCEPTION 'DP.6 deleted a payment that still has a user_id';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = 'e6000000-0000-0000-0000-0000000000a1') THEN
    RAISE EXCEPTION 'DP.6 deleted a member auth user';
  END IF;
END $$;
