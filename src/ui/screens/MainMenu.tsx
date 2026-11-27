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
import { useResponsiveUI } from '../ResponsiveUIManager';

interface MainMenuProps {
  saveData: SaveData;
  mode: GameMode;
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

export const MainMenu: React.FC<MainMenuProps> = ({
  saveData,
  mode,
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
  const vp = useResponsiveUI();

  const mapInfo = MAP_CATALOG.find((m) => m.id === saveData.selectedMap) ?? MAP_CATALOG[0];
  const boatInfo = BOAT_CATALOG.find((b) => b.id === saveData.equippedBoat) ?? BOAT_CATALOG[0];
  const netInfo = NET_CATALOG.find((n) => n.id === saveData.equippedNet) ?? NET_CATALOG[0];

  const sfxMuted = saveData.settings.sfxMuted || saveData.settings.sfxVolume <= 0.01;
  const musicMuted = saveData.settings.musicMuted || saveData.settings.musicVolume <= 0.01;
  const btnW = 204;
  const btnH = 48;

  return (
    <div
      data-ui-profile="pc"
      style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding:
          'max(12px, env(safe-area-inset-top)) max(16px, env(safe-area-inset-right)) max(14px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left))',
        background:
          'radial-gradient(circle at 50% 35%, rgba(255,255,255,0.02) 0%, rgba(11, 44, 72, 0.24) 100%)',
      }}
    >
      {/* Top Bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <CircleIconButton
            icon={<SettingsIconSVG size={24} />}
            size={44}
            onClick={onOpenSettings}
            title={s.settings}
          />
          <CircleIconButton
            icon={<SoundIconSVG size={23} muted={sfxMuted} />}
            size={44}
            onClick={onToggleSound}
            title={s.sfxVolume}
            muted={sfxMuted}
          />
          <CircleIconButton
            icon={<MusicIconSVG size={23} muted={musicMuted} />}
            size={44}
            onClick={onToggleMusic}
            title={s.musicVolume}
            muted={musicMuted}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <HudPill icon={<CoinIconSVG size={26} />} value={saveData.coins} minWidth={106} textColor="#fff7c2" />
          <HudPill icon={<StarIconSVG size={26} />} value={saveData.highScore} minWidth={110} />
          <button
            type="button"
            onClick={() => onToggleLanguage(lang === 'vi' ? 'en' : 'vi')}
            className="hud-pill ui-interactive"
            style={{ cursor: 'pointer', padding: '0 12px', minWidth: 86, fontSize: 14 }}
          >
            <span>🌐</span>
            <span>{lang === 'vi' ? 'VI/EN' : 'EN/VI'}</span>
          </button>
        </div>
      </div>

      {/* Center Logo & Controls */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: vp.isCompact ? 7 : 10,
          marginTop: vp.isCompact ? -4 : -10,
        }}
      >
        <div className="anim-float" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <GameLogoSVG language={lang} width={vp.isCompact ? 245 : 340} />
        </div>

        {/* Active Setup Summary Strip */}
        <div
          className="ui-interactive"
          onClick={onOpenWorlds}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            flexWrap: 'wrap',
            justifyContent: 'center',
            padding: '5px 14px',
            borderRadius: 999,
            background: 'rgba(13, 47, 74, 0.7)',
            border: '2px solid rgba(255, 255, 255, 0.62)',
            color: '#f0f9ff',
            fontSize: 12.5,
            fontWeight: 800,
            cursor: 'pointer',
          }}
        >
          <span>🗺️ {mapInfo.name[lang]}</span>
          <span>• {WEATHER_LABELS[saveData.selectedWeather].icon}</span>
          <span>• ⛵ {boatInfo.name[lang]} ({boatInfo.capacity})</span>
          <span>• 🥅 {netInfo.name[lang]}</span>
        </div>

        {/* Mode Quick Selector */}
        <div
          className="ui-interactive"
          style={{
            display: 'flex',
            gap: 4,
            flexWrap: 'wrap',
            justifyContent: 'center',
            padding: 4,
            borderRadius: 999,
            background: 'rgba(13, 47, 74, 0.64)',
            border: '2px solid rgba(255, 255, 255, 0.55)',
          }}
        >
          {(['classic', 'time_attack', 'rare_hunt', 'dock_delivery', 'daily_challenge'] as GameMode[]).map(
            (m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  onClick={() => onSelectMode(m)}
                  style={{
                    border: 'none',
                    borderRadius: 999,
                    padding: '5px 12px',
                    cursor: 'pointer',
                    fontFamily: 'var(--font-display)',
                    fontWeight: 700,
                    fontSize: 12.5,
                    background: active ? 'linear-gradient(180deg, #ffe24a 0%, #f59a0c 100%)' : 'transparent',
                    color: active ? '#5c2a06' : '#e0f2fe',
                  }}
                >
                  {MODE_LABELS[m][lang]}
                </button>
              );
            },
          )}
        </div>

        {/* Main Button Stack */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 9 }}>
          <GlossyButton
            color="yellow"
            label={s.playNow}
            icon={<PlayIconSVG size={24} />}
            width={vp.isCompact ? 228 : 260}
            height={vp.isCompact ? 54 : 60}
            fontSize={vp.isCompact ? 20 : 23}
            onClick={onPlay}
            className="anim-pulse-soft"
          />

          <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', justifyContent: 'center' }}>
            <GlossyButton
              color="green"
              label={s.worldMapBtn}
              icon={<StarIconSVG size={20} />}
              width={btnW}
              height={btnH}
              fontSize={vp.isCompact ? 14 : 15.5}
              onClick={onOpenWorlds}
            />
            <GlossyButton
              color="blue"
              label={s.garageBtn}
              icon={<AnchorIconSVG size={20} />}
              width={btnW}
              height={btnH}
              fontSize={vp.isCompact ? 14 : 15.5}
              onClick={onOpenGarage}
            />
          </div>

          <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', justifyContent: 'center' }}>
            <GlossyButton
              color="blue"
              label={s.collection}
              icon={<DuckIconSVG size={22} />}
              width={142}
              height={42}
              fontSize={13.5}
              onClick={onOpenCollection}
            />
            <GlossyButton
              color="blue"
              label={s.leaderboard}
              icon={<TrophyIconSVG size={19} />}
              width={148}
              height={42}
              fontSize={13.5}
              onClick={onOpenLeaderboard}
            />
            <GlossyButton
              color="purple"
              label={s.guide}
              icon={<BookIconSVG size={19} />}
              width={138}
              height={42}
              fontSize={13.5}
              onClick={onOpenGuide}
            />
          </div>
        </div>
      </div>

      {/* Footer Hint + Author Credit */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          textAlign: 'center',
          fontSize: 11.5,
          fontWeight: 800,
          color: 'rgba(255,255,255,0.92)',
          textShadow: '0 1.5px 4px rgba(9, 32, 54, 0.78)',
        }}
      >
        <span>WASD / Arrows • Space: {s.catchBtn} • E: {s.dockBtn} • C: {s.cameraViewLabel}</span>
        <span
          style={{
            padding: '2px 10px',
            borderRadius: 999,
            background: 'rgba(11, 41, 68, 0.68)',
            border: '1.5px solid rgba(255, 255, 255, 0.45)',
            color: '#ffe24a',
          }}
        >
          {s.authorLabel}: {s.authorName}
        </span>
      </div>
    </div>
  );
};
