-- A provider can save their own hours. A member can read them. Another gym cannot.

INSERT INTO auth.users (id, email) VALUES
  ('c8000000-0000-0000-0000-0000000000c1', 'hours-coach@example.com'),
  ('c8000000-0000-0000-0000-0000000000a2', 'hours-member@example.com'),
  ('c8000000-0000-0000-0000-0000000000b1', 'hours-other@example.com');

INSERT INTO public.gyms (id, name, slug, status) VALUES
  ('d8000000-0000-0000-0000-00000000000a', 'Hours Gym', 'hours-gym', 'active'),
  ('d8000000-0000-0000-0000-00000000000b', 'Other Hours Gym', 'other-hours-gym', 'active');

UPDATE public.profiles SET role = 'coach', gym_id = 'd8000000-0000-0000-0000-00000000000a'
WHERE id = 'c8000000-0000-0000-0000-0000000000c1';
UPDATE public.profiles SET role = 'member', gym_id = 'd8000000-0000-0000-0000-00000000000a'
WHERE id = 'c8000000-0000-0000-0000-0000000000a2';
UPDATE public.profiles SET role = 'member', gym_id = 'd8000000-0000-0000-0000-00000000000b'
WHERE id = 'c8000000-0000-0000-0000-0000000000b1';

DO $$
DECLARE
  seen integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'c8000000-0000-0000-0000-0000000000c1', true);
  SET ROLE authenticated;
  INSERT INTO public.coach_availability (gym_id, coach_id, weekday, start_time, end_time)
  VALUES ('d8000000-0000-0000-0000-00000000000a', 'c8000000-0000-0000-0000-0000000000c1', 1, '09:00', '17:00');
  INSERT INTO public.coach_days_off (gym_id, coach_id, off_date)
  VALUES ('d8000000-0000-0000-0000-00000000000a', 'c8000000-0000-0000-0000-0000000000c1', '2026-12-25');
  RESET ROLE;

  PERFORM set_config('request.jwt.claim.sub', 'c8000000-0000-0000-0000-0000000000a2', true);
  SET ROLE authenticated;
  SELECT count(*) INTO seen FROM public.coach_availability;
  IF seen <> 1 THEN
    RAISE EXCEPTION 'member saw % availability rows', seen;
  END IF;
  BEGIN
    INSERT INTO public.coach_availability (gym_id, coach_id, weekday, start_time, end_time)
    VALUES ('d8000000-0000-0000-0000-00000000000a', 'c8000000-0000-0000-0000-0000000000c1', 2, '09:00', '12:00');
    RAISE EXCEPTION 'member inserted provider hours';
  EXCEPTION
    WHEN insufficient_privilege THEN NULL;
  END;
  RESET ROLE;

  PERFORM set_config('request.jwt.claim.sub', 'c8000000-0000-0000-0000-0000000000b1', true);
  SET ROLE authenticated;
  SELECT count(*) INTO seen FROM public.coach_availability;
  IF seen <> 0 THEN
    RAISE EXCEPTION 'other gym saw provider hours';
  END IF;
  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;
