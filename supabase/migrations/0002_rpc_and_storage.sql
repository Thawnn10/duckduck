-- DUCK CATCHER: Auth Bootstrap, Idempotent Match/Reward RPCs & Avatar Storage
-- Migration 0002_rpc_and_storage.sql

CREATE OR REPLACE FUNCTION public.xp_required_for_level(p_level integer)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT 100 + GREATEST(0, p_level - 1) * 55;
$$;

-- Bootstrap profile automatically when a new Supabase Auth user signs up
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
    v_code := 'DC-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 6));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE friend_code = v_code);
    v_try := v_try + 1;
    IF v_try > 10 THEN
      v_code := 'DC-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
      EXIT;
    END IF;
  END LOOP;

  -- Append random suffix if username collides
  IF EXISTS (SELECT 1 FROM public.profiles WHERE lower(username) = lower(v_username)) THEN
    v_username := left(v_username, 15) || '_' || substr(encode(gen_random_bytes(2), 'hex'), 1, 4);
  END IF;

  INSERT INTO public.profiles (id, username, display_name, friend_code)
  VALUES (NEW.id, v_username, v_display, v_code)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- Idempotent multiplayer match finalizer (callable ONLY by service_role Worker)
CREATE OR REPLACE FUNCTION public.record_match_result_idempotent(
  p_idempotency_key text,
  p_match jsonb,
  p_participants jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing_id uuid;
  v_match_id uuid;
  v_part jsonb;
  v_uid uuid;
  v_xp_gain integer;
  v_coin_gain integer;
  v_score integer;
  v_ducks integer;
  v_rank integer;
  v_is_tie boolean;
  v_cur_xp integer;
  v_cur_lvl integer;
  v_need integer;
  v_mode text;
  v_map_id text;
  v_season_key text;
  v_week_key text;
  v_date_utc date;
BEGIN
  IF p_idempotency_key IS NULL OR char_length(p_idempotency_key) < 8 THEN
    RAISE EXCEPTION 'Invalid idempotency key';
  END IF;

  SELECT id INTO v_existing_id FROM public.matches WHERE idempotency_key = p_idempotency_key;
  IF v_existing_id IS NOT NULL THEN
    RETURN jsonb_build_object('already_processed', true, 'match_id', v_existing_id);
  END IF;

  v_mode := p_match ->> 'mode';
  v_map_id := p_match ->> 'map_id';
  v_date_utc := (now() AT TIME ZONE 'UTC')::date;
  v_season_key := to_char(now() AT TIME ZONE 'UTC', 'YYYY') || '-S' || ceil(extract(month FROM (now() AT TIME ZONE 'UTC')) / 3.0)::integer;
  v_week_key := to_char(now() AT TIME ZONE 'UTC', 'IYYY-"W"IW');

  INSERT INTO public.matches (
    idempotency_key, room_code, mode, map_id, seed, started_at, ended_at, duration_sec, winner_id, metadata
  ) VALUES (
    p_idempotency_key,
    p_match ->> 'room_code',
    v_mode,
    v_map_id,
    COALESCE((p_match ->> 'seed')::bigint, 0),
    COALESCE((p_match ->> 'started_at')::timestamptz, now()),
    COALESCE((p_match ->> 'ended_at')::timestamptz, now()),
    GREATEST(0, COALESCE((p_match ->> 'duration_sec')::integer, 0)),
    NULLIF(p_match ->> 'winner_id', '')::uuid,
    COALESCE(p_match -> 'metadata', '{}'::jsonb)
  )
  RETURNING id INTO v_match_id;

  FOR v_part IN SELECT * FROM jsonb_array_elements(p_participants) LOOP
    v_uid := (v_part ->> 'user_id')::uuid;
    v_rank := COALESCE((v_part ->> 'rank')::integer, 4);
    v_is_tie := COALESCE((v_part ->> 'is_tie')::boolean, false);
    v_score := GREATEST(0, COALESCE((v_part ->> 'score')::integer, 0));
    v_ducks := GREATEST(0, COALESCE((v_part ->> 'ducks_caught')::integer, 0));
    v_xp_gain := GREATEST(0, COALESCE((v_part ->> 'xp_awarded')::integer, 0));
    v_coin_gain := GREATEST(0, COALESCE((v_part ->> 'coins_awarded')::integer, 0));

    INSERT INTO public.match_participants (
      match_id, user_id, rank, is_tie, score, ducks_caught, rare_ducks,
      maps_cleared, items_used, xp_awarded, coins_awarded, disconnected, finish_time_ms
    ) VALUES (
      v_match_id, v_uid, v_rank, v_is_tie, v_score, v_ducks,
      GREATEST(0, COALESCE((v_part ->> 'rare_ducks')::integer, 0)),
      GREATEST(0, COALESCE((v_part ->> 'maps_cleared')::integer, 0)),
      GREATEST(0, COALESCE((v_part ->> 'items_used')::integer, 0)),
      v_xp_gain, v_coin_gain,
      COALESCE((v_part ->> 'disconnected')::boolean, false),
      NULLIF(v_part ->> 'finish_time_ms', '')::integer
    );

    SELECT xp, level INTO v_cur_xp, v_cur_lvl FROM public.profiles WHERE id = v_uid FOR UPDATE;
    IF FOUND THEN
      v_cur_xp := v_cur_xp + v_xp_gain;
      LOOP
        v_need := public.xp_required_for_level(v_cur_lvl);
        EXIT WHEN v_cur_xp < v_need;
        v_cur_xp := v_cur_xp - v_need;
        v_cur_lvl := v_cur_lvl + 1;
      END LOOP;

      UPDATE public.profiles SET
        xp = v_cur_xp,
        level = v_cur_lvl,
        coins = coins + v_coin_gain,
        high_score = GREATEST(high_score, v_score),
        total_ducks_caught = total_ducks_caught + v_ducks,
        total_matches = total_matches + 1,
        wins = wins + CASE WHEN v_rank = 1 THEN 1 ELSE 0 END,
        losses = losses + CASE WHEN v_rank > 1 THEN 1 ELSE 0 END,
        updated_at = now()
      WHERE id = v_uid;

      INSERT INTO public.leaderboard_entries (
        user_id, scope_mode, map_id, season_key, week_key, score, ducks_caught, wins, match_id, updated_at
      ) VALUES (
        v_uid, v_mode, v_map_id, v_season_key, v_week_key, v_score, v_ducks,
        CASE WHEN v_rank = 1 THEN 1 ELSE 0 END, v_match_id, now()
      )
      ON CONFLICT (user_id, scope_mode, map_id, season_key, week_key)
      DO UPDATE SET
        score = GREATEST(public.leaderboard_entries.score, EXCLUDED.score),
        ducks_caught = public.leaderboard_entries.ducks_caught + EXCLUDED.ducks_caught,
        wins = public.leaderboard_entries.wins + EXCLUDED.wins,
        match_id = CASE WHEN EXCLUDED.score >= public.leaderboard_entries.score THEN EXCLUDED.match_id ELSE public.leaderboard_entries.match_id END,
        updated_at = now();
    END IF;
  END LOOP;

  RETURN jsonb_build_object('already_processed', false, 'match_id', v_match_id, 'date_utc', v_date_utc);
END;
$$;

REVOKE ALL ON FUNCTION public.record_match_result_idempotent(text, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_match_result_idempotent(text, jsonb, jsonb) TO service_role;

-- Idempotent Daily Mission Claim
CREATE OR REPLACE FUNCTION public.claim_daily_mission_reward(
  p_user_id uuid,
  p_date_utc date,
  p_mission_id text,
  p_idempotency_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prog public.player_daily_progress;
  v_mission public.daily_missions;
  v_cur_xp integer;
  v_cur_lvl integer;
  v_need integer;
  v_streak integer := 1;
  v_last_date date;
BEGIN
  IF EXISTS (SELECT 1 FROM public.player_daily_progress WHERE claim_idempotency_key = p_idempotency_key) THEN
    RETURN jsonb_build_object('already_claimed', true);
  END IF;

  SELECT * INTO v_mission FROM public.daily_missions WHERE date_utc = p_date_utc AND mission_id = p_mission_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Daily mission not found';
  END IF;

  SELECT * INTO v_prog FROM public.player_daily_progress
  WHERE user_id = p_user_id AND date_utc = p_date_utc AND mission_id = p_mission_id FOR UPDATE;
  IF NOT FOUND OR NOT v_prog.completed THEN
    RAISE EXCEPTION 'Mission not completed';
  END IF;
  IF v_prog.claimed_at IS NOT NULL THEN
    RETURN jsonb_build_object('already_claimed', true);
  END IF;

  UPDATE public.player_daily_progress
  SET claimed_at = now(), claim_idempotency_key = p_idempotency_key
  WHERE user_id = p_user_id AND date_utc = p_date_utc AND mission_id = p_mission_id;

  SELECT xp, level INTO v_cur_xp, v_cur_lvl FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  v_cur_xp := v_cur_xp + v_mission.reward_xp;
  LOOP
    v_need := public.xp_required_for_level(v_cur_lvl);
    EXIT WHEN v_cur_xp < v_need;
    v_cur_xp := v_cur_xp - v_need;
    v_cur_lvl := v_cur_lvl + 1;
  END LOOP;

  UPDATE public.profiles SET coins = coins + v_mission.reward_coins, xp = v_cur_xp, level = v_cur_lvl WHERE id = p_user_id;

  SELECT current_streak, last_completed_date_utc INTO v_streak, v_last_date
  FROM public.player_daily_streaks WHERE user_id = p_user_id FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.player_daily_streaks (user_id, current_streak, best_streak, last_completed_date_utc)
    VALUES (p_user_id, 1, 1, p_date_utc);
    v_streak := 1;
  ELSIF v_last_date IS NULL OR v_last_date < p_date_utc THEN
    v_streak := CASE WHEN v_last_date = p_date_utc - 1 THEN v_streak + 1 ELSE 1 END;
    UPDATE public.player_daily_streaks
    SET current_streak = v_streak, best_streak = GREATEST(best_streak, v_streak), last_completed_date_utc = p_date_utc
    WHERE user_id = p_user_id;
  END IF;

  RETURN jsonb_build_object('already_claimed', false, 'coins', v_mission.reward_coins, 'xp', v_mission.reward_xp, 'streak', v_streak);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_daily_mission_reward(uuid, date, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_daily_mission_reward(uuid, date, text, text) TO service_role;

-- Idempotent Achievement Claim
CREATE OR REPLACE FUNCTION public.claim_achievement_reward(
  p_user_id uuid,
  p_achievement_id text,
  p_reward_coins integer,
  p_reward_xp integer,
  p_idempotency_key text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.player_achievements;
  v_cur_xp integer;
  v_cur_lvl integer;
  v_need integer;
BEGIN
  IF EXISTS (SELECT 1 FROM public.player_achievements WHERE claim_idempotency_key = p_idempotency_key) THEN
    RETURN jsonb_build_object('already_claimed', true);
  END IF;

  SELECT * INTO v_row FROM public.player_achievements
  WHERE user_id = p_user_id AND achievement_id = p_achievement_id FOR UPDATE;
  IF NOT FOUND OR v_row.unlocked_at IS NULL THEN
    RAISE EXCEPTION 'Achievement not unlocked';
  END IF;
  IF v_row.reward_claimed THEN
    RETURN jsonb_build_object('already_claimed', true);
  END IF;

  UPDATE public.player_achievements
  SET reward_claimed = true, claim_idempotency_key = p_idempotency_key
  WHERE user_id = p_user_id AND achievement_id = p_achievement_id;

  SELECT xp, level INTO v_cur_xp, v_cur_lvl FROM public.profiles WHERE id = p_user_id FOR UPDATE;
  v_cur_xp := v_cur_xp + GREATEST(0, p_reward_xp);
  LOOP
    v_need := public.xp_required_for_level(v_cur_lvl);
    EXIT WHEN v_cur_xp < v_need;
    v_cur_xp := v_cur_xp - v_need;
    v_cur_lvl := v_cur_lvl + 1;
  END LOOP;

  UPDATE public.profiles SET coins = coins + GREATEST(0, p_reward_coins), xp = v_cur_xp, level = v_cur_lvl WHERE id = p_user_id;

  RETURN jsonb_build_object('already_claimed', false, 'coins', p_reward_coins, 'xp', p_reward_xp);
END;
$$;

REVOKE ALL ON FUNCTION public.claim_achievement_reward(uuid, text, integer, integer, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_achievement_reward(uuid, text, integer, integer, text) TO service_role;

-- Account Soft-Delete & Anonymization (called by Worker before auth.admin.deleteUser)
CREATE OR REPLACE FUNCTION public.soft_delete_player_data(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.friendships WHERE requester_id = p_user_id OR addressee_id = p_user_id;
  DELETE FROM public.room_invites WHERE sender_id = p_user_id OR recipient_id = p_user_id;
  DELETE FROM public.player_blocks WHERE blocker_id = p_user_id OR blocked_id = p_user_id;
  DELETE FROM public.leaderboard_entries WHERE user_id = p_user_id;
  UPDATE public.profiles SET
    username = 'deleted_' || substr(replace(p_user_id::text, '-', ''), 1, 10),
    display_name = 'Deleted Player',
    avatar_url = NULL,
    save_snapshot = '{}'::jsonb,
    privacy_show_online = false,
    privacy_allow_friend_requests = false,
    privacy_allow_room_chat = false,
    privacy_allow_voice = false,
    privacy_public_leaderboard = false,
    status_activity = 'offline',
    deleted_at = now(),
    updated_at = now()
  WHERE id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.soft_delete_player_data(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.soft_delete_player_data(uuid) TO service_role;

-- Storage bucket for validated custom avatars (private bucket, signed URL or authenticated read, <= 512KB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('avatars', 'avatars', false, 524288, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

CREATE POLICY avatars_insert_own ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY avatars_update_own ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY avatars_delete_own ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY avatars_select_authenticated ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'avatars');
