import React from 'react';
import {
  BOAT_CATALOG,
  GameMode,
  Language,
  MAP_CATALOG,
  NET_CATALOG,
  SaveData,
} from '../../types/game';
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
import { CircleIconButton, GlossyButton, HudPill } from '../components/SpriteButton';
import { ResponsiveViewport } from '../ResponsiveUIManager';

interface MobileMainMenuProps {
  saveData: SaveData;
  mode: GameMode;
  viewport: ResponsiveViewport;
  onSelectMode: (mode: GameMode) => void;
  onPlay: () => void;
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
      borderRadius: compact ? 13 : 15,
      border: '2px solid #ffffff',
      background: gradient,
      boxShadow: `0 3px 0 ${shadowColor}, 0 5px 12px rgba(10, 36, 66, 0.3)`,
      color: '#ffffff',
      fontFamily: 'var(--font-display)',
      fontWeight: 700,
      fontSize: compact ? 10 : 11,
      lineHeight: 1.1,
      textShadow: '0 1.5px 0 rgba(0, 0, 0, 0.4)',
      cursor: 'pointer',
      touchAction: 'manipulation',
    }}
  >
    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      {icon}
    </span>
    <span
      style={{
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        maxWidth: '100%',
        display: 'block',
      }}
    >
      {label}
    </span>
  </button>
);

