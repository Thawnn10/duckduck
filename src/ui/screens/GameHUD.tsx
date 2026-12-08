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
import { useResponsiveUI } from '../ResponsiveUIManager';

interface GameHUDProps {
  hud: HUDState;
  perf: PerfMetrics;
  showFps: boolean;
  language: Language;
  showJoystickOnDesktop: boolean;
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

export const GameHUD: React.FC<GameHUDProps> = ({
  hud,
  perf,
  showFps,
  language,
  showJoystickOnDesktop,
  remotePlayers,
  onPause,
  onCatch,
  onDock,
  onCycleCamera,
  onJoystickMove,
}) => {
  const s = STRINGS[language];
  const vp = useResponsiveUI();

  const showJoystick = vp.isTouch || showJoystickOnDesktop;
  const isDanger = hud.stabilityLevel === 'danger';
  const isWarn = hud.stabilityLevel === 'warn';

  const duckGoalText =
    hud.mission.targetDucks > 0
      ? `${hud.caughtCount}/${hud.maxCapacity} (${hud.mission.targetDucks})`
      : `${hud.caughtCount} / ${hud.maxCapacity}`;

  const barGradient =
    hud.stability >= 60
      ? 'linear-gradient(90deg, #22c55e 0%, #84cc16 100%)'
      : hud.stability >= 32
      ? 'linear-gradient(90deg, #84cc16 0%, #facc15 55%, #fb923c 100%)'
      : 'linear-gradient(90deg, #fb923c 0%, #ef4444 100%)';

  const netBtnSize = vp.isCompact ? 82 : 96;
  const minimapSize = vp.isCompact ? 86 : 108;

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
          'max(10px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left))',
        pointerEvents: 'none',
      }}
    >
      {/* Top Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        {/* Left Counters + Optional FPS Monitor */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
          <HudPill
            icon={<DuckIconSVG size={30} />}
            value={duckGoalText}
            minWidth={132}
            textColor={hud.mission.completed ? '#86efac' : '#ffffff'}
          />
          <HudPill
            icon={<ClockIconSVG size={27} />}
            value={formatTime(hud.timerSeconds)}
            minWidth={118}
            textColor={hud.mode !== 'classic' && hud.mode !== 'dock_delivery' && hud.timerSeconds <= 10 ? '#fca5a5' : '#ffffff'}
          />
          {showFps && <PerfOverlay perf={perf} />}
        </div>

        {/* Center Live Score + Active Mission Badge + Overload Alert */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
          <HudPill icon={<StarIconSVG size={26} />} value={hud.currentRunScore} minWidth={128} textColor="#fff7c2" />

          <div
            style={{
              padding: '3px 11px',
              borderRadius: 999,
              background: 'rgba(13, 47, 74, 0.65)',
              border: '1.5px solid rgba(255,255,255,0.45)',
              color: '#e0f2fe',
              fontSize: 11.5,
              fontWeight: 800,
              whiteSpace: 'nowrap',
            }}
          >
            {WEATHER_LABELS[hud.weather].icon} {MODE_LABELS[hud.mode][language]}
            {hud.mode === 'rare_hunt' && ` • 👑 ${hud.rareCaughtCount}/${hud.mission.targetRare}`}
            {hud.mode === 'dock_delivery' &&
              ` • ⚓ ${hud.mission.deliveriesDone}/${hud.mission.deliveriesTarget}${
                hud.mission.activeDeliveryZone ? ` (${hud.mission.activeDeliveryZone.label})` : ''
              }`}
          </div>

          {hud.activeWorldQuest && (
            <div
              data-quest-pill="true"
              style={{
                padding: '3px 11px',
                borderRadius: 999,
                background: hud.activeWorldQuest.completed
                  ? 'rgba(20, 83, 45, 0.78)'
                  : 'rgba(12, 74, 110, 0.72)',
                border: `1.5px solid ${hud.activeWorldQuest.completed ? '#4ade80' : '#7dd3fc'}`,
                color: hud.activeWorldQuest.completed ? '#bbf7d0' : '#e0f2fe',
                fontSize: 11,
                fontWeight: 800,
                maxWidth: 340,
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
                padding: '3px 11px',
                borderRadius: 999,
                background: 'linear-gradient(180deg, #ef4444 0%, #b91c1c 100%)',
                border: '1.5px solid #ffffff',
                color: '#ffffff',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: 11.5,
                maxWidth: 320,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                boxShadow: '0 4px 12px rgba(127, 29, 29, 0.38)',
              }}
            >
              {hud.slippingWarning ? s.slippingWarn : s.overloadWarn}
            </div>
          )}
        </div>

        {/* Top Right: Camera View + Pause + Radar Minimap */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            <CircleIconButton
              icon={<span style={{ fontSize: 16 }}>📷</span>}
              size={44}
              onClick={onCycleCamera}
              title={`${s.cameraViewLabel}: ${hud.cameraView}`}
            />
            <CircleIconButton
              icon={<PauseIconSVG size={22} />}
              size={44}
              onClick={onPause}
              title="Pause (Esc)"
            />
          </div>
          <Minimap hud={hud} size={minimapSize} remotePlayers={remotePlayers} />
        </div>
      </div>

      {/* Bottom Row: Multi-Touch Joystick (Left), Stability + Dock CTA (Center), Net Catch (Right) */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ width: vp.isCompact ? 110 : 128, display: 'flex', justifyContent: 'flex-start', alignItems: 'flex-end' }}>
          {showJoystick && <VirtualJoystick onChange={onJoystickMove} />}
        </div>

        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
            flex: 1,
            maxWidth: 360,
          }}
        >
          {hud.nearbyInteractable && (
            <div className="anim-pop-in" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
              {!vp.isCompact && (
                <div
                  style={{
                    padding: '4px 12px',
                    borderRadius: 999,
                    background:
                      hud.nearbyInteractable.kind === 'gate' && hud.nearbyInteractable.locked
                        ? 'rgba(127, 29, 29, 0.88)'
                        : 'rgba(13, 62, 43, 0.86)',
                    border: `2px solid ${
                      hud.nearbyInteractable.kind === 'gate' && hud.nearbyInteractable.locked ? '#fca5a5' : '#86efac'
                    }`,
                    color: '#ecfdf5',
                    fontSize: 11.5,
                    fontWeight: 800,
                    textAlign: 'center',
                    maxWidth: 340,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  {hud.nearbyInteractable.kind === 'npc'
                    ? `${hud.nearbyInteractable.label[language]} • ${s.pressEToTalk}`
                    : hud.nearbyInteractable.kind === 'gate'
                    ? hud.nearbyInteractable.sublabel?.[language] ?? hud.nearbyInteractable.label[language]
                    : hud.nearbyInteractable.kind === 'delivery'
                    ? s.deliveryPrompt
                    : s.dockPrompt}
                </div>
              )}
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
                icon={hud.nearbyInteractable.kind === 'dock' || hud.nearbyInteractable.kind === 'delivery' ? <AnchorIconSVG size={19} /> : undefined}
                width={vp.isCompact ? 184 : 228}
                height={vp.isCompact ? 42 : 48}
                fontSize={vp.isCompact ? 13.5 : 15.5}
                onClick={onDock}
                className="anim-pulse-soft"
              />
            </div>
          )}

          {/* Stability Bar */}
          <div
            className={isDanger ? 'anim-danger' : ''}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 7,
              width: '100%',
              maxWidth: 330,
              filter: 'drop-shadow(0 5px 12px rgba(8, 28, 48, 0.36))',
            }}
          >
            <span style={{ display: 'inline-flex', marginRight: -16, zIndex: 2 }}>
              <DuckIconSVG size={vp.isCompact ? 34 : 40} />
            </span>

            <div
              style={{
                flex: 1,
                height: vp.isCompact ? 22 : 25,
                borderRadius: 999,
                background: 'linear-gradient(180deg, #16334d 0%, #0e2236 100%)',
                border: '2.5px solid #ffffff',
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
                  fontSize: vp.isCompact ? 10.5 : 11.5,
                  fontWeight: 700,
                  color: '#ffffff',
                  textShadow: '0 1.5px 2px rgba(0,0,0,0.75)',
                }}
              >
                {s.stabilityLabel} {hud.stability}%
              </span>
            </div>

            <span
              style={{
                display: 'inline-flex',
                opacity: isDanger ? 1 : isWarn ? 0.8 : 0.32,
                transition: 'opacity 0.2s ease',
              }}
            >
              <WarningIconSVG size={vp.isCompact ? 28 : 32} />
            </span>
          </div>
        </div>

        {/* Right: Multi-Touch Net Catch Button */}
        <div
          style={{
            width: vp.isCompact ? 100 : 128,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'flex-end',
            gap: 4,
          }}
        >
          <div style={{ position: 'relative', width: netBtnSize, height: netBtnSize }}>
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onCatch();
              }}
              aria-label={s.catchBtn}
              title={`${s.catchBtn} (Space)`}
              className={`net-catch-btn ui-interactive ${hud.duckInRange ? 'net-catch-btn--ready anim-pulse-soft' : ''}`}
              style={{ width: netBtnSize, height: netBtnSize, touchAction: 'none' }}
            >
              <NetIconSVG size={vp.isCompact ? 46 : 54} />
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
              fontSize: 12,
              color: '#ffffff',
              textShadow: '0 1.5px 4px rgba(8, 30, 52, 0.85)',
              paddingRight: 10,
            }}
          >
            {s.catchBtn}
          </span>
        </div>
      </div>
    </div>
  );
};
