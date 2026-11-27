import React from 'react';
import { Language, UILayoutMode } from '../../types/game';
import { STRINGS } from '../../i18n/strings';
import { BackIconSVG, DuckPortraitSVG, NetIconSVG, WarningIconSVG } from '../components/GameIcons';
import { CircleIconButton } from '../components/SpriteButton';
import { useResponsiveUI } from '../ResponsiveUIManager';

interface GuideModalProps {
  language: Language;
  uiLayout?: UILayoutMode;
  onClose: () => void;
}

export const GuideModal: React.FC<GuideModalProps> = ({ language, uiLayout = 'auto', onClose }) => {
  const s = STRINGS[language];
  const vp = useResponsiveUI(uiLayout);
  const short = vp.height < 480;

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
        padding: short ? 10 : 18,
        zIndex: 45,
      }}
    >
      <div
        className="lake-panel anim-pop-in"
        style={{
          width: 'min(540px, 95vw)',
          maxHeight: 'calc(100dvh - 16px)',
          overflow: 'hidden',
          padding: short ? '12px 16px 14px' : '18px 22px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: short ? 9 : 13,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <div className="lake-panel-header" style={{ padding: '6px 18px', fontSize: short ? 16 : 19 }}>
            {s.guide}
          </div>
          <CircleIconButton icon={<BackIconSVG size={20} />} size={40} onClick={onClose} title={s.close} />
        </div>

        <div className="lake-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 4 }}>
          <div className="lake-card" style={{ padding: '12px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-display)', fontSize: 16, marginBottom: 6 }}>
              <span
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  background: '#0284c7',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <NetIconSVG size={22} />
              </span>
              <span>{s.guideControlsTitle}</span>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, fontWeight: 700, lineHeight: 1.55 }}>
              {s.guideControlsBody.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>

          <div className="lake-card" style={{ padding: '12px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-display)', fontSize: 16, marginBottom: 6 }}>
              <DuckPortraitSVG species="royal" size={32} />
              <span>{s.guideGameplayTitle}</span>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, fontWeight: 700, lineHeight: 1.55 }}>
              {s.guideGameplayBody.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>

          <div className="lake-card" style={{ padding: '12px 14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-display)', fontSize: 16, marginBottom: 6 }}>
              <WarningIconSVG size={26} />
              <span>{s.guideRiskTitle}</span>
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, fontWeight: 700, lineHeight: 1.55 }}>
              {s.guideRiskBody.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>

          <div className="lake-card" style={{ padding: '10px 14px', textAlign: 'center', fontWeight: 800, fontSize: 13 }}>
            DUCK CATCHER 3D • {s.authorLabel}: <span style={{ color: '#b45309' }}>{s.authorName}</span>
          </div>
        </div>
      </div>
    </div>
  );
};
