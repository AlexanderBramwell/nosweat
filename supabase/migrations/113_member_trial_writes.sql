-- A member could edit their own free trial, including its end date. Trials are
-- now written only by the server, when Stripe confirms the card.
DROP POLICY IF EXISTS "Users can update own trial" ON public.trial_memberships;

-- Before this, opening the card form was enough to start a trial. End any trial
-- that began that way and never had a card confirmed. The member can still start
-- a proper one. Trials set up without the card form are left alone.
UPDATE public.trial_memberships
SET status = 'cancelled', updated_at = now()
WHERE status = 'active'
  AND stripe_setup_intent_id IS NOT NULL
  AND stripe_payment_method_id IS NULL;
