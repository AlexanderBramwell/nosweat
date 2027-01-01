-- Who is booked into these classes, with their names, for a coach or the owner
-- of the gym the classes are at. A coach can normally read names only in their
-- own gym, so a day pass visitor whose account is at another gym, or at none,
-- showed as "Name not given".
CREATE OR REPLACE FUNCTION public.class_roster(p_class_ids text[])
RETURNS TABLE (
  booking_id uuid,
  class_id text,
  full_name text,
  booking_type text,
  attended boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT (public.is_gym_coach() OR public.is_gym_admin()) THEN
    RAISE EXCEPTION 'Only a coach or the owner can see who is booked' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT b.id, b.class_id, p.full_name, b.booking_type, b.attended
  FROM public.bookings b
  LEFT JOIN public.profiles p ON p.id = b.user_id
  WHERE b.gym_id = public.get_user_gym_id()
    AND b.class_id = ANY (p_class_ids)
    AND b.status IN ('pending', 'confirmed')
  ORDER BY b.booked_at;
END;
$$;

REVOKE ALL ON FUNCTION public.class_roster(text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.class_roster(text[]) TO authenticated;
