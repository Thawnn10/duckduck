-- DUCK CATCHER: Versioned Initial Schema (RLS + Indexes + Anti-Tamper Guards)
-- Migration 0001_initial_schema.sql

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1) PLAYER PROFILES (NEVER stores email or auth secrets)
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text NOT NULL,
  display_name text NOT NULL CHECK (char_length(display_name) BETWEEN 2 AND 24),
  friend_code text NOT NULL UNIQUE,
  avatar_id text NOT NULL DEFAULT 'brand_duck',
  avatar_url text,
  avatar_frame text NOT NULL DEFAULT 'wood_classic',
  level integer NOT NULL DEFAULT 1 CHECK (level >= 1),
  xp integer NOT NULL DEFAULT 0 CHECK (xp >= 0),
  coins integer NOT NULL DEFAULT 120 CHECK (coins >= 0),
  high_score integer NOT NULL DEFAULT 0 CHECK (high_score >= 0),
  best_docked integer NOT NULL DEFAULT 0 CHECK (best_docked >= 0),
  total_ducks_caught integer NOT NULL DEFAULT 0 CHECK (total_ducks_caught >= 0),
  total_matches integer NOT NULL DEFAULT 0 CHECK (total_matches >= 0),
  wins integer NOT NULL DEFAULT 0 CHECK (wins >= 0),
  losses integer NOT NULL DEFAULT 0 CHECK (losses >= 0),
  equipped_boat text NOT NULL DEFAULT 'classic',
  equipped_net text NOT NULL DEFAULT 'basic',
  equipped_trail text NOT NULL DEFAULT 'none',
  equipped_flag text NOT NULL DEFAULT 'none',
  equipped_cosmetics jsonb NOT NULL DEFAULT '[]'::jsonb,
  unlocked_maps jsonb NOT NULL DEFAULT '["green_valley"]'::jsonb,
  unlocked_boats jsonb NOT NULL DEFAULT '["classic"]'::jsonb,
  unlocked_nets jsonb NOT NULL DEFAULT '["basic"]'::jsonb,
  unlocked_cosmetics jsonb NOT NULL DEFAULT '[]'::jsonb,
  unlocked_trails jsonb NOT NULL DEFAULT '["none"]'::jsonb,
  unlocked_flags jsonb NOT NULL DEFAULT '["none"]'::jsonb,
  unlocked_frames jsonb NOT NULL DEFAULT '["wood_classic"]'::jsonb,
  boat_upgrades jsonb NOT NULL DEFAULT '{"classic":1,"fishing":1,"reinforced":1,"catamaran":1,"collector":1}'::jsonb,
  collection_counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  save_version integer NOT NULL DEFAULT 3,
  save_snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  privacy_show_online boolean NOT NULL DEFAULT true,
  privacy_allow_friend_requests boolean NOT NULL DEFAULT true,
  privacy_allow_room_chat boolean NOT NULL DEFAULT true,
  privacy_allow_voice boolean NOT NULL DEFAULT true,
  privacy_public_leaderboard boolean NOT NULL DEFAULT true,
  status_activity text NOT NULL DEFAULT 'offline' CHECK (status_activity IN ('offline', 'menu', 'lobby', 'playing')),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_username_format CHECK (username ~ '^[a-zA-Z0-9_]{3,20}$')
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower ON public.profiles (lower(username));
CREATE INDEX IF NOT EXISTS idx_profiles_friend_code ON public.profiles (friend_code);
CREATE INDEX IF NOT EXISTS idx_profiles_active_status ON public.profiles (status_activity, last_seen_at DESC) WHERE deleted_at IS NULL;

-- 2) PLAYER BLOCKS (defined before friendships/profiles RLS cross-checks)
CREATE TABLE IF NOT EXISTS public.player_blocks (
  blocker_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  blocked_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (blocker_id, blocked_id),
  CONSTRAINT player_blocks_no_self CHECK (blocker_id <> blocked_id)
);

CREATE INDEX IF NOT EXISTS idx_player_blocks_blocked ON public.player_blocks (blocked_id, blocker_id);

-- 3) FRIENDSHIPS
CREATE TABLE IF NOT EXISTS public.friendships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  addressee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status text NOT NULL CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT friendships_no_self CHECK (requester_id <> addressee_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_friendships_pair
  ON public.friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));
