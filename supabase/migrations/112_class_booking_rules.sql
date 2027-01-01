-- The database checks every class booking a member makes. Before this, the
-- membership and free-place checks ran only in the member's browser, so two
-- members could take the last place, and the checks could be skipped.
--
-- Applies to signed-in people only. The service role (the Stripe webhook that
-- saves paid day passes) is not checked here.
CREATE OR REPLACE FUNCTION public.enforce_class_booking_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  parts text[];
  booked_date date;
  slot public.gym_schedule%ROWTYPE;
  gym_timezone text;
  taken integer;
BEGIN
  IF auth.uid() IS NULL
     OR NEW.user_id IS DISTINCT FROM auth.uid()
     OR NEW.gym_id IS DISTINCT FROM public.get_user_gym_id() THEN
    RAISE EXCEPTION 'You can only manage your own bookings at your gym' USING ERRCODE = '42501';
  END IF;

  -- Cancelling is the only change a member makes to a booking. Otherwise a
  -- cancelled booking could be switched back on after the class has filled.
  IF TG_OP = 'UPDATE' THEN
    IF NEW.status IS DISTINCT FROM 'cancelled'
       OR (to_jsonb(NEW) - 'status' - 'updated_at')
          IS DISTINCT FROM (to_jsonb(OLD) - 'status' - 'updated_at') THEN
      RAISE EXCEPTION 'A booking can only be cancelled' USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- Day passes are paid for, so only the webhook can save one.
  IF NEW.booking_type <> 'membership' OR NEW.status IS DISTINCT FROM 'confirmed' THEN
    RAISE EXCEPTION 'This kind of booking cannot be made directly' USING ERRCODE = '42501';
  END IF;

  -- Same rule as hasClassBookingAccess in src/services/classAccess.ts.
  IF NOT EXISTS (
    SELECT 1 FROM public.member_subscriptions
    WHERE user_id = NEW.user_id AND gym_id = NEW.gym_id
      AND status IN ('active', 'trialing')
  ) AND NOT EXISTS (
    SELECT 1 FROM public.trial_memberships
    WHERE user_id = NEW.user_id AND gym_id = NEW.gym_id
      AND status = 'active'
      AND (trial_end_date IS NULL OR trial_end_date > now())
  ) THEN
    RAISE EXCEPTION 'You need an active membership or trial before you can book a class.'
      USING ERRCODE = '42501';
  END IF;

  -- A class is `<slot id>__<year>-<month>-<day>`, built by classesOnDate in
  -- src/lib/classSchedule.ts.
  parts := regexp_match(NEW.class_id, '^([0-9a-f-]{36})__(\d{4})-(\d{1,2})-(\d{1,2})$');
  IF parts IS NULL THEN
    RAISE EXCEPTION 'That class is not on the timetable' USING ERRCODE = '22023';
  END IF;
  booked_date := make_date(parts[2]::integer, parts[3]::integer, parts[4]::integer);

  -- The lock makes bookings for one slot queue up, so the count below is
  -- always up to date and the last place can only go once.
  SELECT * INTO slot FROM public.gym_schedule
  WHERE id = parts[1]::uuid AND gym_id = NEW.gym_id AND is_active
  FOR NO KEY UPDATE;

  SELECT COALESCE(timezone, 'Europe/London') INTO gym_timezone
  FROM public.gyms WHERE id = NEW.gym_id;

  -- The id has to be written in exactly one way. "2027-01-04" and "2027-1-4"
  -- would otherwise count as two classes with separate places.
  IF slot.id IS NULL
     OR slot.day_of_week <> to_char(booked_date, 'FMday')
     OR NEW.class_id <> slot.id || '__' || to_char(booked_date, 'YYYY-FMMM-FMDD')
     OR booked_date < (now() AT TIME ZONE gym_timezone)::date THEN
    RAISE EXCEPTION 'That class is not on the timetable' USING ERRCODE = '22023';
  END IF;

  SELECT count(*) INTO taken FROM public.bookings
  WHERE class_id = NEW.class_id AND status IN ('pending', 'confirmed');

  IF taken >= COALESCE(slot.max_capacity, 16) THEN
    RAISE EXCEPTION 'A class you chose is now full, so nothing was booked.' USING ERRCODE = 'P0001';
  END IF;

  -- Save what the timetable says, not what the browser sent.
  NEW.class_day := to_char(booked_date, 'FMDay');
  NEW.class_time := to_char(slot.start_time, 'FMHH12:MI AM');
  NEW.class_name := slot.class_name;
  NEW.class_date := (booked_date + slot.start_time) AT TIME ZONE gym_timezone;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_class_booking_rules() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS enforce_class_booking_rules ON public.bookings;
CREATE TRIGGER enforce_class_booking_rules
  BEFORE INSERT OR UPDATE ON public.bookings
  FOR EACH ROW
  WHEN (current_user IN ('authenticated', 'anon'))
  EXECUTE FUNCTION public.enforce_class_booking_rules();
