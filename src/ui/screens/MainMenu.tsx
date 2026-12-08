import React, { useEffect } from 'react';
import {
  AvatarFrameId,
  BOAT_CATALOG,
  GameMode,
  Language,
  MAP_CATALOG,
  NET_CATALOG,
  SaveData,
} from '../../types/game';
import { OnlineSnapshot } from '../../online/OnlineStore';
import { MODE_LABELS, STRINGS, WEATHER_LABELS } from '../../i18n/strings';
import {
  AnchorIconSVG,
  BookIconSVG,
  CoinIconSVG,
  DuckIconSVG,
  GameLogoSVG,
  MusicIconSVG,
  PlayIconSVG,
  SettingsIconSVG,
  SoundIconSVG,
  StarIconSVG,
  TrophyIconSVG,
} from '../components/GameIcons';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { CircleIconButton, GlossyButton, HudPill } from '../components/SpriteButton';
import { xpNeededForLevel } from './ProfileModal';

interface MainMenuProps {
  saveData: SaveData;
  mode: GameMode;
  online: OnlineSnapshot;
  onSelectMode: (mode: GameMode) => void;
  onPlay: () => void;
  onOpenLobby: () => void;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  onOpenFriends: () => void;
  onOpenAchievements: () => void;
  onOpenDailies: () => void;
  onOpenWorlds: () => void;
  onOpenGarage: () => void;
  onOpenSettings: () => void;
  onOpenCollection: () => void;
  onOpenLeaderboard: () => void;
  onOpenGuide: () => void;
  onToggleLanguage: (lang: Language) => void;
  onToggleSound: () => void;
  onToggleMusic: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  mode,
  online,
  onSelectMode,
  onPlay,
  onOpenLobby,
  onOpenAuth,
  onOpenProfile,
  onOpenFriends,
  onOpenAchievements,
  onOpenDailies,
  onOpenWorlds,
  onOpenGarage,
  onOpenSettings,
  onOpenCollection,
  onOpenLeaderboard,
  onOpenGuide,
  onToggleLanguage,
  onToggleSound,
  onToggleMusic,
}) => {
  const lang = saveData.settings.language;
  const s = STRINGS[lang];

  const mapInfo = MAP_CATALOG.find((m) => m.id === saveData.selectedMap) ?? MAP_CATALOG[0];
  const boatInfo = BOAT_CATALOG.find((b) => b.id === saveData.equippedBoat) ?? BOAT_CATALOG[0];
  const netInfo = NET_CATALOG.find((n) => n.id === saveData.equippedNet) ?? NET_CATALOG[0];

  const sfxMuted = saveData.settings.sfxMuted || saveData.settings.sfxVolume <= 0.01;
  const musicMuted = saveData.settings.musicMuted || saveData.settings.musicVolume <= 0.01;

  const prof = online.profile;
  const level = prof?.level ?? 1;
  const xp = prof?.xp ?? 0;
  const xpNeed = xpNeededForLevel(level);
  const xpPct = Math.min(100, Math.round((xp / xpNeed) * 100));
  const pendingInvitesCount = online.incomingRequests.length + online.roomInvites.length;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'm' || e.key === 'M') onOpenLobby();
      else if (e.key === 'f' || e.key === 'F') onOpenFriends();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onOpenLobby, onOpenFriends]);

  const navBtnStyle: React.CSSProperties = {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    padding: '8px 11px',
    borderRadius: 13,
    border: '2px solid rgba(255,255,255,0.45)',
    background: 'rgba(13, 47, 74, 0.72)',
    color: '#f0f9ff',
    fontFamily: 'var(--font-display)',
    fontWeight: 700,
    fontSize: 13.5,
    cursor: 'pointer',
    textAlign: 'left',
  };

  return (
    <div
      data-ui-profile="pc"
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        justifyContent: 'center',
        padding: '14px 18px',
        background: 'radial-gradient(circle at 50% 42%, rgba(255,255,255,0.02) 0%, rgba(11, 44, 72, 0.28) 100%)',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: 1380,
          display: 'grid',
          gridTemplateColumns: '216px minmax(0, 1fr) 248px',
          gap: 16,
          alignItems: 'stretch',
          minHeight: 0,
        }}
      >
        {/* LEFT SIDEBAR NAVIGATION */}
        <aside
          className="ui-interactive"
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 8,
            padding: 10,
            borderRadius: 22,
            background: 'rgba(10, 36, 62, 0.54)',
            backdropFilter: 'blur(8px)',
            border: '2px solid rgba(255, 255, 255, 0.36)',
            minHeight: 0,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto' }} className="lake-scroll">
            <button type="button" onClick={onOpenWorlds} style={navBtnStyle}>
              <StarIconSVG size={19} /> <span>{s.worldMapBtn}</span>
            </button>
            <button type="button" onClick={onOpenGarage} style={navBtnStyle}>
              <AnchorIconSVG size={19} /> <span>{s.garageBtn}</span>
            </button>
            <button type="button" onClick={onOpenAchievements} style={navBtnStyle}>
              <span>🏅</span> <span>{s.navRank === 'Ranks' ? 'Achievements' : 'Thành Tích'}</span>
            </button>
            <button type="button" onClick={onOpenDailies} style={navBtnStyle}>
              <span>📅</span> <span>{lang === 'vi' ? 'Nhiệm Vụ Ngày' : 'Daily Missions'}</span>
            </button>
            <button type="button" onClick={onOpenLeaderboard} style={navBtnStyle}>
              <TrophyIconSVG size={19} /> <span>{s.leaderboard}</span>
            </button>
            <button type="button" onClick={onOpenCollection} style={navBtnStyle}>
              <DuckIconSVG size={20} /> <span>{s.collection}</span>
            </button>
            <button type="button" onClick={onOpenGuide} style={navBtnStyle}>
              <BookIconSVG size={19} /> <span>{s.guide}</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingTop: 4 }}>
            <CircleIconButton icon={<SettingsIconSVG size={21} />} size={38} onClick={onOpenSettings} title={s.settings} />
            <CircleIconButton icon={<SoundIconSVG size={20} muted={sfxMuted} />} size={38} onClick={onToggleSound} title={s.sfxVolume} muted={sfxMuted} />
            <CircleIconButton icon={<MusicIconSVG size={20} muted={musicMuted} />} size={38} onClick={onToggleMusic} title={s.musicVolume} muted={musicMuted} />
            <button
              type="button"
              onClick={() => onToggleLanguage(lang === 'vi' ? 'en' : 'vi')}
              className="hud-pill ui-interactive"
              style={{ cursor: 'pointer', padding: '0 10px', height: 38, fontSize: 12.5 }}
            >
              {lang === 'vi' ? 'VI' : 'EN'}
            </button>
          </div>
        </aside>

        {/* CENTER HERO & MODE STAGE */}
        <main
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            minWidth: 0,
            padding: '4px 0',
          }}
        >
          {/* Top Economy Row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <HudPill icon={<CoinIconSVG size={24} />} value={prof ? Math.max(prof.coins, saveData.coins) : saveData.coins} minWidth={108} textColor="#fff7c2" />
            <HudPill icon={<StarIconSVG size={24} />} value={prof ? Math.max(prof.high_score, saveData.highScore) : saveData.highScore} minWidth={112} />
          </div>

          {/* Center Logo + Setup + CTAs */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 11, width: '100%' }}>
            <div className="anim-float">
              <GameLogoSVG language={lang} width={310} />
            </div>

            <div
              className="ui-interactive"
              onClick={onOpenWorlds}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 9,
                flexWrap: 'wrap',
                justifyContent: 'center',
                padding: '5px 14px',
                borderRadius: 999,
                background: 'rgba(13, 47, 74, 0.72)',
                border: '2px solid rgba(255, 255, 255, 0.62)',
                color: '#f0f9ff',
                fontSize: 12.5,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              <span>🗺️ {mapInfo.name[lang]}</span>
              <span>• {WEATHER_LABELS[saveData.selectedWeather].icon}</span>
              <span>• ⛵ {boatInfo.name[lang]}</span>
              <span>• 🥅 {netInfo.name[lang]}</span>
            </div>

            <div
              className="ui-interactive"
              style={{
                display: 'flex',
                gap: 4,
                flexWrap: 'wrap',
                justifyContent: 'center',
                padding: 4,
                borderRadius: 999,
                background: 'rgba(13, 47, 74, 0.66)',
                border: '2px solid rgba(255, 255, 255, 0.55)',
              }}
            >
              {(['classic', 'time_attack', 'rare_hunt', 'dock_delivery', 'daily_challenge'] as GameMode[]).map((m) => {
                const active = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onSelectMode(m)}
                    style={{
                      border: 'none',
                      borderRadius: 999,
                      padding: '5px 11px',
                      cursor: 'pointer',
                      fontFamily: 'var(--font-display)',
                      fontWeight: 700,
                      fontSize: 12,
                      background: active ? 'linear-gradient(180deg, #ffe24a 0%, #f59a0c 100%)' : 'transparent',
                      color: active ? '#5c2a06' : '#e0f2fe',
                    }}
                  >
                    {MODE_LABELS[m][lang]}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
              <GlossyButton
                color="yellow"
                label={s.playNow}
                icon={<PlayIconSVG size={22} />}
                width={216}
                height={56}
                fontSize={20}
                onClick={onPlay}
                className="anim-pulse-soft"
              />
              <GlossyButton
                color="green"
                label={s.onlinePlayBtn}
                icon={<span style={{ fontSize: 20 }}>🏁</span>}
                width={216}
                height={56}
                fontSize={18}
                onClick={onOpenLobby}
              />
            </div>
          </div>

          {/* Footer Shortcuts + Author */}
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 10, fontSize: 11.5, fontWeight: 800, color: '#ffffff', textShadow: '0 1.5px 4px rgba(9, 32, 54, 0.8)' }}>
            <span>WASD • Space: {s.catchBtn} • E: {s.dockBtn} • M: Online • F: {s.friendsTab}</span>
            <span style={{ padding: '2px 10px', borderRadius: 999, background: 'rgba(11, 41, 68, 0.72)', border: '1.5px solid rgba(255, 255, 255, 0.45)', color: '#ffe24a' }}>
              {s.authorLabel}: {s.authorName}
            </span>
          </div>
        </main>

        {/* RIGHT PROFILE, DAILIES & FRIENDS PANEL */}
        <aside
          className="ui-interactive"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            padding: 10,
            borderRadius: 22,
            background: 'rgba(10, 36, 62, 0.56)',
            backdropFilter: 'blur(8px)',
            border: '2px solid rgba(255, 255, 255, 0.36)',
            minHeight: 0,
          }}
        >
          {/* Profile Card */}
          <div
            onClick={prof ? onOpenProfile : onOpenAuth}
            style={{
              padding: 10,
              borderRadius: 16,
              background: 'rgba(255, 253, 245, 0.94)',
              border: '2.5px solid #8c5224',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <PlayerAvatar
                avatarId={prof?.avatar_id || saveData.avatarId}
                avatarUrl={prof?.avatar_url}
                frameId={(prof?.avatar_frame || saveData.avatarFrame) as AvatarFrameId}
                size={44}
                onlineStatus={prof ? prof.status_activity : 'offline'}
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13.5, color: '#462712', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {prof ? prof.display_name : s.guestLabel}
                </div>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#785a3a' }}>
                  {prof ? `@${prof.username} • ${s.levelLabel}.${level}` : online.configured ? s.signInBtn : 'Offline'}
                </div>
              </div>
            </div>
            <div style={{ height: 7, borderRadius: 999, background: '#e2d5bc', overflow: 'hidden' }}>
              <div style={{ width: `${xpPct}%`, height: '100%', background: 'linear-gradient(90deg, #38bdf8, #22c55e)' }} />
            </div>
          </div>

          {/* Daily Mission Mini Card */}
          <button
            type="button"
            onClick={onOpenDailies}
            style={{
              padding: '9px 11px',
              borderRadius: 14,
              border: '2px solid rgba(255,255,255,0.48)',
              background: 'rgba(14, 74, 110, 0.8)',
              color: '#ffffff',
              textAlign: 'left',
              cursor: 'pointer',
            }}
          >
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 12.5, color: '#fde047' }}>
              📅 {lang === 'vi' ? 'Nhiệm Vụ Ngày (UTC)' : 'Daily Missions'}
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#e0f2fe', marginTop: 2 }}>
              {prof
                ? `${online.dailies.filter((d) => d.completed).length}/${online.dailies.length || 3} ${lang === 'vi' ? 'hoàn thành' : 'completed'}`
                : lang === 'vi'
                ? 'Thử thách ngày luôn sẵn sàng!'
                : 'Solo daily run ready!'}
            </div>
          </button>

          {/* Friends Quick Panel */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              padding: 10,
              borderRadius: 16,
              background: 'rgba(13, 47, 74, 0.74)',
              border: '2px solid rgba(255,255,255,0.38)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
              color: '#ffffff',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13 }}>
                👥 {s.friendsTab} ({online.friends.length})
              </span>
              <button
                type="button"
                onClick={onOpenFriends}
                style={{
                  padding: '2px 8px',
                  borderRadius: 999,
                  border: '1px solid #fde047',
                  background: pendingInvitesCount > 0 ? '#ef4444' : '#0284c7',
                  color: '#ffffff',
                  fontSize: 10.5,
                  fontWeight: 800,
                  cursor: 'pointer',
                }}
              >
                {pendingInvitesCount > 0 ? `+${pendingInvitesCount}` : s.addFriendBtn}
              </button>
            </div>

            <div className="lake-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 5 }}>
              {!prof ? (
                <div style={{ fontSize: 11.5, color: '#bae6fd', paddingTop: 6 }}>
                  {online.configured
                    ? lang === 'vi'
                      ? 'Đăng nhập để kết bạn và mời vào phòng.'
                      : 'Sign in to add friends & invite.'
                    : s.offlineModeBanner}
                </div>
              ) : online.friends.length === 0 ? (
                <div style={{ fontSize: 11.5, color: '#bae6fd', paddingTop: 6 }}>
                  {lang === 'vi' ? 'Chưa có bạn online — bấm Kết Bạn!' : 'No friends yet — add one!'}
                </div>
              ) : (
                online.friends.map((f) => (
                  <div key={f.friendshipId} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, padding: '4px 6px', borderRadius: 10, background: 'rgba(255,255,255,0.08)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                      <PlayerAvatar avatarId={f.profile.avatar_id} frameId={f.profile.avatar_frame} size={28} onlineStatus={f.profile.status_activity} />
                      <span style={{ fontSize: 11.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {f.profile.display_name}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