CREATE INDEX IF NOT EXISTS idx_friendships_requester ON public.friendships (requester_id, status);
CREATE INDEX IF NOT EXISTS idx_friendships_addressee ON public.friendships (addressee_id, status);

-- 4) PLAYER REPORTS
CREATE TABLE IF NOT EXISTS public.player_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason text NOT NULL CHECK (reason IN ('spam', 'harassment', 'cheating', 'inappropriate_name', 'voice_abuse', 'other')),
  context_type text NOT NULL DEFAULT 'profile' CHECK (context_type IN ('profile', 'lobby', 'match', 'chat', 'voice')),
  context_id text,
  details text CHECK (details IS NULL OR char_length(details) <= 400),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT player_reports_no_self CHECK (reporter_id <> target_id)
);

CREATE INDEX IF NOT EXISTS idx_player_reports_target ON public.player_reports (target_id, created_at DESC);

-- 5) ROOM INVITES
CREATE TABLE IF NOT EXISTS public.room_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_code text NOT NULL CHECK (char_length(room_code) BETWEEN 4 AND 12),
  sender_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  recipient_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('race_lake', 'map_circuit')),
  map_id text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'expired', 'cancelled')),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT room_invites_no_self CHECK (sender_id <> recipient_id)
);

CREATE INDEX IF NOT EXISTS idx_room_invites_recipient ON public.room_invites (recipient_id, status, expires_at DESC);
CREATE INDEX IF NOT EXISTS idx_room_invites_sender ON public.room_invites (sender_id, created_at DESC);

-- 6) AUTHORITATIVE MULTIPLAYER MATCHES & PARTICIPANTS
CREATE TABLE IF NOT EXISTS public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key text NOT NULL UNIQUE,
  room_code text NOT NULL,
  mode text NOT NULL CHECK (mode IN ('race_lake', 'map_circuit')),
  map_id text NOT NULL,
  seed bigint NOT NULL,
  started_at timestamptz NOT NULL,
  ended_at timestamptz NOT NULL,
  duration_sec integer NOT NULL CHECK (duration_sec >= 0),
  winner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb
);

CREATE INDEX IF NOT EXISTS idx_matches_ended_at ON public.matches (ended_at DESC);

CREATE TABLE IF NOT EXISTS public.match_participants (
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  rank integer NOT NULL CHECK (rank BETWEEN 1 AND 4),
  is_tie boolean NOT NULL DEFAULT false,
  score integer NOT NULL DEFAULT 0,
  ducks_caught integer NOT NULL DEFAULT 0,
  rare_ducks integer NOT NULL DEFAULT 0,
  maps_cleared integer NOT NULL DEFAULT 0,
  items_used integer NOT NULL DEFAULT 0,
  xp_awarded integer NOT NULL DEFAULT 0,
  coins_awarded integer NOT NULL DEFAULT 0,
  disconnected boolean NOT NULL DEFAULT false,
  finish_time_ms integer,
  PRIMARY KEY (match_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_match_participants_user ON public.match_participants (user_id, match_id);

-- 7) SERVER-AUTHORITATIVE ACHIEVEMENTS
CREATE TABLE IF NOT EXISTS public.player_achievements (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  achievement_id text NOT NULL,
  progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0),
  target integer NOT NULL DEFAULT 1 CHECK (target >= 1),
  unlocked_at timestamptz,
  reward_claimed boolean NOT NULL DEFAULT false,
  claim_idempotency_key text UNIQUE,
  source text NOT NULL DEFAULT 'server',
  PRIMARY KEY (user_id, achievement_id)
);

CREATE INDEX IF NOT EXISTS idx_player_achievements_user ON public.player_achievements (user_id, unlocked_at);

-- 8) UTC DAILY MISSIONS & STREAKS
CREATE TABLE IF NOT EXISTS public.daily_missions (
  date_utc date NOT NULL,
  mission_id text NOT NULL,
  kind text NOT NULL,
  target integer NOT NULL CHECK (target >= 1),
  reward_coins integer NOT NULL CHECK (reward_coins >= 0),
  reward_xp integer NOT NULL CHECK (reward_xp >= 0),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (date_utc, mission_id)
);

