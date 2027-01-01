-- A coach can save a workout in their own gym. A workout with no gym, or
-- for another gym, is refused.

INSERT INTO public.gyms (id, name, slug, status) VALUES
  ('7e11a000-0000-4000-8000-00000000000a', 'Workout Gym', 'workout-gym', 'active'),
  ('7e11b000-0000-4000-8000-00000000000b', 'Other Workout Gym', 'other-workout-gym', 'active');

INSERT INTO public.gym_features (gym_id, feature_key, enabled) VALUES
  ('7e11a000-0000-4000-8000-00000000000a', 'wod_programming', true),
  ('7e11b000-0000-4000-8000-00000000000b', 'wod_programming', true);

INSERT INTO auth.users (id, email, raw_user_meta_data) VALUES
  ('7e11c000-0000-4000-8000-0000000000a1', 'workout-coach@example.com', '{"name":"Coach"}');

UPDATE public.profiles
SET role = 'coach', gym_id = '7e11a000-0000-4000-8000-00000000000a'
WHERE id = '7e11c000-0000-4000-8000-0000000000a1';

DO $$
DECLARE
  saved uuid;
  target uuid;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '7e11c000-0000-4000-8000-0000000000a1', true);
  SET ROLE authenticated;

  INSERT INTO public.workouts (gym_id, date, title, workout_type, status)
  VALUES ('7e11a000-0000-4000-8000-00000000000a', '2027-01-04', 'Own gym', 'amrap', 'published')
  RETURNING id INTO saved;

  IF saved IS NULL THEN
    RAISE EXCEPTION 'workout: the coach could not save a workout';
  END IF;

  FOREACH target IN ARRAY ARRAY[NULL, '7e11b000-0000-4000-8000-00000000000b']::uuid[] LOOP
    BEGIN
      INSERT INTO public.workouts (gym_id, date, title, workout_type, status)
      VALUES (target, '2027-01-05', 'Refused', 'amrap', 'published');
    EXCEPTION
      WHEN insufficient_privilege OR not_null_violation THEN
        CONTINUE;
    END;
    RAISE EXCEPTION 'workout: saved for gym %', target;
  END LOOP;

  RESET ROLE;
EXCEPTION
  WHEN OTHERS THEN
    RESET ROLE;
    RAISE;
END $$;
