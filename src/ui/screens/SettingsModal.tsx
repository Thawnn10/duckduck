import React from 'react';
import {
  GameSettings,
  Language,
  MusicTrackId,
  QualityPreset,
  TargetFPS,
  UILayoutMode,
} from '../../types/game';
import { STRINGS } from '../../i18n/strings';
import { BackIconSVG } from '../components/GameIcons';
import { CircleIconButton } from '../components/SpriteButton';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdate,
  onClose,
}) => {
  const s = STRINGS[settings.language];
  const presets: { id: QualityPreset; label: string }[] = [
    { id: 'auto', label: 'Auto' },
    { id: 'cinematic_ultra', label: 'Cinematic Ultra' },
    { id: 'ultra_perf', label: 'Ultra 120+' },
    { id: 'high', label: 'High' },
    { id: 'medium', label: 'Medium' },
    { id: 'mobile_perf', label: 'Mobile Perf' },
  ];
  const fpsTargets: { val: TargetFPS; label: string }[] = [
    { val: 30, label: '30' },
    { val: 60, label: '60' },
    { val: 90, label: '90' },
    { val: 120, label: '120' },
    { val: 0, label: 'Max' },
  ];
  const tracks: { id: MusicTrackId; label: string }[] = [
    { id: 'auto', label: 'Auto' },
    { id: 'meadow_morning', label: 'Meadow' },
    { id: 'island_breeze', label: 'Island' },
    { id: 'verdant_bloom', label: 'Bloom' },
  ];
  const layoutModes: { id: UILayoutMode; label: string }[] = [
    { id: 'auto', label: s.uiLayoutAuto },
    { id: 'pc', label: s.uiLayoutPC },
    { id: 'mobile', label: s.uiLayoutMobile },
  ];

  const ToggleRow = ({
    label,
    value,
    onToggle,
  }: {
    label: string;
    value: boolean;
    onToggle: () => void;
  }) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, fontSize: 13.5 }}>
      <span>{label}</span>
      <button
        type="button"
        onClick={onToggle}
        style={{
          padding: '4px 13px',
          borderRadius: 999,
          border: '2px solid #5c3317',
          background: value ? '#22c55e' : '#94a3b8',
          color: '#ffffff',
          fontFamily: 'var(--font-display)',
          fontWeight: 700,
          fontSize: 12.5,
          cursor: 'pointer',
        }}
      >
        {value ? s.on : s.off}
      </button>
    </div>
  );

  return (
    <div
      className="ui-interactive"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(10, 32, 54, 0.58)',
        backdropFilter: 'blur(5px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        zIndex: 45,
      }}
    >
      <div
        className="lake-panel anim-pop-in"
        style={{
          width: 'min(520px, 95vw)',
          maxHeight: 'calc(100dvh - 16px)',
          overflow: 'hidden',
          padding: '14px 18px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <div className="lake-panel-header" style={{ padding: '6px 18px', fontSize: 17 }}>
            {s.settings}
          </div>
          <CircleIconButton icon={<BackIconSVG size={20} />} size={40} onClick={onClose} title={s.close} />
        </div>

        <div className="lake-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 4 }}>
          {/* Adaptive Quality Preset */}
          <div className="lake-card" style={{ padding: '10px 14px' }}>
            <div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 7 }}>{s.qualityPresetLabel}</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {presets.map((q) => {
                const active = settings.qualityPreset === q.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => onUpdate({ qualityPreset: q.id })}
                    style={{
                      flex: 1,
                      minWidth: 58,
                      padding: '6px 8px',
                      borderRadius: 11,
                      border: `2px solid ${active ? '#0284c7' : '#d6be92'}`,
                      background: active ? 'linear-gradient(180deg, #38bdf8 0%, #0284c7 100%)' : '#ffffff',
                      color: active ? '#ffffff' : '#5c3317',
                      fontFamily: 'var(--font-display)',
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    {q.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target FPS */}
          <div className="lake-card" style={{ padding: '10px 14px' }}>
            <div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 7 }}>{s.targetFpsLabel}</div>
            <div style={{ display: 'flex', gap: 6 }}>
              {fpsTargets.map((f) => {
                const active = settings.targetFps === f.val;
                return (
                  <button
                    key={f.val}
                    type="button"
                    onClick={() => onUpdate({ targetFps: f.val })}
                    style={{
                      flex: 1,
                      padding: '6px 6px',
                      borderRadius: 11,
                      border: `2px solid ${active ? '#16a34a' : '#d6be92'}`,
                      background: active ? '#22c55e' : '#ffffff',
                      color: active ? '#ffffff' : '#5c3317',
                      fontFamily: 'var(--font-display)',
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Audio & Music Track */}
          <div className="lake-card" style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 13.5, marginBottom: 4 }}>
                <span>{s.musicVolume}</span>
                <span>{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.musicVolume * 100)}
                onChange={(e) => onUpdate({ musicVolume: Number(e.target.value) / 100, musicMuted: false })}
                className="lake-slider"
              />
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 13.5, marginBottom: 4 }}>
                <span>{s.sfxVolume}</span>
                <span>{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings.sfxVolume * 100)}
                onChange={(e) => onUpdate({ sfxVolume: Number(e.target.value) / 100, sfxMuted: false })}
                className="lake-slider"
              />
            </div>

            <div>
              <div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 6 }}>{s.musicTrackLabel}</div>
              <div style={{ display: 'flex', gap: 6 }}>
                {tracks.map((tr) => {
                  const act = settings.musicTrack === tr.id;
                  return (
                    <button
                      key={tr.id}
                      type="button"
                      onClick={() => onUpdate({ musicTrack: tr.id })}
                      style={{
                        flex: 1,
                        padding: '5px 6px',
                        borderRadius: 10,
                        border: `2px solid ${act ? '#d97706' : '#d6be92'}`,
                        background: act ? '#f59e0b' : '#ffffff',
                        color: act ? '#ffffff' : '#5c3317',
                        fontWeight: 800,
                        fontSize: 12,
                        cursor: 'pointer',
                      }}
                    >
                      {tr.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Sensitivity */}
          <div className="lake-card" style={{ padding: '10px 14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 800, fontSize: 13.5, marginBottom: 4 }}>
              <span>{s.sensitivity}</span>
              <span>{settings.sensitivity.toFixed(1)}x</span>
            </div>
            <input
              type="range"
              min={6}
              max={16}
              value={Math.round(settings.sensitivity * 10)}
              onChange={(e) => onUpdate({ sensitivity: Number(e.target.value) / 10 })}
              className="lake-slider"
            />
          </div>

          {/* Feature Toggles */}
          <div className="lake-card" style={{ padding: '10px 14px', display: 'flex', flexDirection: 'column', gap: 9 }}>
            <ToggleRow
              label={s.fpsCounterLabel}
              value={settings.showFpsCounter}
              onToggle={() => onUpdate({ showFpsCounter: !settings.showFpsCounter })}
            />
            <ToggleRow
              label={s.dynamicResLabel}
              value={settings.dynamicResolution}
              onToggle={() => onUpdate({ dynamicResolution: !settings.dynamicResolution })}
            />
            <ToggleRow
              label={s.cameraShake}
              value={settings.cameraShake}
              onToggle={() => onUpdate({ cameraShake: !settings.cameraShake })}
            />
            <ToggleRow
              label={s.hapticsLabel}
              value={settings.hapticsEnabled}
              onToggle={() => onUpdate({ hapticsEnabled: !settings.hapticsEnabled })}
            />
            <ToggleRow
              label={s.showJoystick}
              value={settings.showJoystickOnDesktop}
              onToggle={() => onUpdate({ showJoystickOnDesktop: !settings.showJoystickOnDesktop })}
            />
            <ToggleRow
              label={s.reduceMotionLabel}
              value={settings.reduceMotion}
              onToggle={() => onUpdate({ reduceMotion: !settings.reduceMotion })}
            />
            <ToggleRow
              label={s.reduceFlashLabel}
              value={settings.reduceFlash}
              onToggle={() => onUpdate({ reduceFlash: !settings.reduceFlash })}
            />
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, fontSize: 13.5 }}>
              <span>{s.languageLabel}</span>
              <div style={{ display: 'flex', gap: 6 }}>
                {(['vi', 'en'] as Language[]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => onUpdate({ language: l })}
                    style={{
                      padding: '4px 12px',
                      borderRadius: 999,
                      border: '2px solid #5c3317',
                      background: settings.language === l ? '#f59e0b' : '#ffffff',
                      color: settings.language === l ? '#ffffff' : '#5c3317',
                      fontFamily: 'var(--font-display)',
                      fontWeight: 700,
                      cursor: 'pointer',
                    }}
                  >
                    {l.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div style={{ fontWeight: 800, fontSize: 13.5, marginBottom: 6 }}>{s.uiLayoutLabel}</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {layoutModes.map((lm) => {
                  const active = settings.uiLayout === lm.id;
                  return (
                    <button
                      key={lm.id}
                      type="button"
                      onClick={() => onUpdate({ uiLayout: lm.id })}
                      style={{
                        flex: 1,
                        minWidth: 64,
                        padding: '5px 8px',
                        borderRadius: 10,
                        border: `2px solid ${active ? '#0284c7' : '#d6be92'}`,
                        background: active ? '#0284c7' : '#ffffff',
                        color: active ? '#ffffff' : '#5c3317',
                        fontFamily: 'var(--font-display)',
                        fontWeight: 700,
                        fontSize: 12,
                        cursor: 'pointer',
                      }}
                    >
                      {lm.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div style={{ textAlign: 'center', fontSize: 12, fontWeight: 800, color: '#785a3a', paddingTop: 2 }}>
            DUCK CATCHER 3D • {s.authorLabel}: <span style={{ color: '#b45309' }}>{s.authorName}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
