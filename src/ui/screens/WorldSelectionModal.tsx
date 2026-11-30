import React from 'react';
import {
  GameMode,
  MAP_CATALOG,
  MapId,
  MapInfo,
  SaveData,
  SeasonType,
  TimeOfDay,
  WeatherType,
  WORLD_QUESTS,
} from '../../types/game';
import { MODE_LABELS, SEASON_LABELS, STRINGS, TIME_LABELS, WEATHER_LABELS } from '../../i18n/strings';
import { BackIconSVG, CoinIconSVG, PlayIconSVG, StarIconSVG } from '../components/GameIcons';
import { CircleIconButton, GlossyButton } from '../components/SpriteButton';
import { useResponsiveUI } from '../ResponsiveUIManager';

interface WorldSelectionModalProps {
  saveData: SaveData;
  mode: GameMode;
  onSelectEnvironment: (
    mapId: MapId,
    weather: WeatherType,
    time: TimeOfDay,
    season: SeasonType,
  ) => void;
  onSelectMode: (mode: GameMode) => void;
  onUnlockMap: (mapId: MapId) => void;
  onPlayNow: () => void;
  onClose: () => void;
}

const MapThumbnailSVG: React.FC<{ map: MapInfo; compact?: boolean }> = ({ map, compact = false }) => (
  <svg
    viewBox="0 0 180 86"
    style={{ width: '100%', height: compact ? 58 : 78, borderRadius: 10, display: 'block' }}
  >
    <defs>
      <linearGradient id={`sky_${map.id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={map.palette.sky} />
        <stop offset="100%" stopColor="#ffffff" stopOpacity="0.65" />
      </linearGradient>
      <linearGradient id={`wat_${map.id}`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor={map.palette.waterShallow} />
        <stop offset="100%" stopColor={map.palette.waterDeep} />
      </linearGradient>
    </defs>
    <rect width="180" height="44" fill={`url(#sky_${map.id})`} />
    <rect y="42" width="180" height="44" fill={`url(#wat_${map.id})`} />
    <path d="M0 44 Q42 22 86 44 T180 44 Z" fill={map.palette.foliage} opacity="0.9" />
    <ellipse cx="132" cy="54" rx="28" ry="8" fill={map.palette.foliage} />
    <circle cx="132" cy="40" r="11" fill={map.palette.accent} />
    <circle cx="52" cy="60" r="6" fill="#ffd426" stroke="#78350f" strokeWidth="1.5" />
    <path d="M56 59 L62 60 L56 62 Z" fill="#ff7a1a" />
  </svg>
);

export const WorldSelectionModal: React.FC<WorldSelectionModalProps> = ({
  saveData,
  mode,
  onSelectEnvironment,
  onSelectMode,
  onUnlockMap,
  onPlayNow,
  onClose,
}) => {
  const lang = saveData.settings.language;
  const s = STRINGS[lang];
  const vp = useResponsiveUI(saveData.settings.uiLayout);
  const shortScreen = vp.height < 480;
  const weathers: WeatherType[] = ['sunny', 'cloudy', 'rainy', 'foggy', 'windy', 'stormy'];
  const times: TimeOfDay[] = ['dawn', 'daytime', 'sunset', 'night'];
  const seasons: SeasonType[] = ['spring', 'summer', 'autumn', 'winter'];
  const modes: GameMode[] = [
    'classic',
    'time_attack',
    'rare_hunt',
    'storm_challenge',
    'dock_delivery',
    'daily_challenge',
  ];

  return (
    <div
      className="ui-interactive"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(10, 32, 54, 0.62)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: shortScreen ? 8 : 14,
        zIndex: 45,
      }}
    >
      <div
        className="lake-panel anim-pop-in"
        style={{
          width: 'min(920px, 96vw)',
          maxHeight: 'calc(100dvh - 16px)',
          overflow: 'hidden',
          padding: shortScreen ? '10px 12px 12px' : '16px 18px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: shortScreen ? 8 : 11,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexShrink: 0 }}>
          <div
            className="lake-panel-header"
            style={{
              padding: shortScreen ? '5px 14px' : '7px 18px',
              fontSize: shortScreen ? 15 : 18,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {s.worldSelectTitle}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                padding: '3px 10px',
                borderRadius: 999,
                background: '#fef3c7',
                border: '2px solid #f59e0b',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: shortScreen ? 12.5 : 14,
              }}
            >
              <CoinIconSVG size={shortScreen ? 17 : 20} />
              <span>{saveData.coins}</span>
            </div>
            <CircleIconButton icon={<BackIconSVG size={shortScreen ? 18 : 22} />} size={shortScreen ? 36 : 42} onClick={onClose} title={s.close} />
          </div>
        </div>

        {/* Scrollable Body (maps + weather/time/season/mode) */}
        <div
          className="lake-scroll"
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            paddingRight: 4,
          }}
        >
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: vp.isMobile ? 'repeat(auto-fill, minmax(168px, 1fr))' : 'repeat(auto-fill, minmax(198px, 1fr))',
              gap: 9,
            }}
          >
            {MAP_CATALOG.map((m) => {
              const unlocked = saveData.unlockedMaps.includes(m.id);
              const selected = saveData.selectedMap === m.id;
              const best = saveData.mapBestScores[m.id] ?? 0;
              const cost = m.unlockRequirement.coinUnlockCost;
              const canBuy = saveData.coins >= cost;

              return (
                <div
                  key={m.id}
                  className="lake-card"
                  onClick={() => {
                    if (unlocked) {
                      onSelectEnvironment(m.id, m.defaultWeather, m.defaultTime, m.defaultSeason);
                    }
                  }}
                  style={{
                    padding: 9,
                    cursor: unlocked ? 'pointer' : 'default',
                    border: selected ? '3px solid #0284c7' : '2px solid #e2c897',
                    background: selected ? '#eef8ff' : 'rgba(255,255,255,0.88)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 5,
                    opacity: unlocked ? 1 : 0.86,
                    minWidth: 0,
                  }}
                >
                  <div style={{ position: 'relative' }}>
                    <MapThumbnailSVG map={m} compact={shortScreen} />
                    {!unlocked && (
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: 10,
                          background: 'rgba(15, 23, 42, 0.45)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: '#ffffff',
                          fontWeight: 900,
                          fontSize: 20,
                        }}
                      >
                        🔒
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4, minWidth: 0 }}>
                    <span
                      style={{
                        fontFamily: 'var(--font-display)',
                        fontWeight: 700,
                        fontSize: 13,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        minWidth: 0,
                      }}
                    >
                      {m.order}. {m.name[lang]}
                    </span>
                    <span style={{ fontSize: 10.5, color: '#d97706', fontWeight: 800, flexShrink: 0 }}>
                      {'★'.repeat(m.difficulty)}
                    </span>
                  </div>

                  <div style={{ fontSize: 11, color: '#6b4e32', lineHeight: 1.28, flex: 1 }}>
                    {m.desc[lang]}
                  </div>

                  <div
                    style={{
                      fontSize: 10.5,
                      fontWeight: 800,
                      color: saveData.completedQuests.includes(m.id) ? '#15803d' : '#0369a1',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {saveData.completedQuests.includes(m.id) ? '✅' : '🧭'} {WORLD_QUESTS[m.id].title[lang]}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11, fontWeight: 800 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#b45309' }}>
                      <StarIconSVG size={13} /> {best}
                    </span>
                    <span style={{ color: '#0284c7' }}>x{m.coinMultiplier.toFixed(2)} {s.coinsLabel}</span>
                  </div>

                  {!unlocked && (
                    <GlossyButton
                      color="yellow"
                      label={`${s.unlockWithCoins} (${cost})`}
                      width="100%"
                      height={32}
                      fontSize={11.5}
                      disabled={!canBuy}
                      onClick={() => onUnlockMap(m.id)}
                    />
                  )}
                </div>
              );
            })}
          </div>

          <div className="lake-card" style={{ padding: '9px 11px', display: 'flex', flexDirection: 'column', gap: 7 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
              <span style={{ fontWeight: 800, fontSize: 12, minWidth: 64 }}>{s.weatherLabel}:</span>
              {weathers.map((w) => {
                const act = saveData.selectedWeather === w;
                return (
                  <button
                    key={w}
                    type="button"
                    onClick={() =>
                      onSelectEnvironment(saveData.selectedMap, w, saveData.selectedTime, saveData.selectedSeason)
                    }
                    style={{
                      padding: '3px 9px',
                      borderRadius: 999,
                      border: `1.5px solid ${act ? '#0284c7' : '#d6be92'}`,
                      background: act ? '#0284c7' : '#ffffff',
                      color: act ? '#ffffff' : '#5c3317',
                      fontSize: 11.5,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {WEATHER_LABELS[w].icon} {WEATHER_LABELS[w][lang]}
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
                <span style={{ fontWeight: 800, fontSize: 12 }}>{s.timeLabel}:</span>
                {times.map((t) => {
                  const act = saveData.selectedTime === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() =>
                        onSelectEnvironment(saveData.selectedMap, saveData.selectedWeather, t, saveData.selectedSeason)
                      }
                      style={{
                        padding: '3px 8px',
                        borderRadius: 999,
                        border: `1.5px solid ${act ? '#d97706' : '#d6be92'}`,
                        background: act ? '#f59e0b' : '#ffffff',
                        color: act ? '#ffffff' : '#5c3317',
                        fontSize: 11.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      {TIME_LABELS[t].icon} {TIME_LABELS[t][lang]}
                    </button>
                  );
                })}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
                <span style={{ fontWeight: 800, fontSize: 12 }}>{s.seasonLabel}:</span>
                {seasons.map((sn) => {
                  const act = saveData.selectedSeason === sn;
                  return (
                    <button
                      key={sn}
                      type="button"
                      onClick={() =>
                        onSelectEnvironment(saveData.selectedMap, saveData.selectedWeather, saveData.selectedTime, sn)
                      }
                      style={{
                        padding: '3px 8px',
                        borderRadius: 999,
                        border: `1.5px solid ${act ? '#16a34a' : '#d6be92'}`,
                        background: act ? '#22c55e' : '#ffffff',
                        color: act ? '#ffffff' : '#5c3317',
                        fontSize: 11.5,
                        fontWeight: 800,
                        cursor: 'pointer',
                      }}
                    >
                      {SEASON_LABELS[sn].icon} {SEASON_LABELS[sn][lang]}
                    </button>
                  );
                })}
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, alignItems: 'center' }}>
              <span style={{ fontWeight: 800, fontSize: 12, minWidth: 64 }}>{s.modeLabel}:</span>
              {modes.map((md) => {
                const act = mode === md;
                return (
                  <button
                    key={md}
                    type="button"
                    onClick={() => onSelectMode(md)}
                    style={{
                      padding: '3px 9px',
                      borderRadius: 999,
                      border: `1.5px solid ${act ? '#7c3aed' : '#d6be92'}`,
                      background: act ? '#8b5cf6' : '#ffffff',
                      color: act ? '#ffffff' : '#5c3317',
                      fontSize: 11.5,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {MODE_LABELS[md][lang]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Pinned Footer */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexShrink: 0, minWidth: 0 }}>
          <span
            style={{
              fontSize: 12,
              fontWeight: 800,
              color: '#6b4e32',
              minWidth: 0,
              flex: 1,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {lang === 'vi' ? MODE_LABELS[mode].descVi : MODE_LABELS[mode].descEn}
          </span>
          <GlossyButton
            color="yellow"
            label={s.playNow}
            icon={<PlayIconSVG size={shortScreen ? 17 : 20} />}
            width={shortScreen ? 150 : 180}
            height={shortScreen ? 38 : 44}
            fontSize={shortScreen ? 14.5 : 17}
            onClick={onPlayNow}
          />
        </div>
      </div>
    </div>
  );
};
