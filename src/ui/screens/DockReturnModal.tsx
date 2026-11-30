import React from 'react';
import { SaveData } from '../../types/game';
import { STRINGS } from '../../i18n/strings';
import { AnchorIconSVG, DuckIconSVG } from '../components/GameIcons';
import { GlossyButton } from '../components/SpriteButton';
import { useResponsiveUI } from '../ResponsiveUIManager';

interface DockReturnModalProps {
  saveData: SaveData;
  onConfirmReturnToMenu: () => void;
  onKeepExploring: () => void;
}

export const DockReturnModal: React.FC<DockReturnModalProps> = ({
  saveData,
  onConfirmReturnToMenu,
  onKeepExploring,
}) => {
  const lang = saveData.settings.language;
  const s = STRINGS[lang];
  const vp = useResponsiveUI(saveData.settings.uiLayout);
  const shortScreen = vp.height < 480;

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
        padding: shortScreen ? 10 : 18,
        zIndex: 55,
      }}
    >
      <div
        className="lake-panel anim-pop-in"
        style={{
          width: 'min(480px, 92vw)',
          padding: shortScreen ? 14 : 22,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: shortScreen ? 10 : 14,
          textAlign: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontFamily: 'var(--font-display)',
            fontSize: shortScreen ? 18 : 22,
            fontWeight: 700,
            color: '#7c2d12',
          }}
        >
          <AnchorIconSVG size={shortScreen ? 22 : 26} />
          <span>{s.dockMenuConfirmTitle}</span>
        </div>

        <div
          className="lake-card"
          style={{
            width: '100%',
            padding: shortScreen ? '10px 12px' : '12px 14px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '4px 12px',
              borderRadius: 999,
              background: '#fef3c7',
              border: '1.5px solid #f59e0b',
              fontWeight: 800,
              fontSize: 13,
              color: '#78350f',
            }}
          >
            <DuckIconSVG size={20} />
            <span>
              {s.duckMarketCarry}: {saveData.carriedDucks.length}
            </span>
          </div>
          <div style={{ fontSize: shortScreen ? 12 : 13.5, fontWeight: 700, color: '#5c3317', lineHeight: 1.4 }}>
            {s.dockMenuConfirmDesc}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, width: '100%', justifyContent: 'center', flexWrap: 'wrap' }}>
          <GlossyButton
            color="blue"
            label={s.keepExploringBtn}
            width={shortScreen ? 150 : 176}
            height={shortScreen ? 40 : 44}
            fontSize={shortScreen ? 13 : 14.5}
            onClick={onKeepExploring}
          />
          <GlossyButton
            color="green"
            label={s.dockReturnToMenuBtn}
            width={shortScreen ? 158 : 186}
            height={shortScreen ? 40 : 44}
            fontSize={shortScreen ? 13 : 14.5}
            onClick={onConfirmReturnToMenu}
          />
        </div>
      </div>
    </div>
  );
};
