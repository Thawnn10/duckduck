import React, { useState } from 'react';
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
  CoinIconSVG,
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
import { ResponsiveViewport } from '../ResponsiveUIManager';

interface MobileMainMenuProps {
  saveData: SaveData;
  mode: GameMode;
  online: OnlineSnapshot;
  viewport: ResponsiveViewport;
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

const QuickNavTile: React.FC<{
  icon: React.ReactNode;
  label: string;
  gradient: string;
  shadowColor: string;
  onClick: () => void;
  compact?: boolean;
}> = ({ icon, label, gradient, shadowColor, onClick, compact = false }) => (
  <button
    type="button"
    onClick={onClick}
    className="ui-interactive"
    style={{
      flex: 1,
      minWidth: 0,
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: compact ? 2 : 3,
      padding: compact ? '5px 3px' : '7px 5px',
      borderRadius: compact ? 12 : 14,
      border: '2px solid #ffffff',
      background: gradient,
      boxShadow: `0 3px 0 ${shadowColor}, 0 5px 12px rgba(10, 36, 66, 0.3)`,
      color: '#ffffff',
      fontFamily: 'var(--font-display)',
      fontWeight: 700,
      fontSize: compact ? 9.5 : 11,
      lineHeight: 1.1,
      textShadow: '0 1.5px 0 rgba(0, 0, 0, 0.4)',
      cursor: 'pointer',
      touchAction: 'manipulation',
    }}
  >
    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{icon}</span>
    <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%', display: 'block' }}>{label}</span>
  </button>
);

export const MobileMainMenu: React.FC<MobileMainMenuProps> = ({
  saveData,
  mode,
  online,
  viewport,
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
  const [friendsDrawerOpen, setFriendsDrawerOpen] = useState(false);

  const lang = saveData.settings.language;
  const s = STRINGS[lang];
  const mapInfo = MAP_CATALOG.find((m) => m.id === saveData.selectedMap) ?? MAP_CATALOG[0];
  const boatInfo = BOAT_CATALOG.find((b) => b.id === saveData.equippedBoat) ?? BOAT_CATALOG[0];
  const netInfo = NET_CATALOG.find((n) => n.id === saveData.equippedNet) ?? NET_CATALOG[0];

  const sfxMuted = saveData.settings.sfxMuted || saveData.settings.sfxVolume <= 0.01;
  const musicMuted = saveData.settings.musicMuted || saveData.settings.musicVolume <= 0.01;
  const isLarge = viewport.isLargeMobile;
  const isCompact = !isLarge;
  const modes: GameMode[] = ['classic', 'time_attack', 'rare_hunt', 'storm_challenge', 'dock_delivery', 'daily_challenge'];
  const prof = online.profile;
  const pendingCount = online.incomingRequests.length + online.roomInvites.length;

  const iconSize = isLarge ? 40 : 34;
  const TopUtilityBar = (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, width: '100%', minWidth: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
        <button
          type="button"
          className="ui-interactive"
          onClick={prof ? onOpenProfile : onOpenAuth}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 6,
            padding: '3px 9px 3px 4px',
            borderRadius: 999,
            border: '2px solid rgba(255,255,255,0.82)',
            background: 'rgba(13, 47, 74, 0.84)',
            color: '#ffffff',
            cursor: 'pointer',
            minWidth: 0,
            maxWidth: isCompact ? 154 : 210,
          }}
        >
          <PlayerAvatar
            avatarId={prof?.avatar_id || saveData.avatarId}
            avatarUrl={prof?.avatar_url}
            frameId={(prof?.avatar_frame || saveData.avatarFrame) as AvatarFrameId}
            size={isCompact ? 28 : 34}
            onlineStatus={prof ? prof.status_activity : 'offline'}
          />
          <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: isCompact ? 11 : 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {prof ? `${prof.display_name} • Lv.${prof.level}` : online.configured ? s.signInBtn : 'Guest'}
          </span>
        </button>

        <CircleIconButton icon={<SettingsIconSVG size={isLarge ? 20 : 17} />} size={iconSize} onClick={onOpenSettings} title={s.settings} />
        <CircleIconButton icon={<SoundIconSVG size={isLarge ? 19 : 16} muted={sfxMuted} />} size={iconSize} onClick={onToggleSound} title={s.sfxVolume} muted={sfxMuted} />
        <CircleIconButton icon={<MusicIconSVG size={isLarge ? 19 : 16} muted={musicMuted} />} size={iconSize} onClick={onToggleMusic} title={s.musicVolume} muted={musicMuted} />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
        <HudPill compact={isCompact} icon={<CoinIconSVG size={isLarge ? 22 : 18} />} value={prof ? Math.max(prof.coins, saveData.coins) : saveData.coins} minWidth={isLarge ? 92 : 68} textColor="#fff7c2" />
        <HudPill compact={isCompact} icon={<StarIconSVG size={isLarge ? 22 : 18} />} value={prof ? Math.max(prof.high_score, saveData.highScore) : saveData.highScore} minWidth={isLarge ? 92 : 68} />
        <button
          type="button"
          onClick={() => onToggleLanguage(lang === 'vi' ? 'en' : 'vi')}
          className={`hud-pill ui-interactive ${isCompact ? 'hud-pill--compact' : ''}`}
          style={{ cursor: 'pointer', padding: isCompact ? '0 8px' : '0 11px', minWidth: isCompact ? 42 : 54, fontSize: isCompact ? 11 : 13, flexShrink: 0 }}
        >
          <span>{lang === 'vi' ? 'VI' : 'EN'}</span>
        </button>
      </div>
    </div>
  );

