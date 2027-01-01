-- Day passes are for one class on one date, and count towards its places.
-- Before this, a day pass was saved against the weekly slot with no date, so a
-- coach could not see it on the class list and it never used up a place.

CREATE TYPE public.dated_class AS (
  class_day text,
  class_time text,
  class_name text,
  class_date timestamptz,
  max_capacity integer
);

-- One class on one date, read from the timetable. A class id is
-- `<slot id>__<year>-<month>-<day>`, built by classesOnDate in
-- src/lib/classSchedule.ts. Anything else is refused.
--
-- It locks the slot until the transaction ends, so bookings for it queue up and
-- a count made afterwards is always up to date.
CREATE OR REPLACE FUNCTION public.find_dated_class(p_gym_id uuid, p_class_id text)
RETURNS public.dated_class
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  parts text[];
  booked_date date;
  slot public.gym_schedule%ROWTYPE;
  gym_timezone text;
BEGIN
  parts := regexp_match(p_class_id, '^([0-9a-f-]{36})__(\d{4})-(\d{1,2})-(\d{1,2})$');
  IF parts IS NULL THEN
    RAISE EXCEPTION 'That class is not on the timetable' USING ERRCODE = '22023';
  END IF;
  booked_date := make_date(parts[2]::integer, parts[3]::integer, parts[4]::integer);

  SELECT * INTO slot FROM public.gym_schedule
  WHERE id = parts[1]::uuid AND gym_id = p_gym_id AND is_active
  FOR NO KEY UPDATE;

  SELECT COALESCE(timezone, 'Europe/London') INTO gym_timezone
  FROM public.gyms WHERE id = p_gym_id;

  -- The id has to be written in exactly one way. "2027-01-04" and "2027-1-4"
  -- would otherwise count as two classes with separate places.
  IF slot.id IS NULL
     OR slot.day_of_week <> to_char(booked_date, 'FMday')
     OR p_class_id <> slot.id || '__' || to_char(booked_date, 'YYYY-FMMM-FMDD')
     OR booked_date < (now() AT TIME ZONE gym_timezone)::date THEN
    RAISE EXCEPTION 'That class is not on the timetable' USING ERRCODE = '22023';
  END IF;

  RETURN ROW(
    to_char(booked_date, 'FMDay'),
    to_char(slot.start_time, 'FMHH12:MI AM'),
    slot.class_name,
    (booked_date + slot.start_time) AT TIME ZONE gym_timezone,
    COALESCE(slot.max_capacity, 16)
  )::public.dated_class;
END;
$$;

-- The same rules as migration 112, now reading the class from the function above.
CREATE OR REPLACE FUNCTION public.enforce_class_booking_rules()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  booked public.dated_class;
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

  booked := public.find_dated_class(NEW.gym_id, NEW.class_id);

  SELECT count(*) INTO taken FROM public.bookings
  WHERE class_id = NEW.class_id AND status IN ('pending', 'confirmed');

  IF taken >= booked.max_capacity THEN
    RAISE EXCEPTION 'A class you chose is now full, so nothing was booked.' USING ERRCODE = 'P0001';
  END IF;

  -- Save what the timetable says, not what the browser sent.
  NEW.class_day := booked.class_day;
  NEW.class_time := booked.class_time;
  NEW.class_name := booked.class_name;
  NEW.class_date := booked.class_date;
  RETURN NEW;
END;
$$;

-- What the server needs to know before it takes money for a day pass.
CREATE OR REPLACE FUNCTION public.day_pass_class(p_gym_id uuid, p_user_id uuid, p_class_id text)
RETURNS TABLE (
  class_day text,
  class_time text,
  class_name text,
  class_date timestamptz,
  is_full boolean,
  already_booked boolean
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT c.class_day, c.class_time, c.class_name, c.class_date,
    count(b.id) >= c.max_capacity,
    COALESCE(bool_or(b.user_id = p_user_id), false)
  FROM public.find_dated_class(p_gym_id, p_class_id) c
  LEFT JOIN public.bookings b
    ON b.class_id = p_class_id AND b.status IN ('pending', 'confirmed')
  GROUP BY c.class_day, c.class_time, c.class_name, c.class_date, c.max_capacity;
$$;

REVOKE ALL ON FUNCTION public.enforce_class_booking_rules() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.find_dated_class(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.day_pass_class(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.day_pass_class(uuid, uuid, text) TO service_role;
