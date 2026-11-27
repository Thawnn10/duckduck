import React from 'react';
import { MAP_CATALOG, SaveData } from '../../types/game';
import { MODE_LABELS, STRINGS } from '../../i18n/strings';
import { BackIconSVG, DuckIconSVG } from '../components/GameIcons';
import { CircleIconButton } from '../components/SpriteButton';

interface LeaderboardModalProps {
  saveData: SaveData;
  onClose: () => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({ saveData, onClose }) => {
  const lang = saveData.settings.language;
  const s = STRINGS[lang];

  return (
    <div
      className="ui-interactive"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(10, 32, 54, 0.56)',
        backdropFilter: 'blur(5px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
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
            {s.leaderboard}
          </div>
          <CircleIconButton icon={<BackIconSVG size={20} />} size={40} onClick={onClose} title={s.close} />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, flexShrink: 0 }}>
          <div className="lake-card" style={{ padding: '8px 10px', textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#785a3a' }}>{s.bestLabel}</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, color: '#d97706' }}>
              {saveData.highScore}
            </div>
          </div>
          <div className="lake-card" style={{ padding: '8px 10px', textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#785a3a' }}>{s.bestHaul}</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, color: '#15803d' }}>
              {saveData.bestDocked}
            </div>
          </div>
          <div className="lake-card" style={{ padding: '8px 10px', textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#785a3a' }}>{s.totalRescued}</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, color: '#0284c7' }}>
              {saveData.totalDocked}
            </div>
          </div>
        </div>

        <div className="lake-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingRight: 4 }}>
          {saveData.leaderboard.length === 0 ? (
            <div className="lake-card" style={{ padding: 20, textAlign: 'center', fontWeight: 700, color: '#785a3a' }}>
              {s.noRecordsYet}
            </div>
          ) : (
            saveData.leaderboard.map((entry, idx) => {
              const mName = MAP_CATALOG.find((m) => m.id === entry.mapId)?.name[lang] ?? '';
              const modeLabel = MODE_LABELS[entry.mode]?.[lang] ?? entry.mode;
              return (
                <div
                  key={entry.id}
                  className="lake-card"
                  style={{
                    padding: '9px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: '50%',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontFamily: 'var(--font-display)',
                        fontWeight: 700,
                        background: idx === 0 ? '#fbbf24' : idx === 1 ? '#cbd5e1' : idx === 2 ? '#fdba74' : '#e2e8f0',
                        color: '#462712',
                      }}
                    >
                      {idx + 1}
                    </span>
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15 }}>
                        {entry.score} {s.scoreLabel}
                      </div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: '#785a3a' }}>
                        {modeLabel} {mName ? `• ${mName}` : ''} • {entry.date}
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#15803d' }}>
                    <DuckIconSVG size={24} />
                    <span>{entry.docked}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
