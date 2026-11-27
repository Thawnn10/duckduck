import React, { useEffect, useState } from 'react';
import { Language, MAP_CATALOG, RunResult, UILayoutMode } from '../../types/game';
import { STRINGS } from '../../i18n/strings';
import {
  CoinIconSVG,
  DuckIconSVG,
  DuckPortraitSVG,
  HomeIconSVG,
  RefreshIconSVG,
  StarIconSVG,
} from '../components/GameIcons';
import { GlossyButton } from '../components/SpriteButton';
import { useResponsiveUI } from '../ResponsiveUIManager';

interface ResultMenuProps {
  result: RunResult;
  totalCoins: number;
  language: Language;
  uiLayout?: UILayoutMode;
  onPlayAgain: () => void;
  onBackToMenu: () => void;
}

export const ResultMenu: React.FC<ResultMenuProps> = ({
  result,
  totalCoins,
  language,
  uiLayout = 'auto',
  onPlayAgain,
  onBackToMenu,
}) => {
  const s = STRINGS[language];
  const vp = useResponsiveUI(uiLayout);
  const short = vp.height < 480;
  const [animScore, setAnimScore] = useState(0);
  const [animCoins, setAnimCoins] = useState(0);

  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const duration = 850;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      setAnimScore(Math.round(result.totalScore * ease));
      setAnimCoins(Math.round(result.coinsEarned * ease));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [result]);

  const HeaderAndBadges = (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: short ? 6 : 8 }}>
      <div
        className="lake-panel-header"
        style={{ padding: short ? '5px 16px' : '8px 24px', fontSize: short ? 15.5 : 19 }}
      >
        {s.resultTitle}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: short ? 8 : 14 }}>
        <DuckPortraitSVG species="classic" size={short ? 34 : 48} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {[1, 2, 3].map((idx) => (
            <span
              key={idx}
              style={{
                display: 'inline-flex',
                opacity: idx <= result.stars ? 1 : 0.25,
                filter: idx <= result.stars ? 'drop-shadow(0 3px 8px rgba(245,158,11,0.55))' : 'grayscale(1)',
                transform: idx === 2 ? 'translateY(-4px)' : 'none',
              }}
            >
              <StarIconSVG size={short ? (idx === 2 ? 32 : 25) : idx === 2 ? 46 : 36} />
            </span>
          ))}
        </div>
        <DuckPortraitSVG species="royal" size={short ? 36 : 50} />
      </div>

      {result.isNewRecord && (
        <div
          className="anim-pulse-soft"
          style={{
            padding: '3px 12px',
            borderRadius: 999,
            background: 'linear-gradient(90deg, #ff6b4a, #f59e0b)',
            color: '#ffffff',
            fontFamily: 'var(--font-display)',
            fontWeight: 700,
            fontSize: 12,
          }}
        >
          ★ {s.newRecord} ★
        </div>
      )}

      {result.mode !== 'classic' && (
        <div
          style={{
            padding: '4px 11px',
            borderRadius: 10,
            background: result.missionSuccess ? '#dcfce7' : '#fee2e2',
            border: `1.5px solid ${result.missionSuccess ? '#22c55e' : '#ef4444'}`,
            color: result.missionSuccess ? '#166534' : '#991b1b',
            fontWeight: 800,
            fontSize: 11.5,
            textAlign: 'center',
          }}
        >
          {result.missionSuccess ? s.missionCleared : s.missionFailed}
        </div>
      )}

      {result.newlyUnlockedMaps.length > 0 && (
        <div
          style={{
            padding: '4px 11px',
            borderRadius: 10,
            background: '#e0f2fe',
            border: '1.5px solid #0284c7',
            color: '#0369a1',
            fontWeight: 800,
            fontSize: 11.5,
            textAlign: 'center',
          }}
        >
          🗺️ {s.toastMapUnlocked}:{' '}
          {result.newlyUnlockedMaps
            .map((id) => MAP_CATALOG.find((m) => m.id === id)?.name[language])
            .join(', ')}
        </div>
      )}
    </div>
  );

  const BreakdownCard = (
    <div
      className="lake-card"
      style={{
        width: '100%',
        padding: short ? '9px 12px' : '10px 15px',
        display: 'flex',
        flexDirection: 'column',
        gap: short ? 5 : 7,
        fontSize: short ? 12 : 13.5,
        fontWeight: 800,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <DuckIconSVG size={short ? 18 : 22} />
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.dockedDucks}</span>
        </span>
        <span style={{ color: '#15803d', fontSize: short ? 14 : 16 }}>{result.dockedCount}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <span>{s.droppedDucks}</span>
        <span style={{ color: result.droppedCount > 0 ? '#dc2626' : '#64748b' }}>
          {result.droppedCount}
        </span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <span>{s.rareBonus}</span>
        <span style={{ color: '#d97706' }}>+{result.rareBonus}</span>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
        <span>{s.dockBonus}</span>
        <span style={{ color: '#0284c7' }}>+{result.dockSafeBonus}</span>
      </div>
      {result.missionBonus > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
          <span>{s.missionBonus}</span>
          <span style={{ color: '#7c3aed' }}>+{result.missionBonus}</span>
        </div>
      )}

      <hr style={{ border: 'none', borderTop: '2px dashed #e1c695', margin: '2px 0' }} />

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: short ? 15 : 17 }}>
        <span style={{ fontFamily: 'var(--font-display)' }}>{s.totalScore}</span>
        <span style={{ fontFamily: 'var(--font-display)', fontSize: short ? 19 : 23, color: '#b45309' }}>
          {animScore}
        </span>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <CoinIconSVG size={short ? 18 : 22} />
          {s.coinsReward}
        </span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ color: '#d97706', fontSize: short ? 16 : 18, fontWeight: 900 }}>+{animCoins}</span>
          <span style={{ fontSize: 11.5, color: '#785a3a' }}>({totalCoins})</span>
        </div>
      </div>
    </div>
  );

  const ActionButtons = (
    <div style={{ display: 'flex', gap: 8, width: '100%', justifyContent: 'center' }}>
      <GlossyButton
        color="yellow"
        label={s.playAgain}
        icon={<RefreshIconSVG size={short ? 16 : 19} />}
        width={short ? '100%' : 185}
        height={short ? 42 : 48}
        fontSize={short ? 14 : 17}
        onClick={onPlayAgain}
      />
      <GlossyButton
        color="blue"
        label={s.backToMenu}
        icon={<HomeIconSVG size={short ? 16 : 19} />}
        width={short ? '100%' : 185}
        height={short ? 42 : 48}
        fontSize={short ? 14 : 16.5}
        onClick={onBackToMenu}
      />
    </div>
  );

  return (
    <div
      className="ui-interactive"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(10, 34, 58, 0.6)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 10,
        zIndex: 35,
      }}
    >
      <div
        className="lake-panel anim-pop-in"
        style={{
          width: short ? 'min(660px, 95vw)' : 'min(470px, 94vw)',
          maxHeight: 'calc(100dvh - 16px)',
          overflow: 'hidden',
          padding: short ? '14px 16px' : '18px 22px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        {short ? (
          <div
            className="lake-scroll"
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.1fr)',
              gap: 12,
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, minWidth: 0 }}>
              {HeaderAndBadges}
              {ActionButtons}
            </div>
            <div style={{ minWidth: 0 }}>{BreakdownCard}</div>
          </div>
        ) : (
          <div
            className="lake-scroll"
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 10,
            }}
          >
            {HeaderAndBadges}
            {BreakdownCard}
            {ActionButtons}
          </div>
        )}
      </div>
    </div>
  );
};
