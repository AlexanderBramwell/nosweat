-- DP.6: daily clean-up of data past its retention period.
-- rate_limits older than 24 hours, stripe_webhook_events older than 90 days,
-- and anonymised payment rows older than 6 years. Inactive member personal
-- data is not purged here.

CREATE OR REPLACE FUNCTION public.purge_expired_retention_data()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_rate_limits integer;
  v_webhook_events integer;
  v_payments integer;
BEGIN
  DELETE FROM public.rate_limits
  WHERE window_start < now() - interval '24 hours';
  GET DIAGNOSTICS v_rate_limits = ROW_COUNT;

  DELETE FROM public.stripe_webhook_events
  WHERE processed_at < now() - interval '90 days';
  GET DIAGNOSTICS v_webhook_events = ROW_COUNT;

  DELETE FROM public.payments
  WHERE user_id IS NULL
    AND created_at < now() - interval '6 years';
  GET DIAGNOSTICS v_payments = ROW_COUNT;

  RETURN jsonb_build_object(
    'rate_limits', v_rate_limits,
    'stripe_webhook_events', v_webhook_events,
    'payments', v_payments
  );
END;
$$;

REVOKE ALL ON FUNCTION public.purge_expired_retention_data() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_expired_retention_data() TO service_role;
