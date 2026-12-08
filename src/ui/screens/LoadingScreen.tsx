import React, { useEffect, useRef, useState } from 'react';
import { Language } from '../../types/game';
import { STRINGS } from '../../i18n/strings';
import { DuckPortraitSVG, GameLogoSVG } from '../components/GameIcons';

interface LoadingScreenProps {
  language: Language;
  onComplete: () => void;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ language, onComplete }) => {
  const [progress, setProgress] = useState(0);
  const [fading, setFading] = useState(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const start = performance.now();
    const duration = 680;
    let frame = 0;
    let doneTimer = 0;

    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - start) / duration));
      const eased = 1 - Math.pow(1 - t, 2);
      setProgress(Math.round(eased * 100));
      if (t < 1) {
        frame = requestAnimationFrame(tick);
      } else {
        setFading(true);
        doneTimer = window.setTimeout(() => onCompleteRef.current(), 260);
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      if (doneTimer) window.clearTimeout(doneTimer);
    };
  }, []);

  return (
    <div
      className="ui-interactive"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'linear-gradient(180deg, #52b7ff 0%, #89d8ff 52%, #2ec4d6 100%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 20,
        opacity: fading ? 0 : 1,
        transition: 'opacity 0.26s ease-out',
      }}
    >
      <div className="anim-float">
        <GameLogoSVG language={language} width={320} />
      </div>

      <div style={{ width: 'min(300px, 78vw)', position: 'relative', marginTop: 12 }}>
        <div
          style={{
            position: 'absolute',
            top: -34,
            left: `calc(${progress}% - 20px)`,
            transition: 'left 0.06s linear',
          }}
        >
          <DuckPortraitSVG species="royal" size={40} />
        </div>
        <div
          style={{
            width: '100%',
            height: 20,
            borderRadius: 999,
            background: 'rgba(13, 52, 82, 0.5)',
            border: '3px solid #ffffff',
            padding: 2,
            overflow: 'hidden',
            boxShadow: '0 6px 16px rgba(10, 38, 66, 0.28)',
          }}
        >
          <div
            style={{
              width: `${progress}%`,
              height: '100%',
              borderRadius: 999,
              background: 'linear-gradient(90deg, #ffe24a 0%, #ff9f1c 100%)',
              transition: 'width 0.06s linear',
            }}
          />
        </div>
      </div>

      <div
        style={{
          fontFamily: 'var(--font-display)',
          fontWeight: 700,
          fontSize: 16,
          color: '#ffffff',
          textShadow: '0 2px 6px rgba(10, 42, 72, 0.45)',
        }}
      >
        {STRINGS[language].loadingLake} {progress}%
      </div>

      <div
        style={{
          padding: '4px 14px',
          borderRadius: 999,
          background: 'rgba(11, 41, 68, 0.36)',
          border: '1.5px solid rgba(255, 255, 255, 0.5)',
          fontFamily: 'var(--font-display)',
          fontWeight: 700,
          fontSize: 12.5,
          color: '#fef3c7',
        }}
      >
        {STRINGS[language].authorLabel}: {STRINGS[language].authorName}
      </div>
    </div>
  );
};
