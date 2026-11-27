import React from 'react';
import { Language, UILayoutMode } from '../../types/game';
import { STRINGS } from '../../i18n/strings';
import {
  DuckPortraitSVG,
  HomeIconSVG,
  PlayIconSVG,
  RefreshIconSVG,
  SettingsIconSVG,
} from '../components/GameIcons';
import { GlossyButton } from '../components/SpriteButton';
import { useResponsiveUI } from '../ResponsiveUIManager';

interface PauseMenuProps {
  language: Language;
  uiLayout?: UILayoutMode;
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onBackToMenu: () => void;
}

export const PauseMenu: React.FC<PauseMenuProps> = ({
  language,
  uiLayout = 'auto',
  onResume,
  onRestart,
  onOpenSettings,
  onBackToMenu,
}) => {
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
        padding: 10,
        zIndex: 30,
      }}
    >
      <div
        className="lake-panel anim-pop-in"
        style={{
          width: short ? 'min(450px, 94vw)' : 'min(365px, 92vw)',
          maxHeight: 'calc(100dvh - 16px)',
          overflow: 'hidden',
          padding: short ? '14px 16px 16px' : '22px 24px 24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: short ? 10 : 14,
          position: 'relative',
        }}
      >
        <div
          className="lake-panel-header"
          style={{
            padding: short ? '6px 22px' : '8px 28px',
            marginTop: short ? 0 : -8,
            fontSize: short ? 18 : 22,
            letterSpacing: '0.03em',
            flexShrink: 0,
          }}
        >
          {s.pauseTitle}
        </div>

        {!short && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
            <DuckPortraitSVG species="classic" size={48} />
            <DuckPortraitSVG species="cool" size={48} />
          </div>
        )}

        <div
          className="lake-scroll"
          style={{
            width: '100%',
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            display: short ? 'grid' : 'flex',
            gridTemplateColumns: short ? '1fr 1fr' : undefined,
            flexDirection: short ? undefined : 'column',
            alignItems: 'center',
            gap: short ? 10 : 12,
          }}
        >
          <GlossyButton
            color="yellow"
            label={s.resume}
            icon={<PlayIconSVG size={short ? 18 : 22} />}
            width={short ? '100%' : 246}
            height={short ? 46 : 54}
            fontSize={short ? 15.5 : 19}
            onClick={onResume}
          />
          <GlossyButton
            color="green"
            label={s.restart}
            icon={<RefreshIconSVG size={short ? 18 : 20} />}
            width={short ? '100%' : 246}
            height={short ? 46 : 50}
            fontSize={short ? 15.5 : 18}
            onClick={onRestart}
          />
          <GlossyButton
            color="blue"
            label={s.settings}
            icon={<SettingsIconSVG size={short ? 18 : 22} />}
            width={short ? '100%' : 246}
            height={short ? 46 : 50}
            fontSize={short ? 15.5 : 18}
            onClick={onOpenSettings}
          />
          <GlossyButton
            color="purple"
            label={s.backToMenu}
            icon={<HomeIconSVG size={short ? 18 : 21} />}
            width={short ? '100%' : 246}
            height={short ? 46 : 50}
            fontSize={short ? 15.5 : 18}
            onClick={onBackToMenu}
          />
        </div>
      </div>
    </div>
  );
};
