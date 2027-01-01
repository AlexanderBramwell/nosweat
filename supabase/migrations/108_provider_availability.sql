-- Weekly hours and one-off days off for each service provider.
-- Members can read the hours so the booking calendar shows only free time.
-- A provider edits their own rows. The gym owner can edit any provider in the gym.

CREATE TABLE public.coach_availability (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  coach_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  weekday smallint NOT NULL CHECK (weekday >= 0 AND weekday <= 6),
  start_time time NOT NULL,
  end_time time NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CHECK (end_time > start_time)
);

CREATE TABLE public.coach_days_off (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id uuid NOT NULL REFERENCES public.gyms(id) ON DELETE CASCADE,
  coach_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  off_date date NOT NULL,
  created_at timestamptz DEFAULT now(),
  UNIQUE (coach_id, off_date)
);

CREATE INDEX idx_coach_availability_coach ON public.coach_availability(coach_id, weekday);
CREATE INDEX idx_coach_days_off_coach ON public.coach_days_off(coach_id, off_date);

ALTER TABLE public.coach_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coach_days_off ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Gym members can view provider hours"
  ON public.coach_availability FOR SELECT
  USING (gym_id = public.get_user_gym_id());

CREATE POLICY "Providers can insert own hours"
  ON public.coach_availability FOR INSERT
  WITH CHECK (
    auth.uid() = coach_id
    AND gym_id = public.get_user_gym_id()
  );

CREATE POLICY "Providers can update own hours"
  ON public.coach_availability FOR UPDATE
  USING (auth.uid() = coach_id AND gym_id = public.get_user_gym_id());

CREATE POLICY "Providers can delete own hours"
  ON public.coach_availability FOR DELETE
  USING (auth.uid() = coach_id AND gym_id = public.get_user_gym_id());

CREATE POLICY "Gym admins can manage provider hours"
  ON public.coach_availability FOR ALL
  USING (
    public.user_role() = 'admin'
    AND gym_id = public.get_user_gym_id()
  )
  WITH CHECK (
    public.user_role() = 'admin'
    AND gym_id = public.get_user_gym_id()
  );

CREATE POLICY "Gym members can view days off"
  ON public.coach_days_off FOR SELECT
  USING (gym_id = public.get_user_gym_id());

CREATE POLICY "Providers can insert own days off"
  ON public.coach_days_off FOR INSERT
  WITH CHECK (
    auth.uid() = coach_id
    AND gym_id = public.get_user_gym_id()
  );

CREATE POLICY "Providers can delete own days off"
  ON public.coach_days_off FOR DELETE
  USING (auth.uid() = coach_id AND gym_id = public.get_user_gym_id());

CREATE POLICY "Gym admins can manage days off"
  ON public.coach_days_off FOR ALL
  USING (
    public.user_role() = 'admin'
    AND gym_id = public.get_user_gym_id()
  )
  WITH CHECK (
    public.user_role() = 'admin'
    AND gym_id = public.get_user_gym_id()
  );