CREATE TABLE IF NOT EXISTS public.player_daily_progress (
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  date_utc date NOT NULL,
  mission_id text NOT NULL,
  progress integer NOT NULL DEFAULT 0 CHECK (progress >= 0),
  completed boolean NOT NULL DEFAULT false,
  claimed_at timestamptz,
  claim_idempotency_key text UNIQUE,
  PRIMARY KEY (user_id, date_utc, mission_id)
);

CREATE TABLE IF NOT EXISTS public.player_daily_streaks (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  current_streak integer NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  best_streak integer NOT NULL DEFAULT 0 CHECK (best_streak >= 0),
  last_completed_date_utc date
);

-- 9) LEADERBOARD ENTRIES (Weekly / Seasonal / All-time)
CREATE TABLE IF NOT EXISTS public.leaderboard_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  scope_mode text NOT NULL CHECK (scope_mode IN ('race_lake', 'map_circuit', 'solo')),
  map_id text NOT NULL,
  season_key text NOT NULL,
  week_key text NOT NULL,
  score integer NOT NULL DEFAULT 0,
  ducks_caught integer NOT NULL DEFAULT 0,
  wins integer NOT NULL DEFAULT 0,
  match_id uuid REFERENCES public.matches(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_leaderboard_user_scope_week
  ON public.leaderboard_entries (user_id, scope_mode, map_id, season_key, week_key);
CREATE INDEX IF NOT EXISTS idx_leaderboard_season_rank
  ON public.leaderboard_entries (scope_mode, map_id, season_key, score DESC, updated_at ASC, user_id ASC);
CREATE INDEX IF NOT EXISTS idx_leaderboard_week_rank
  ON public.leaderboard_entries (scope_mode, map_id, week_key, score DESC, updated_at ASC, user_id ASC);
CREATE INDEX IF NOT EXISTS idx_leaderboard_alltime_rank
  ON public.leaderboard_entries (scope_mode, map_id, score DESC, updated_at ASC, user_id ASC);

-- =========================================================================
-- SECURITY TRIGGERS
-- =========================================================================

CREATE OR REPLACE FUNCTION public.is_blocked_between(a uuid, b uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.player_blocks
    WHERE (blocker_id = a AND blocked_id = b)
       OR (blocker_id = b AND blocked_id = a)
  );
$$;

CREATE OR REPLACE FUNCTION public.guard_authoritative_profile_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
     AND auth.uid() IS NOT NULL THEN
    -- Prevent authenticated clients from tampering with server-authoritative counters
    NEW.wins := OLD.wins;
    NEW.losses := OLD.losses;
    NEW.total_matches := OLD.total_matches;
    NEW.xp := OLD.xp;
    NEW.level := OLD.level;
    NEW.coins := OLD.coins;
    NEW.total_ducks_caught := OLD.total_ducks_caught;
    NEW.deleted_at := OLD.deleted_at;
    NEW.friend_code := OLD.friend_code;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_authoritative_profile_columns();

CREATE OR REPLACE FUNCTION public.cleanup_on_player_block()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.friendships
  WHERE (requester_id = NEW.blocker_id AND addressee_id = NEW.blocked_id)
     OR (requester_id = NEW.blocked_id AND addressee_id = NEW.blocker_id);

  UPDATE public.room_invites
  SET status = 'cancelled'
  WHERE status = 'pending'
    AND ((sender_id = NEW.blocker_id AND recipient_id = NEW.blocked_id)
      OR (sender_id = NEW.blocked_id AND recipient_id = NEW.blocker_id));

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_cleanup_on_block ON public.player_blocks;
CREATE TRIGGER trg_cleanup_on_block
  AFTER INSERT ON public.player_blocks
  FOR EACH ROW
  EXECUTE FUNCTION public.cleanup_on_player_block();

-- =========================================================================
-- ROW LEVEL SECURITY (STRICT LEAST-PRIVILEGE POLICIES FOR EVERY TABLE)
-- =========================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_invites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.match_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_daily_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_daily_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboard_entries ENABLE ROW LEVEL SECURITY;

-- Profiles
CREATE POLICY profiles_select_visible ON public.profiles
  FOR SELECT TO authenticated
  USING (
    deleted_at IS NULL
    AND (id = auth.uid() OR NOT public.is_blocked_between(auth.uid(), id))
  );

CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated
  WITH CHECK (id = auth.uid());

CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid() AND deleted_at IS NULL)
  WITH CHECK (id = auth.uid());

