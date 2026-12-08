-- DUCK CATCHER: Fix handle_new_user search_path + harden SECURITY DEFINER grants
-- Migration 0003_security_advisors_and_handle_new_user_fix.sql

CREATE OR REPLACE FUNCTION public.xp_required_for_level(p_level integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT 100 + GREATEST(0, p_level - 1) * 55;
$$;

-- Use core gen_random_uuid() instead of schema-qualified pgcrypto gen_random_bytes
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_raw_name text;
  v_username text;
  v_display text;
  v_code text;
  v_try integer := 0;
BEGIN
  v_raw_name := COALESCE(NEW.raw_user_meta_data ->> 'username', 'ducker_' || substr(replace(NEW.id::text, '-', ''), 1, 6));
  v_username := regexp_replace(lower(v_raw_name), '[^a-z0-9_]', '', 'g');
  IF char_length(v_username) < 3 THEN
    v_username := 'ducker_' || substr(replace(NEW.id::text, '-', ''), 1, 6);
  END IF;
  v_username := left(v_username, 20);
  v_display := COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'display_name'), ''), v_username);
  v_display := left(v_display, 24);

  LOOP
    v_code := 'DC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE friend_code = v_code);
    v_try := v_try + 1;
    EXIT WHEN v_try > 12;
  END LOOP;

  IF EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = lower(v_username)) THEN
    v_username := left(v_username, 15) || '_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 4);
  END IF;

  INSERT INTO public.profiles (id, username, display_name, friend_code)
  VALUES (NEW.id, v_username, v_display, v_code)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

-- Restrict is_blocked_between so callers can only check pairs involving auth.uid()
CREATE OR REPLACE FUNCTION public.is_blocked_between(a uuid, b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    auth.uid() = a
    OR auth.uid() = b
    OR current_setting('request.jwt.claim.role', true) = 'service_role'
  ) AND EXISTS (
    SELECT 1 FROM public.player_blocks
    WHERE (blocker_id = a AND blocked_id = b)
       OR (blocker_id = b AND blocked_id = a)
  );
$$;

REVOKE ALL ON FUNCTION public.is_blocked_between(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_blocked_between(uuid, uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.guard_authoritative_profile_columns() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.cleanup_on_player_block() FROM PUBLIC, anon, authenticated;