export const MobileMainMenu: React.FC<MobileMainMenuProps> = ({
  saveData,
  mode,
  viewport,
  onSelectMode,
  onPlay,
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
  const isLarge = viewport.isLargeMobile;
  const isCompact = !isLarge;
  const modes: GameMode[] = ['classic', 'time_attack', 'rare_hunt', 'storm_challenge', 'dock_delivery', 'daily_challenge'];

  const iconSize = isLarge ? 44 : 36;
  const TopUtilityBar = (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 6,
        width: '100%',
        minWidth: 0,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <CircleIconButton
          icon={<SettingsIconSVG size={isLarge ? 22 : 18} />}
          size={iconSize}
          onClick={onOpenSettings}
          title={s.settings}
        />
        <CircleIconButton
          icon={<SoundIconSVG size={isLarge ? 21 : 18} muted={sfxMuted} />}
          size={iconSize}
          onClick={onToggleSound}
          title={s.sfxVolume}
          muted={sfxMuted}
        />
        <CircleIconButton
          icon={<MusicIconSVG size={isLarge ? 21 : 18} muted={musicMuted} />}
          size={iconSize}
          onClick={onToggleMusic}
          title={s.musicVolume}
          muted={musicMuted}
        />
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
        <HudPill
          compact={isCompact}
          icon={<CoinIconSVG size={isLarge ? 24 : 19} />}
          value={saveData.coins}
          minWidth={isLarge ? 102 : 76}
          textColor="#fff7c2"
        />
        <HudPill
          compact={isCompact}
          icon={<StarIconSVG size={isLarge ? 24 : 19} />}
          value={saveData.highScore}
          minWidth={isLarge ? 102 : 76}
        />
        <button
          type="button"
          onClick={() => onToggleLanguage(lang === 'vi' ? 'en' : 'vi')}
          className={`hud-pill ui-interactive ${isCompact ? 'hud-pill--compact' : ''}`}
          style={{
            cursor: 'pointer',
            padding: isCompact ? '0 9px' : '0 12px',
            minWidth: isCompact ? 46 : 62,
            fontSize: isCompact ? 11.5 : 13.5,
            flexShrink: 0,
          }}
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
        gap: 4,
        overflowX: 'auto',
        maxWidth: '100%',
        width: '100%',
        padding: 4,
        borderRadius: 999,
        background: 'rgba(13, 47, 74, 0.7)',
        border: '2px solid rgba(255, 255, 255, 0.58)',
        scrollbarWidth: 'none',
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
              flexShrink: 0,
              border: 'none',
              borderRadius: 999,
              padding: isLarge ? '6px 13px' : '4px 10px',
              cursor: 'pointer',
              fontFamily: 'var(--font-display)',
              fontWeight: 700,
              fontSize: isLarge ? 13 : 11.5,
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

  const SetupChip = (
    <button
      type="button"
      className="ui-interactive"
      onClick={onOpenWorlds}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        maxWidth: '100%',
        padding: isLarge ? '7px 14px' : '5px 11px',
        borderRadius: 14,
        background: 'rgba(13, 47, 74, 0.72)',
        border: '1.5px solid rgba(255, 255, 255, 0.6)',
        color: '#f0f9ff',
        fontSize: isLarge ? 12.5 : 11,
        fontWeight: 800,
        cursor: 'pointer',
        overflow: 'hidden',
      }}
    >
      <span
        style={{
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          maxWidth: '100%',
        }}
      >
        🗺️ {mapInfo.name[lang]} • {WEATHER_LABELS[saveData.selectedWeather].icon} {WEATHER_LABELS[saveData.selectedWeather][lang]}
      </span>
      <span
        style={{
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          maxWidth: '100%',
          color: '#bae6fd',
        }}
      >
        ⛵ {boatInfo.name[lang]} ({boatInfo.capacity}) • 🥅 {netInfo.name[lang]}
      </span>
    </button>
  );

  const AuthorBadge = (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: isLarge ? '4px 12px' : '3px 10px',
        borderRadius: 999,
        background: 'rgba(11, 41, 68, 0.72)',
        border: '1.5px solid rgba(255, 255, 255, 0.5)',
        color: '#fef3c7',
        fontFamily: 'var(--font-display)',
        fontWeight: 700,
        fontSize: isLarge ? 12 : 10.5,
      }}
    >
      <span>✨ {s.authorLabel}:</span>
      <span style={{ color: '#ffe24a' }}>{s.authorName}</span>
    </div>
  );

  const QuickDock = (
    <div style={{ display: 'flex', gap: isLarge ? 8 : 5, width: '100%', minWidth: 0 }}>
      <QuickNavTile
        compact={isCompact}
        icon={<StarIconSVG size={isLarge ? 20 : 17} />}
        label={s.navWorlds}
        gradient="linear-gradient(180deg, #6ee85a 0%, #229e37 100%)"
        shadowColor="#126b22"
        onClick={onOpenWorlds}
      />
      <QuickNavTile
        compact={isCompact}
        icon={<AnchorIconSVG size={isLarge ? 20 : 17} />}
        label={s.navGarage}
        gradient="linear-gradient(180deg, #4ec6ff 0%, #166bd6 100%)"
        shadowColor="#0e4699"
        onClick={onOpenGarage}
      />
      <QuickNavTile
        compact={isCompact}
        icon={<DuckIconSVG size={isLarge ? 21 : 18} />}
        label={s.navCollection}
        gradient="linear-gradient(180deg, #4ec6ff 0%, #166bd6 100%)"
        shadowColor="#0e4699"
        onClick={onOpenCollection}
      />
      <QuickNavTile
        compact={isCompact}
        icon={<TrophyIconSVG size={isLarge ? 20 : 17} />}
        label={s.navRank}
        gradient="linear-gradient(180deg, #4ec6ff 0%, #166bd6 100%)"
        shadowColor="#0e4699"
        onClick={onOpenLeaderboard}
      />
      <QuickNavTile
        compact={isCompact}
        icon={<BookIconSVG size={isLarge ? 20 : 17} />}
        label={s.navGuide}
        gradient="linear-gradient(180deg, #c278ff 0%, #7c2dd8 100%)"
        shadowColor="#4f1696"
        onClick={onOpenGuide}
      />
    </div>
  );

  // Portrait Fallback (still strictly zero-overflow if a browser opens upright)
  if (viewport.isPortrait) {
    return (
      <div
        data-ui-profile="mobile-portrait"
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding:
            'max(10px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left))',
          background:
            'radial-gradient(circle at 50% 35%, rgba(255,255,255,0.02) 0%, rgba(11, 44, 72, 0.28) 100%)',
          overflow: 'hidden',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'center' }}>
          {TopUtilityBar}
          <div
            style={{
              padding: '3px 10px',
              borderRadius: 999,
              background: 'rgba(13, 47, 74, 0.65)',
              color: '#bae6fd',
              fontSize: 11,
              fontWeight: 800,
              whiteSpace: 'nowrap',
            }}
          >
            📱 {s.rotateLandscapeHint}
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 10,
            width: '100%',
            minWidth: 0,
          }}
        >
          <div className="anim-float">
            <GameLogoSVG language={lang} width={Math.min(260, viewport.width - 64)} />
          </div>
          {SetupChip}
          <div style={{ width: 'min(380px, 100%)', display: 'flex' }}>{ModeStrip}</div>
          <GlossyButton
            color="yellow"
            label={s.playNow}
            icon={<PlayIconSVG size={22} />}
            width={Math.min(255, viewport.width - 52)}
            height={54}
            fontSize={21}
            onClick={onPlay}
            className="anim-pulse-soft"
          />
          {AuthorBadge}
        </div>

        <div style={{ width: 'min(440px, 100%)', margin: '0 auto' }}>{QuickDock}</div>
      </div>
    );
  }

  // Unified Landscape-First Mobile UI (scales smoothly from 667x375 phone to 1180x820 tablet)
  const logoWidth = isLarge
    ? Math.min(340, Math.round(viewport.width * 0.34))
    : Math.min(220, Math.round(viewport.width * 0.28), Math.round(viewport.height * 0.5));

  return (
    <div
      data-ui-profile="mobile-landscape"
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding:
          'max(8px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left))',
        background:
          'radial-gradient(circle at 50% 35%, rgba(255,255,255,0.02) 0%, rgba(11, 44, 72, 0.25) 100%)',
        overflow: 'hidden',
      }}
    >
      {TopUtilityBar}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 0.92fr) minmax(0, 1.15fr)',
          gap: isLarge ? 18 : 12,
          alignItems: 'center',
          width: '100%',
          maxWidth: isLarge ? 920 : 780,
          margin: '0 auto',
          minHeight: 0,
        }}
      >
        {/* Left Column: Logo, Setup Summary, Author */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: isLarge ? 10 : 6, minWidth: 0 }}>
          <div className="anim-float">
            <GameLogoSVG language={lang} width={logoWidth} />
          </div>
          {SetupChip}
          {AuthorBadge}
        </div>

        {/* Right Column: Mode Selector + Play CTA + 5-button Quick Dock */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: isLarge ? 11 : 7,
            minWidth: 0,
          }}
        >
          {ModeStrip}
          <GlossyButton
            color="yellow"
            label={s.playNow}
            icon={<PlayIconSVG size={isLarge ? 24 : 20} />}
            width="100%"
            height={isLarge ? 58 : 48}
            fontSize={isLarge ? 22 : 19}
            onClick={onPlay}
            className="anim-pulse-soft"
          />
          {QuickDock}
        </div>
      </div>

      <div
        style={{
          textAlign: 'center',
          fontSize: isLarge ? 11.5 : 10,
          fontWeight: 800,
          color: 'rgba(255,255,255,0.88)',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {MODE_LABELS[mode][lang]} • {lang === 'vi' ? MODE_LABELS[mode].descVi : MODE_LABELS[mode].descEn}
      </div>
    </div>
  );
};