-- Player Blocks
CREATE POLICY blocks_select_own ON public.player_blocks
  FOR SELECT TO authenticated
  USING (blocker_id = auth.uid());

CREATE POLICY blocks_insert_own ON public.player_blocks
  FOR INSERT TO authenticated
  WITH CHECK (blocker_id = auth.uid() AND blocked_id <> auth.uid());

CREATE POLICY blocks_delete_own ON public.player_blocks
  FOR DELETE TO authenticated
  USING (blocker_id = auth.uid());

-- Friendships
CREATE POLICY friendships_select_own ON public.friendships
  FOR SELECT TO authenticated
  USING (requester_id = auth.uid() OR addressee_id = auth.uid());

CREATE POLICY friendships_insert_requester ON public.friendships
  FOR INSERT TO authenticated
  WITH CHECK (
    requester_id = auth.uid()
    AND addressee_id <> auth.uid()
    AND status = 'pending'
    AND NOT public.is_blocked_between(requester_id, addressee_id)
  );

CREATE POLICY friendships_update_participant ON public.friendships
  FOR UPDATE TO authenticated
  USING (requester_id = auth.uid() OR addressee_id = auth.uid())
  WITH CHECK (
    (addressee_id = auth.uid() AND status IN ('accepted', 'declined'))
    OR (requester_id = auth.uid() AND status = 'cancelled')
  );

CREATE POLICY friendships_delete_participant ON public.friendships
  FOR DELETE TO authenticated
  USING (requester_id = auth.uid() OR addressee_id = auth.uid());

-- Reports
CREATE POLICY reports_select_own ON public.player_reports
  FOR SELECT TO authenticated
  USING (reporter_id = auth.uid());

CREATE POLICY reports_insert_own ON public.player_reports
  FOR INSERT TO authenticated
  WITH CHECK (reporter_id = auth.uid() AND target_id <> auth.uid());

-- Room Invites
CREATE POLICY invites_select_participant ON public.room_invites
  FOR SELECT TO authenticated
  USING (sender_id = auth.uid() OR recipient_id = auth.uid());

CREATE POLICY invites_insert_sender ON public.room_invites
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND recipient_id <> auth.uid()
    AND NOT public.is_blocked_between(sender_id, recipient_id)
  );

CREATE POLICY invites_update_participant ON public.room_invites
  FOR UPDATE TO authenticated
  USING (sender_id = auth.uid() OR recipient_id = auth.uid())
  WITH CHECK (
    (recipient_id = auth.uid() AND status IN ('accepted', 'declined', 'expired'))
    OR (sender_id = auth.uid() AND status = 'cancelled')
  );

-- Matches & Participants (read-only to authenticated participants; writes exclusively service_role)
CREATE POLICY matches_select_participant ON public.matches
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.match_participants mp
      WHERE mp.match_id = matches.id AND mp.user_id = auth.uid()
    )
  );

CREATE POLICY match_participants_select_visible ON public.match_participants
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.match_participants self_mp
      WHERE self_mp.match_id = match_participants.match_id AND self_mp.user_id = auth.uid()
    )
  );

-- Achievements (read own or non-blocked unlocked)
CREATE POLICY achievements_select_visible ON public.player_achievements
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (unlocked_at IS NOT NULL AND NOT public.is_blocked_between(auth.uid(), user_id))
  );

-- Daily Missions & Progress
CREATE POLICY daily_missions_select_all ON public.daily_missions
  FOR SELECT TO authenticated
  USING (true);

CREATE POLICY daily_progress_select_own ON public.player_daily_progress
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY daily_streaks_select_own ON public.player_daily_streaks
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Leaderboard (respects player privacy_public_leaderboard & block list)
CREATE POLICY leaderboard_select_privacy ON public.leaderboard_entries
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR (
      NOT public.is_blocked_between(auth.uid(), user_id)
      AND (
        EXISTS (
          SELECT 1 FROM public.profiles p
          WHERE p.id = leaderboard_entries.user_id
            AND p.deleted_at IS NULL
            AND p.privacy_public_leaderboard = true
        )
        OR EXISTS (
          SELECT 1 FROM public.friendships f
          WHERE f.status = 'accepted'
            AND ((f.requester_id = auth.uid() AND f.addressee_id = leaderboard_entries.user_id)
              OR (f.addressee_id = auth.uid() AND f.requester_id = leaderboard_entries.user_id))
        )
      )
    )
  );
