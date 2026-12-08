import React from 'react';

export type GlossyColor = 'yellow' | 'blue' | 'purple' | 'green' | 'coral';

interface GlossyButtonProps {
  color: GlossyColor;
  label: string;
  icon?: React.ReactNode;
  width?: number | string;
  height?: number;
  fontSize?: number;
  type?: 'button' | 'submit';
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
  title?: string;
}

export const GlossyButton: React.FC<GlossyButtonProps> = ({
  color,
  label,
  icon,
  width = 230,
  height = 54,
  fontSize = 18,
  type = 'button',
  onClick,
  disabled = false,
  className = '',
  title,
}) => {
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      title={title ?? label}
      className={`glossy-btn glossy-btn--${color} ui-interactive ${className}`}
      style={{ width, height, fontSize }}
    >
      {icon && (
        <span style={{ display: 'inline-flex', alignItems: 'center', position: 'relative', zIndex: 1, flexShrink: 0 }}>
          {icon}
        </span>
      )}
      <span
        style={{
          position: 'relative',
          zIndex: 1,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          minWidth: 0,
        }}
      >
        {label}
      </span>
    </button>
  );
};

interface CircleIconButtonProps {
  icon: React.ReactNode;
  size?: number;
  onClick?: () => void;
  title?: string;
  muted?: boolean;
  className?: string;
}

export const CircleIconButton: React.FC<CircleIconButtonProps> = ({
  icon,
  size = 48,
  onClick,
  title,
  muted = false,
  className = '',
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={title}
      className={`circle-icon-btn ui-interactive ${muted ? 'circle-icon-btn--muted' : ''} ${className}`}
      style={{ width: size, height: size, flexShrink: 0 }}
    >
      <span style={{ display: 'inline-flex', position: 'relative', zIndex: 1 }}>{icon}</span>
    </button>
  );
};

interface HudPillProps {
  icon: React.ReactNode;
  value: React.ReactNode;
  minWidth?: number;
  textColor?: string;
  compact?: boolean;
}

export const HudPill: React.FC<HudPillProps> = ({
  icon,
  value,
  minWidth = 110,
  textColor = '#ffffff',
  compact = false,
}) => {
  return (
    <div
      className={`hud-pill ${compact ? 'hud-pill--compact' : ''}`}
      style={{ minWidth: compact ? Math.min(minWidth, 86) : minWidth }}
    >
      <span style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>{icon}</span>
      <span
        style={{
          flex: 1,
          textAlign: 'center',
          color: textColor,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          minWidth: 0,
        }}
      >
        {value}
      </span>
    </div>
  );
};
