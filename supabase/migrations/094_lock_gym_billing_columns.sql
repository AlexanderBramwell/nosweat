-- SEC-05: the gyms UPDATE policy lets the owner write every column.
-- An owner could set their own fee, Stripe account, subscription and domain
-- status. Those columns are written by the API with the service role.
--
-- A table-level INSERT or UPDATE grant covers every column. Revoke that,
-- then grant back only the columns an owner still edits (name, address,
-- trial, day-pass price, and so on).

DO $$
DECLARE
  locked text[] := ARRAY[
    'stripe_account_id',
    'stripe_account_status',
    'stripe_onboarding_complete',
    'platform_fee_percent',
    'stripe_subscription_id',
    'stripe_price_id',
    'subscription_status',
    'subscription_cancel_at_period_end',
    'subscription_current_period_end',
    'custom_domain',
    'custom_domain_status',
    'custom_domain_verified_at'
  ];
  writable text;
BEGIN
  REVOKE INSERT, UPDATE ON TABLE public.gyms FROM PUBLIC, anon, authenticated;

  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position)
  INTO writable
  FROM information_schema.columns
  WHERE table_schema = 'public'
    AND table_name = 'gyms'
    AND column_name <> ALL (locked);

  IF writable IS NULL THEN
    RAISE EXCEPTION 'gyms has no owner-writable columns';
  END IF;

  EXECUTE format('GRANT INSERT (%s) ON TABLE public.gyms TO authenticated', writable);
  EXECUTE format('GRANT UPDATE (%s) ON TABLE public.gyms TO authenticated', writable);
END $$;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.gyms TO service_role;
