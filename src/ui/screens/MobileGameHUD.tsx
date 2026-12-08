import React from 'react';
import { HUDState, Language, PerfMetrics, WORLD_QUESTS } from '../../types/game';
import { MODE_LABELS, STRINGS, WEATHER_LABELS } from '../../i18n/strings';
import {
  AnchorIconSVG,
  ClockIconSVG,
  DuckIconSVG,
  NetIconSVG,
  PauseIconSVG,
  StarIconSVG,
  WarningIconSVG,
} from '../components/GameIcons';
import { Minimap } from '../components/Minimap';
import { PerfOverlay } from '../components/PerfOverlay';
import { CircleIconButton, GlossyButton, HudPill } from '../components/SpriteButton';
import { VirtualJoystick } from '../components/VirtualJoystick';
import { ResponsiveViewport } from '../ResponsiveUIManager';

interface MobileGameHUDProps {
  hud: HUDState;
  perf: PerfMetrics;
  showFps: boolean;
  language: Language;
  viewport: ResponsiveViewport;
  remotePlayers?: Array<{ x: number; z: number; displayName: string }>;
  onPause: () => void;
  onCatch: () => void;
  onDock: () => void;
  onCycleCamera: () => void;
  onJoystickMove: (x: number, y: number) => void;
}

function formatTime(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const sec = Math.max(0, totalSec % 60);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export const MobileGameHUD: React.FC<MobileGameHUDProps> = ({
  hud,
  perf,
  showFps,
  language,
  viewport,
  remotePlayers,
  onPause,
  onCatch,
  onDock,
  onCycleCamera,
  onJoystickMove,
}) => {
  const s = STRINGS[language];
  const isLarge = viewport.isLargeMobile;
  const isCompact = !isLarge;

  const isDanger = hud.stabilityLevel === 'danger';
  const isWarn = hud.stabilityLevel === 'warn';

  const duckGoalText =
    hud.mission.targetDucks > 0
      ? `${hud.caughtCount}/${hud.maxCapacity}(${hud.mission.targetDucks})`
      : `${hud.caughtCount}/${hud.maxCapacity}`;

  const barGradient =
    hud.stability >= 60
      ? 'linear-gradient(90deg, #22c55e 0%, #84cc16 100%)'
      : hud.stability >= 32
      ? 'linear-gradient(90deg, #84cc16 0%, #facc15 55%, #fb923c 100%)'
      : 'linear-gradient(90deg, #fb923c 0%, #ef4444 100%)';

  const joystickSize = isLarge ? 136 : viewport.isPortrait ? 120 : 104;
  const netBtnSize = isLarge ? 102 : viewport.isPortrait ? 90 : 78;
  const minimapSize = isLarge ? 108 : viewport.isPortrait ? 82 : 70;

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
          'max(7px, env(safe-area-inset-top)) max(12px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left))',
        pointerEvents: 'none',
        overflow: 'hidden',
      }}
    >
      {/* Top Safe-Area HUD Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6, minWidth: 0 }}>
        {/* Left: Compact Duck, Timer, Score row + optional FPS */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-start', minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: viewport.isPortrait ? 'wrap' : 'nowrap' }}>
            <HudPill
              compact={isCompact}
              icon={<DuckIconSVG size={isLarge ? 26 : 20} />}
              value={duckGoalText}
              minWidth={isLarge ? 116 : 82}
              textColor={hud.mission.completed ? '#86efac' : '#ffffff'}
            />
            <HudPill
              compact={isCompact}
              icon={<ClockIconSVG size={isLarge ? 24 : 18} />}
              value={formatTime(hud.timerSeconds)}
              minWidth={isLarge ? 100 : 74}
              textColor={hud.mode !== 'classic' && hud.mode !== 'dock_delivery' && hud.timerSeconds <= 10 ? '#fca5a5' : '#ffffff'}
            />
            <HudPill
              compact={isCompact}
              icon={<StarIconSVG size={isLarge ? 23 : 18} />}
              value={hud.currentRunScore}
              minWidth={isLarge ? 96 : 68}
              textColor="#fff7c2"
            />
          </div>
          {showFps && <PerfOverlay perf={perf} />}
        </div>

        {/* Center Compact Status & Alert (tucked cleanly at top so driving lane ahead stays clear) */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 3,
            minWidth: 0,
            flex: 1,
          }}
        >
          {!viewport.isPortrait && (
            <div
              style={{
                padding: '2px 9px',
                borderRadius: 999,
                background: 'rgba(13, 47, 74, 0.62)',
                border: '1.5px solid rgba(255,255,255,0.42)',
                color: '#e0f2fe',
                fontSize: isLarge ? 11.5 : 10,
                fontWeight: 800,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                maxWidth: '100%',
              }}
            >
              {WEATHER_LABELS[hud.weather].icon} {MODE_LABELS[hud.mode][language]}
              {hud.mode === 'rare_hunt' && ` • 👑 ${hud.rareCaughtCount}/${hud.mission.targetRare}`}
              {hud.mode === 'dock_delivery' &&
                ` • ⚓ ${hud.mission.deliveriesDone}/${hud.mission.deliveriesTarget}`}
            </div>
          )}

          {!viewport.isPortrait && hud.activeWorldQuest && (
            <div
              data-quest-pill="true"
              style={{
                padding: '2px 9px',
                borderRadius: 999,
                background: hud.activeWorldQuest.completed
                  ? 'rgba(20, 83, 45, 0.78)'
                  : 'rgba(12, 74, 110, 0.72)',
                border: `1.5px solid ${hud.activeWorldQuest.completed ? '#4ade80' : '#7dd3fc'}`,
                color: hud.activeWorldQuest.completed ? '#bbf7d0' : '#e0f2fe',
                fontSize: isLarge ? 10.5 : 9.5,
                fontWeight: 800,
                maxWidth: isLarge ? 320 : 215,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {hud.activeWorldQuest.completed
                ? `✅ ${s.questGateOpenBadge}`
                : `🧭 ${WORLD_QUESTS[hud.mapId].title[language]} (${hud.activeWorldQuest.primary}/${WORLD_QUESTS[hud.mapId].targetPrimary})`}
            </div>
          )}

          {(isDanger || hud.slippingWarning) && (
            <div
              className="anim-danger"
              style={{
                padding: '2px 9px',
                borderRadius: 999,
                background: 'linear-gradient(180deg, #ef4444 0%, #b91c1c 100%)',
                border: '1.5px solid #ffffff',
                color: '#ffffff',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: isLarge ? 11 : 10,
                maxWidth: '46vw',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {hud.slippingWarning ? s.slippingWarn : s.overloadWarn}
            </div>
          )}
        </div>

        {/* Top Right: Camera View + Pause + Radar Minimap */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 5, flexShrink: 0 }}>
          <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
            <CircleIconButton
              icon={<span style={{ fontSize: isLarge ? 15 : 13 }}>📷</span>}
              size={isLarge ? 42 : 34}
              onClick={onCycleCamera}
              title={s.cameraViewLabel}
            />
            <CircleIconButton
              icon={<PauseIconSVG size={isLarge ? 20 : 17} />}
              size={isLarge ? 42 : 34}
              onClick={onPause}
              title={s.pauseTitle}
            />
          </div>
          <Minimap hud={hud} size={minimapSize} remotePlayers={remotePlayers} />
        </div>
      </div>

      {/* Bottom Ergonomic Two-Thumb Zone */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', paddingLeft: isLarge ? 6 : 2, flexShrink: 0 }}>
          <VirtualJoystick onChange={onJoystickMove} size={joystickSize} floatingZone />
        </div>

        {/* Center Stability Bar */}
        <div
          style={{
            flex: 1,
            minWidth: 0,
            maxWidth: isLarge ? 330 : 210,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 5,
            marginBottom: 2,
          }}
        >
          <div
            className={isDanger ? 'anim-danger' : ''}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              width: '100%',
              filter: 'drop-shadow(0 4px 10px rgba(8, 28, 48, 0.36))',
            }}
          >
            <span style={{ display: 'inline-flex', marginRight: -12, zIndex: 2, flexShrink: 0 }}>
              <DuckIconSVG size={isLarge ? 34 : 26} />
            </span>

            <div
              style={{
                flex: 1,
                minWidth: 0,
                height: isLarge ? 22 : 18,
                borderRadius: 999,
                background: 'linear-gradient(180deg, #16334d 0%, #0e2236 100%)',
                border: '2px solid #ffffff',
                padding: 2,
                position: 'relative',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  width: `${Math.max(4, hud.stability)}%`,
                  height: '100%',
                  borderRadius: 999,
                  background: barGradient,
                  transition: 'width 0.1s linear',
                }}
              />
              <span
                style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontFamily: 'var(--font-display)',
                  fontSize: isLarge ? 10.5 : 9.5,
                  fontWeight: 700,
                  color: '#ffffff',
                  whiteSpace: 'nowrap',
                  textShadow: '0 1.5px 2px rgba(0,0,0,0.75)',
                }}
              >
                {s.stabilityLabel} {hud.stability}%
              </span>
            </div>

            <span
              style={{
                display: 'inline-flex',
                flexShrink: 0,
                opacity: isDanger ? 1 : isWarn ? 0.8 : 0.32,
              }}
            >
              <WarningIconSVG size={isLarge ? 26 : 21} />
            </span>
          </div>
        </div>

        {/* Right Thumb Action Group (Horizontal Dock + Catch so nothing overlaps Minimap above) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'flex-end',
            gap: 8,
            paddingRight: isLarge ? 6 : 2,
            flexShrink: 0,
          }}
        >
          {hud.nearbyInteractable && (
            <GlossyButton
              color={
                hud.nearbyInteractable.kind === 'npc'
                  ? 'yellow'
                  : hud.nearbyInteractable.kind === 'gate'
                  ? hud.nearbyInteractable.locked
                    ? 'purple'
                    : 'blue'
                  : 'green'
              }
              label={
                hud.nearbyInteractable.kind === 'npc'
                  ? s.talkPromptBtn
                  : hud.nearbyInteractable.kind === 'gate'
                  ? hud.nearbyInteractable.label[language]
                  : s.dockBtn
              }
              icon={
                hud.nearbyInteractable.kind === 'dock' || hud.nearbyInteractable.kind === 'delivery' ? (
                  <AnchorIconSVG size={15} />
                ) : undefined
              }
              width={isLarge ? 174 : 138}
              height={isLarge ? 44 : 36}
              fontSize={isLarge ? 13 : 11}
              onClick={onDock}
              className="anim-pulse-soft"
            />
          )}

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
            <div style={{ position: 'relative', width: netBtnSize, height: netBtnSize }}>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  onCatch();
                }}
                aria-label={s.catchBtn}
                className={`net-catch-btn ui-interactive ${hud.duckInRange ? 'net-catch-btn--ready anim-pulse-soft' : ''}`}
                style={{ width: netBtnSize, height: netBtnSize, touchAction: 'none' }}
              >
                <NetIconSVG size={Math.round(netBtnSize * 0.56)} />
              </button>

              {hud.netCooldownRatio > 0.02 && (
                <div
                  style={{
                    position: 'absolute',
                    inset: 4,
                    borderRadius: '50%',
                    background: `conic-gradient(rgba(12, 36, 62, 0.56) ${hud.netCooldownRatio * 360}deg, transparent 0deg)`,
                    pointerEvents: 'none',
                  }}
                />
              )}
            </div>
            <span
              style={{
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: isLarge ? 11.5 : 10,
                color: '#ffffff',
                textShadow: '0 1.5px 4px rgba(8, 30, 52, 0.85)',
              }}
            >
              {s.catchBtn}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
