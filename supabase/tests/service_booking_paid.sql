-- PAY-02: a member cannot set payment_status to paid. The service role can.

INSERT INTO auth.users (id, email) VALUES
  ('90000000-0000-0000-0000-0000000000a1', 'paid-member@example.com'),
  ('90000000-0000-0000-0000-0000000000c1', 'paid-coach@example.com');

INSERT INTO public.gyms (id, name, slug, status) VALUES
  ('a9000000-0000-0000-0000-00000000000a', 'Paid Gym', 'paid-gym', 'active');

UPDATE public.profiles
SET role = 'member', gym_id = 'a9000000-0000-0000-0000-00000000000a'
WHERE id = '90000000-0000-0000-0000-0000000000a1';

UPDATE public.profiles
SET role = 'coach', gym_id = 'a9000000-0000-0000-0000-00000000000a'
WHERE id = '90000000-0000-0000-0000-0000000000c1';

INSERT INTO public.gym_features (gym_id, feature_key, enabled)
VALUES ('a9000000-0000-0000-0000-00000000000a', 'service_booking', true);

INSERT INTO public.coach_services (id, coach_id, service_type, is_active, gym_id)
VALUES (
  'c9000000-0000-0000-0000-000000000001',
  '90000000-0000-0000-0000-0000000000c1',
  'pt',
  true,
  'a9000000-0000-0000-0000-00000000000a'
);

DO $$
DECLARE
  booking_id uuid := 'b9000000-0000-0000-0000-000000000001';
  paid text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-0000000000a1', true);
  SET ROLE authenticated;

  INSERT INTO public.service_bookings (
    id, service_id, member_id, coach_id, booking_date, start_time, end_time, gym_id, status
  ) VALUES (
    booking_id,
    'c9000000-0000-0000-0000-000000000001',
    '90000000-0000-0000-0000-0000000000a1',
    '90000000-0000-0000-0000-0000000000c1',
    '2026-12-21',
    '09:00',
    '10:00',
    'a9000000-0000-0000-0000-00000000000a',
    'pending'
  );

  BEGIN
    UPDATE public.service_bookings
    SET payment_status = 'paid'
    WHERE id = booking_id;
    RAISE EXCEPTION 'PAY-02: member marked their booking paid';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  BEGIN
    INSERT INTO public.service_bookings (
      service_id, member_id, coach_id, booking_date, start_time, end_time, gym_id, payment_status
    ) VALUES (
      'c9000000-0000-0000-0000-000000000001',
      '90000000-0000-0000-0000-0000000000a1',
      '90000000-0000-0000-0000-0000000000c1',
      '2026-12-22',
      '09:00',
      '10:00',
      'a9000000-0000-0000-0000-00000000000a',
      'paid'
    );
    RAISE EXCEPTION 'PAY-02: member inserted a paid booking';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;

  RESET ROLE;

  PERFORM set_config('request.jwt.claim.sub', '90000000-0000-0000-0000-0000000000c1', true);
  SET ROLE authenticated;
  BEGIN
    UPDATE public.service_bookings
    SET payment_status = 'paid'
    WHERE id = booking_id;
    RAISE EXCEPTION 'PAY-02: coach marked a booking paid';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  SET ROLE service_role;
  UPDATE public.service_bookings
  SET payment_status = 'paid', payment_intent_id = 'pi_test'
  WHERE id = booking_id;
  RESET ROLE;

  SELECT payment_status INTO paid
  FROM public.service_bookings
  WHERE id = booking_id;

  IF paid IS DISTINCT FROM 'paid' THEN
    RAISE EXCEPTION 'PAY-02: webhook role left payment_status %', paid;
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;
