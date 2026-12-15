-- SEC-03: signup metadata is chosen by the person signing up.
-- handle_new_user used to copy role and gym_id from raw_user_meta_data, so
-- signing up with {role:'admin', gym_id} made you admin of that gym.
-- A new account is always a member with no gym. Name fields are still copied.
-- An owner becomes admin when they create their gym (grant_owner_admin).
-- Attaching a member to a gym is a later server-side step, not this trigger.

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, first_name, last_name, role, gym_id)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(
      NEW.raw_user_meta_data->>'name',
      TRIM(COALESCE(NEW.raw_user_meta_data->>'first_name', '') || ' ' || COALESCE(NEW.raw_user_meta_data->>'last_name', ''))
    ),
    NEW.raw_user_meta_data->>'first_name',
    NEW.raw_user_meta_data->>'last_name',
    'member',
    NULL
  );
  RETURN NEW;
END;
$$;

ALTER FUNCTION public.handle_new_user() SET search_path = public, pg_temp;
