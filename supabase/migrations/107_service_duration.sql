-- Existing services stay at one hour. The session price is the hourly
-- rate times the duration.

ALTER TABLE public.coach_services
  ADD COLUMN IF NOT EXISTS duration_minutes integer NOT NULL DEFAULT 60;

ALTER TABLE public.coach_services
  DROP CONSTRAINT IF EXISTS coach_services_duration_minutes_check;

ALTER TABLE public.coach_services
  ADD CONSTRAINT coach_services_duration_minutes_check
  CHECK (duration_minutes >= 15 AND duration_minutes <= 240 AND duration_minutes % 15 = 0);

COMMENT ON COLUMN public.coach_services.duration_minutes IS
  'Session length in minutes. Existing rows stay at 60.';
