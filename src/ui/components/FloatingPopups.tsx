import React from 'react';
import { ToastEvent } from '../../types/game';
import { CheckBadgeSVG, CrossBadgeSVG, StarIconSVG, TrophyIconSVG } from './GameIcons';

interface FloatingPopupsProps {
  toasts: ToastEvent[];
  isMobile?: boolean;
}

export const FloatingPopups: React.FC<FloatingPopupsProps> = ({ toasts, isMobile = false }) => {
  if (toasts.length === 0) return null;

  const iconSize = isMobile ? 16 : 18;

  return (
    <div
      style={{
        position: 'absolute',
        top: isMobile ? 'max(38px, calc(env(safe-area-inset-top) + 34px))' : 58,
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4,
        pointerEvents: 'none',
        zIndex: 28,
        maxWidth: isMobile ? 'min(270px, 56vw)' : '340px',
      }}
    >
      {toasts.map((t) => {
        const cls =
          t.kind === 'drop'
            ? 'toast-card--drop'
            : t.kind === 'bonus'
            ? 'toast-card--bonus'
            : t.kind === 'achievement'
            ? 'toast-card--achievement'
            : 'toast-card--catch';

        const icon =
          t.kind === 'drop' ? (
            <CrossBadgeSVG size={iconSize} />
          ) : t.kind === 'bonus' ? (
            <StarIconSVG size={iconSize} />
          ) : t.kind === 'achievement' ? (
            <TrophyIconSVG size={iconSize} />
          ) : (
            <CheckBadgeSVG size={iconSize} />
          );

        return (
          <div
            key={t.id}
            className={`toast-card ${cls} anim-toast`}
            style={{ maxWidth: '100%' }}
          >
            <span style={{ display: 'inline-flex', position: 'relative', zIndex: 1, flexShrink: 0 }}>
              {icon}
            </span>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 5,
                lineHeight: 1.1,
                position: 'relative',
                zIndex: 1,
                minWidth: 0,
                overflow: 'hidden',
              }}
            >
              <span
                style={{
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: isMobile ? 11 : 12,
                  textShadow: '0 1px 0 rgba(0,0,0,0.32)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {t.title}
              </span>
              {t.subtitle && (
                <span
                  style={{
                    fontSize: isMobile ? 10 : 11,
                    fontWeight: 900,
                    color: '#fffbeb',
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                >
                  {t.subtitle}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};
