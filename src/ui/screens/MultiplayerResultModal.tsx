import React from 'react';
import { Language } from '../../types/game';
import { MatchResultSummary } from '../../types/online';
import { STRINGS } from '../../i18n/strings';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { GlossyButton } from '../components/SpriteButton';

interface MultiplayerResultModalProps {
  language: Language;
  result: MatchResultSummary;
  isHost: boolean;
  onBackToLobby: () => void;
  onBackToMenu: () => void;
}

export const MultiplayerResultModal: React.FC<MultiplayerResultModalProps> = ({
  language,
  result,
  isHost,
  onBackToLobby,
  onBackToMenu,
}) => {
  const s = STRINGS[language];

  return (
    <div
      className="ui-interactive"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(10, 32, 54, 0.68)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
        zIndex: 50,
      }}
    >
      <div
        className="lake-panel anim-pop-in"
        style={{
          width: 'min(620px, 95vw)',
          maxHeight: 'calc(100dvh - 16px)',
          overflow: 'hidden',
          padding: '14px 18px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div className="lake-panel-header" style={{ padding: '7px 16px', fontSize: 17, textAlign: 'center' }}>
          🏆 {s.resultTitle} • {result.mode === 'race_lake' ? 'Mode A' : 'Mode B'} ({result.durationSec}s)
        </div>

        <div className="lake-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {result.standings.map((row) => (
            <div
              key={row.userId}
              className="lake-card"
              style={{
                padding: '9px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                background: row.rank === 1 ? '#fef9c3' : '#ffffff',
                borderColor: row.rank === 1 ? '#facc15' : '#e2c897',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                <span
                  style={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontFamily: 'var(--font-display)',
                    fontWeight: 800,
                    background: row.rank === 1 ? '#fbbf24' : row.rank === 2 ? '#cbd5e1' : '#fdba74',
                  }}
                >
                  #{row.rank}
                </span>
                <PlayerAvatar avatarId={row.avatarId} frameId={row.avatarFrame} size={38} />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: 13.5 }}>
                    {row.displayName}{' '}
                    {row.isTie && (
                      <span style={{ fontSize: 10.5, padding: '1px 6px', borderRadius: 999, background: '#e0f2fe', color: '#0369a1' }}>
                        {s.tieBadge}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#6b4e32' }}>
                    🦆 {row.ducksCaught} • 👑 {row.rareDucks} • 🗺️ {row.mapsCleared}
                  </div>
                </div>
              </div>

              <div style={{ textAlign: 'right', flexShrink: 0 }}>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 15, color: '#d97706' }}>
                  {row.score} {s.scoreLabel}
                </div>
                <div style={{ fontSize: 11, fontWeight: 800, color: '#15803d' }}>
                  +{row.coinsAwarded} 🪙 • +{row.xpAwarded} XP
                </div>
              </div>
            </div>
          ))}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexShrink: 0 }}>
          <GlossyButton color="purple" label={s.backToMenu} width={154} height={42} fontSize={13.5} onClick={onBackToMenu} />
          <GlossyButton
            color="green"
            label={isHost ? s.rematchBtn : s.backToLobbyBtn}
            width={186}
            height={42}
            fontSize={13.5}
            onClick={onBackToLobby}
          />
        </div>
      </div>
    </div>
  );
};