  const ModeStrip = (
    <div
      className="ui-interactive"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: isLarge ? 4 : 3,
        maxWidth: '100%',
        width: '100%',
        padding: isLarge ? 4 : 3,
        borderRadius: 16,
        background: 'rgba(13, 47, 74, 0.7)',
        border: '2px solid rgba(255, 255, 255, 0.58)',
      }}
    >
      {modes.map((m) => {
        const active = mode === m;
        return (
          <button
            key={m}
            type="button"
            onClick={() => onSelectMode(m)}
            style={{
              border: 'none',
              borderRadius: 999,
              padding: isLarge ? '5px 12px' : '3px 8px',
              cursor: 'pointer',
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: isLarge ? 12.5 : 10.5,
              background: active ? 'linear-gradient(180deg, #ffe24a 0%, #f59a0c 100%)' : 'transparent',
              color: active ? '#5c2a06' : '#e0f2fe',
              whiteSpace: 'nowrap',
            }}
          >
            {MODE_LABELS[m][lang]}
          </button>
        );
      })}
    </div>
  );

  const QuickDock = (
    <div style={{ display: 'flex', gap: isLarge ? 7 : 4, width: '100%', minWidth: 0 }}>
      <QuickNavTile compact={isCompact} icon={<StarIconSVG size={isLarge ? 18 : 15} />} label={s.navWorlds} gradient="linear-gradient(180deg, #6ee85a 0%, #229e37 100%)" shadowColor="#126b22" onClick={onOpenWorlds} />
      <QuickNavTile compact={isCompact} icon={<AnchorIconSVG size={isLarge ? 18 : 15} />} label={s.navGarage} gradient="linear-gradient(180deg, #4ec6ff 0%, #166bd6 100%)" shadowColor="#0e4699" onClick={onOpenGarage} />
      <QuickNavTile compact={isCompact} icon={<span style={{ fontSize: isLarge ? 16 : 13 }}>📅</span>} label={lang === 'vi' ? 'Ngày' : 'Daily'} gradient="linear-gradient(180deg, #4ec6ff 0%, #166bd6 100%)" shadowColor="#0e4699" onClick={onOpenDailies} />
      <QuickNavTile compact={isCompact} icon={<span style={{ fontSize: isLarge ? 16 : 13 }}>🏅</span>} label={lang === 'vi' ? 'Thành Tựu' : 'Badges'} gradient="linear-gradient(180deg, #4ec6ff 0%, #166bd6 100%)" shadowColor="#0e4699" onClick={onOpenAchievements} />
      <QuickNavTile compact={isCompact} icon={<TrophyIconSVG size={isLarge ? 18 : 15} />} label={s.navRank} gradient="linear-gradient(180deg, #c278ff 0%, #7c2dd8 100%)" shadowColor="#4f1696" onClick={onOpenLeaderboard} />
    </div>
  );

  const logoWidth = isLarge
    ? Math.min(290, Math.round(viewport.width * 0.3))
    : Math.min(185, Math.round(viewport.width * 0.25), Math.round(viewport.height * 0.44));

  return (
    <div
      data-ui-profile={viewport.isPortrait ? 'mobile-portrait' : 'mobile-landscape'}
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding:
          'max(7px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(7px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left))',
        background: 'radial-gradient(circle at 50% 35%, rgba(255,255,255,0.02) 0%, rgba(11, 44, 72, 0.26) 100%)',
        overflow: 'hidden',
      }}
    >
      {TopUtilityBar}

      {viewport.isPortrait ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, width: '100%' }}>
          <GameLogoSVG language={lang} width={Math.min(240, viewport.width - 64)} />
          {ModeStrip}
          <GlossyButton color="yellow" label={s.playNow} icon={<PlayIconSVG size={20} />} width="min(260px, 86vw)" height={50} fontSize={19} onClick={onPlay} />
          <GlossyButton color="green" label={s.onlinePlayBtn} icon={<span>🏁</span>} width="min(260px, 86vw)" height={46} fontSize={16} onClick={onOpenLobby} />
          {QuickDock}
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 0.85fr) minmax(0, 1.25fr)',
            gap: isLarge ? 16 : 10,
            alignItems: 'center',
            width: '100%',
            maxWidth: isLarge ? 920 : 780,
            paddingRight: isLarge ? 0 : 28,
            margin: '0 auto',
            minHeight: 0,
          }}
        >
          {/* Left Column */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: isLarge ? 8 : 5, minWidth: 0 }}>
            <div className="anim-float">
              <GameLogoSVG language={lang} width={logoWidth} />
            </div>
            <button
              type="button"
              className="ui-interactive"
              onClick={onOpenWorlds}
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 1,
                maxWidth: '100%',
                padding: isLarge ? '6px 12px' : '4px 9px',
                borderRadius: 12,
                background: 'rgba(13, 47, 74, 0.72)',
                border: '1.5px solid rgba(255, 255, 255, 0.6)',
                color: '#f0f9ff',
                fontSize: isLarge ? 11.5 : 10,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>
                🗺️ {mapInfo.name[lang]} • {WEATHER_LABELS[saveData.selectedWeather].icon}
              </span>
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%', color: '#bae6fd' }}>
                ⛵ {boatInfo.name[lang]} • 🥅 {netInfo.name[lang]}
              </span>
            </button>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button type="button" className="ui-interactive" onClick={onOpenCollection} style={{ padding: '2px 9px', borderRadius: 999, border: '1.5px solid rgba(255,255,255,0.55)', background: 'rgba(11, 41, 68, 0.72)', color: '#e0f2fe', fontSize: 10.5, fontWeight: 800, cursor: 'pointer' }}>
                🦆 {s.collection}
              </button>
              <button type="button" className="ui-interactive" onClick={onOpenGuide} style={{ padding: '2px 9px', borderRadius: 999, border: '1.5px solid rgba(255,255,255,0.55)', background: 'rgba(11, 41, 68, 0.72)', color: '#ffe24a', fontSize: 10.5, fontWeight: 800, cursor: 'pointer' }}>
                📖 {s.guide}
              </button>
            </div>
          </div>

          {/* Right Column */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: isLarge ? 9 : 6, minWidth: 0 }}>
            {ModeStrip}
            <div style={{ display: 'flex', gap: 8, width: '100%' }}>
              <GlossyButton color="yellow" label={s.playNow} icon={<PlayIconSVG size={isLarge ? 20 : 17} />} width="100%" height={isLarge ? 52 : 44} fontSize={isLarge ? 18 : 15} onClick={onPlay} className="anim-pulse-soft" />
              <GlossyButton color="green" label={s.onlinePlayBtn} icon={<span>🏁</span>} width="100%" height={isLarge ? 52 : 44} fontSize={isLarge ? 16 : 13.5} onClick={onOpenLobby} />
            </div>
            {QuickDock}
          </div>
        </div>
      )}

      <div style={{ textAlign: 'center', fontSize: isLarge ? 11 : 9.5, fontWeight: 800, color: 'rgba(255,255,255,0.9)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
        {s.authorLabel}: {s.authorName} • {MODE_LABELS[mode][lang]}
      </div>

      {/* Collapsible Side Friends Drawer Tab (Right Edge, never covers Play button) */}
      <button
        type="button"
        className="ui-interactive"
        onClick={() => setFriendsDrawerOpen((v) => !v)}
        aria-label={s.friendsTitle}
        style={{
          position: 'absolute',
          right: 0,
          top: '50%',
          transform: 'translateY(-50%)',
          padding: '8px 7px',
          borderRadius: '14px 0 0 14px',
          border: '2px solid #ffffff',
          borderRight: 'none',
          background: 'linear-gradient(180deg, #38bdf8 0%, #0284c7 100%)',
          color: '#ffffff',
          fontWeight: 800,
          fontSize: 12,
          cursor: 'pointer',
          boxShadow: '-4px 4px 12px rgba(8, 28, 48, 0.35)',
          zIndex: 25,
        }}
      >
        👥{pendingCount > 0 ? ` ${pendingCount}` : ''}
      </button>

      {friendsDrawerOpen && (
        <div
          className="ui-interactive anim-pop-in"
          style={{
            position: 'absolute',
            right: 8,
            top: 52,
            bottom: 32,
            width: 236,
            borderRadius: 18,
            background: 'rgba(11, 35, 58, 0.92)',
            backdropFilter: 'blur(8px)',
            border: '2px solid rgba(255,255,255,0.6)',
            padding: 10,
            display: 'flex',
            flexDirection: 'column',
            gap: 8,
            color: '#ffffff',
            zIndex: 35,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13.5 }}>👥 {s.friendsTab}</span>
            <button type="button" onClick={() => setFriendsDrawerOpen(false)} style={{ border: 'none', background: 'transparent', color: '#ffffff', fontWeight: 800, cursor: 'pointer' }}>✕</button>
          </div>
          <div className="lake-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
            {online.friends.length === 0 ? (
              <div style={{ fontSize: 11.5, color: '#bae6fd' }}>{prof ? (lang === 'vi' ? 'Chưa có bạn bè.' : 'No friends yet.') : s.offlineModeBanner}</div>
            ) : (
              online.friends.map((f) => (
                <div key={f.friendshipId} style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '5px 6px', borderRadius: 10, background: 'rgba(255,255,255,0.08)' }}>
                  <PlayerAvatar avatarId={f.profile.avatar_id} frameId={f.profile.avatar_frame} size={30} onlineStatus={f.profile.status_activity} />
                  <span style={{ fontSize: 11.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.profile.display_name}</span>
                </div>
              ))
            )}
          </div>
          <GlossyButton color="blue" label={s.friendsTitle} width="100%" height={34} fontSize={11.5} onClick={() => { setFriendsDrawerOpen(false); onOpenFriends(); }} />
        </div>
      )}
    </div>
  );
};
