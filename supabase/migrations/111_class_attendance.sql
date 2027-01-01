-- Coaches and the owner record who turned up to a class.
-- NULL means nobody has marked it yet.
ALTER TABLE public.bookings ADD COLUMN IF NOT EXISTS attended boolean;

COMMENT ON COLUMN public.bookings.attended IS
  'True if the member turned up, false if they did not, null if not marked. Written only by mark_class_attendance.';

-- Members may update their own booking, which is how they cancel. Without
-- this, they could also mark themselves as attended, or cancel a class they
-- had already been marked for. The function below runs as its owner, so it
-- passes, and so does the service role.
CREATE OR REPLACE FUNCTION public.protect_class_attendance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_user NOT IN ('authenticated', 'anon') THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.attended IS NOT NULL THEN
      RAISE EXCEPTION 'Only a coach or the owner can mark attendance' USING ERRCODE = '42501';
    END IF;
  ELSIF NEW.attended IS DISTINCT FROM OLD.attended THEN
    RAISE EXCEPTION 'Only a coach or the owner can mark attendance' USING ERRCODE = '42501';
  ELSIF OLD.attended IS NOT NULL AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Attendance is already marked for this class' USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_class_attendance ON public.bookings;
CREATE TRIGGER protect_class_attendance
  BEFORE INSERT OR UPDATE ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.protect_class_attendance();

CREATE OR REPLACE FUNCTION public.mark_class_attendance(p_booking_id uuid, p_attended boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT (public.is_gym_coach() OR public.is_gym_admin()) THEN
    RAISE EXCEPTION 'Only a coach or the owner can mark attendance' USING ERRCODE = '42501';
  END IF;

  UPDATE public.bookings
  SET attended = p_attended, updated_at = now()
  WHERE id = p_booking_id
    AND gym_id = public.get_user_gym_id()
    AND status IN ('pending', 'confirmed');

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found in your gym' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_class_attendance() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.mark_class_attendance(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_class_attendance(uuid, boolean) TO authenticated;
