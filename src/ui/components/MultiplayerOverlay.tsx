import React from 'react';
import { Language } from '../../types/game';
import { ItemKind } from '../../types/online';
import { MultiplayerHUDState } from '../../game/GameState';
import { STRINGS } from '../../i18n/strings';
import { OnlineSnapshot, OnlineStore } from '../../online/OnlineStore';
import { RoomChatVoiceBar } from './RoomChatVoiceBar';
import { GlossyButton } from './SpriteButton';

interface MultiplayerOverlayProps {
  language: Language;
  compact: boolean;
  reduceFlash: boolean;
  mpHud: MultiplayerHUDState;
  online: OnlineSnapshot;
  store: OnlineStore;
  onUseItem: () => void;
  onSwitchBackupNet: () => void;
}

const ITEM_BADGE: Record<ItemKind, { icon: string; vi: string; en: string }> = {
  blind_splash: { icon: '🌫️', vi: 'Sương Mù', en: 'Mist' },
  wave_rock: { icon: '🌊', vi: 'Sóng Lắc', en: 'Wave' },
  duck_snatch: { icon: '🤏', vi: 'Trộm Vịt', en: 'Snatch' },
  net_jam: { icon: '🥅', vi: 'Khóa Vợt', en: 'Net Jam' },
};

export const MultiplayerOverlay: React.FC<MultiplayerOverlayProps> = ({
  language,
  compact,
  reduceFlash,
  mpHud,
  online,
  store,
  onUseItem,
  onSwitchBackupNet,
}) => {
  const s = STRINGS[language];
  const sorted = [...mpHud.players].sort((a, b) => b.score - a.score || b.ducksCaught - a.ducksCaught);
  const itemMeta = mpHud.heldItem ? ITEM_BADGE[mpHud.heldItem] : null;

  return (
    <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', zIndex: 30 }}>
      {/* Blindness effect: max 2s soft translucent overlay; respects Reduce Flash accessibility setting */}
      {mpHud.blindedRemainingMs > 0 && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            background: reduceFlash
              ? 'radial-gradient(circle at 50% 50%, transparent 45%, rgba(186, 230, 253, 0.52) 100%)'
              : 'radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.65) 0%, rgba(224, 242, 254, 0.85) 100%)',
            backdropFilter: reduceFlash ? 'blur(2px)' : 'blur(6px)',
            transition: 'opacity 0.2s ease',
          }}
        />
      )}

      {/* Top Standings & Mode B Stage Indicator */}
      <div
        style={{
          position: 'absolute',
          top: compact ? 40 : 54,
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 4,
          maxWidth: '92vw',
        }}
      >
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', justifyContent: 'center' }}>
          {sorted.map((p, idx) => (
            <div
              key={p.userId}
              style={{
                padding: compact ? '2px 7px' : '3px 10px',
                borderRadius: 999,
                background: p.userId === mpHud.selfUserId ? 'rgba(2, 132, 199, 0.88)' : 'rgba(13, 47, 74, 0.78)',
                border: `1.5px solid ${idx === 0 ? '#fde047' : 'rgba(255,255,255,0.55)'}`,
                color: '#ffffff',
                fontSize: compact ? 10 : 11.5,
                fontWeight: 800,
                whiteSpace: 'nowrap',
              }}
            >
              #{idx + 1} {p.displayName.slice(0, 10)}: {p.score} ({p.ducksCaught}🦆)
              {!p.connected && ' 🔌'}
            </div>
          ))}
        </div>

        {mpHud.mode === 'map_circuit' && (
          <div
            style={{
              padding: '2px 10px',
              borderRadius: 999,
              background: mpHud.gateUnlocked ? 'rgba(21, 128, 61, 0.88)' : 'rgba(14, 74, 110, 0.84)',
              border: `1.5px solid ${mpHud.gateUnlocked ? '#4ade80' : '#7dd3fc'}`,
              color: '#ffffff',
              fontSize: compact ? 10.5 : 12,
              fontWeight: 800,
            }}
          >
            {s.stageLabel} {Math.min(mpHud.stageIndex + 1, mpHud.totalStages)}/{mpHud.totalStages} •{' '}
            {mpHud.stageDucks}/{mpHud.stageTargetDucks} 🦆{' '}
            {mpHud.gateUnlocked ? `• ✅ ${s.gateGuideFollow}` : ''}
          </div>
        )}

        {/* Active Effect Alerts */}
        {mpHud.waveRockWarningMs > 0 && (
          <div style={{ padding: '3px 11px', borderRadius: 999, background: '#f59e0b', color: '#451a03', fontWeight: 800, fontSize: 11.5, border: '1.5px solid #ffffff' }}>
            ⚠️ {s.itemWaveName} — {language === 'vi' ? 'Giảm tốc để giữ vịt!' : 'Slow down to protect ducks!'}
          </div>
        )}
        {mpHud.reclaimBuffRemainingMs > 0 && (
          <div style={{ padding: '3px 11px', borderRadius: 999, background: '#16a34a', color: '#ffffff', fontWeight: 800, fontSize: 11.5, border: '1.5px solid #ffffff' }}>
            ⚡ {s.reclaimBuffLabel} ({Math.ceil(mpHud.reclaimBuffRemainingMs / 1000)}s)
          </div>
        )}
      </div>

      {/* Play Together Left Chat & Voice Bar */}
      <RoomChatVoiceBar
        language={language}
        compact={compact}
        selfUserId={mpHud.selfUserId}
        members={online.roomMembers}
        messages={online.chatMessages}
        socket={store.getRoomClient()}
        voiceMgr={store.getVoiceManager()}
        voiceJoined={online.voiceJoined}
        voiceMicMuted={online.voiceMicMuted}
        voiceDeafened={online.voiceDeafened}
        voiceSelfSpeaking={online.voiceSelfSpeaking}
        voiceSpeakingUsers={online.voiceSpeakingUsers}
        voiceError={online.voiceError}
      />

      {/* Bottom Right Action: Held Item + Free Backup Net Counterplay */}
      <div
        className="ui-interactive"
        style={{
          position: 'absolute',
          right: compact ? 96 : 148,
          bottom: compact ? 96 : 112,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'flex-end',
          gap: 6,
        }}
      >
        {mpHud.netJammedRemainingMs > 0 && !mpHud.usingBackupNet && (
          <GlossyButton
            color="green"
            label={`${s.backupNetBtn} (${Math.ceil(mpHud.netJammedRemainingMs / 1000)}s)`}
            width={compact ? 168 : 206}
            height={compact ? 36 : 42}
            fontSize={compact ? 11 : 12.5}
            onClick={onSwitchBackupNet}
            className="anim-pulse-soft"
          />
        )}

        {itemMeta && (
          <GlossyButton
            color="purple"
            label={`${itemMeta.icon} ${itemMeta[language]} (Q)`}
            width={compact ? 148 : 178}
            height={compact ? 36 : 42}
            fontSize={compact ? 11.5 : 13}
            onClick={onUseItem}
          />
        )}
      </div>
    </div>
  );
};
