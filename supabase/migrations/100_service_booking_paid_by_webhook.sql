-- PAY-02: a member, coach or owner cannot mark a service booking paid.
-- The Stripe webhook uses the service role, which bypasses these checks.
-- The helper reads the existing status without re-entering the policy.

CREATE OR REPLACE FUNCTION public.service_booking_payment_status(booking_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT sb.payment_status
  FROM public.service_bookings AS sb
  WHERE sb.id = booking_id
    AND (
      sb.member_id = auth.uid()
      OR sb.coach_id = auth.uid()
      OR (
        public.user_role() = 'admin'
        AND sb.gym_id IS NOT DISTINCT FROM public.get_user_gym_id()
      )
    );
$$;

REVOKE ALL ON FUNCTION public.service_booking_payment_status(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.service_booking_payment_status(uuid) TO authenticated;

CREATE POLICY "Clients cannot mark a service booking paid"
  ON public.service_bookings
  AS RESTRICTIVE
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (
    payment_status IS DISTINCT FROM 'paid'
    OR payment_status IS NOT DISTINCT FROM public.service_booking_payment_status(id)
  );
