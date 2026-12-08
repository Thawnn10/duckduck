import React from 'react';
import { AvatarFrameId, DuckSpeciesId, DUCK_SPECIES_ORDER, FRAME_CATALOG } from '../../types/game';
import { DuckPortraitSVG } from './GameIcons';

export const AVATAR_CHOICES: string[] = ['brand_duck', ...DUCK_SPECIES_ORDER];

interface PlayerAvatarProps {
  avatarId?: string;
  avatarUrl?: string | null;
  frameId?: AvatarFrameId;
  size?: number;
  onlineStatus?: 'offline' | 'menu' | 'lobby' | 'playing';
  speaking?: boolean;
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  avatarId = 'brand_duck',
  avatarUrl,
  frameId = 'wood_classic',
  size = 42,
  onlineStatus,
  speaking = false,
}) => {
  const frame = FRAME_CATALOG.find((f) => f.id === frameId) ?? FRAME_CATALOG[0];
  const isDuckSpecies = (DUCK_SPECIES_ORDER as string[]).includes(avatarId);

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        flexShrink: 0,
        borderRadius: '50%',
        border: `${size >= 52 ? 3 : 2.5}px solid ${speaking ? '#4ade80' : frame.borderColor}`,
        background: 'linear-gradient(180deg, #dff3ff 0%, #99d8ff 100%)',
        boxShadow: speaking
          ? '0 0 0 3px rgba(74, 222, 128, 0.48), 0 3px 8px rgba(10, 32, 54, 0.32)'
          : '0 3px 8px rgba(10, 32, 54, 0.28)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'visible',
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          overflow: 'hidden',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt="avatar"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        ) : isDuckSpecies ? (
          <DuckPortraitSVG species={avatarId as DuckSpeciesId} size={Math.round(size * 0.88)} />
        ) : (
          <img
            src="/assets/ui/brand-logo-duck.png"
            alt="Duck Catcher"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        )}
      </div>

      {onlineStatus !== undefined && (
        <span
          aria-label={onlineStatus}
          style={{
            position: 'absolute',
            right: -1,
            bottom: -1,
            width: Math.max(9, Math.round(size * 0.25)),
            height: Math.max(9, Math.round(size * 0.25)),
            borderRadius: '50%',
            border: '2px solid #ffffff',
            background:
              onlineStatus === 'playing'
                ? '#f59e0b'
                : onlineStatus === 'lobby'
                ? '#38bdf8'
                : onlineStatus === 'menu'
                ? '#22c55e'
                : '#94a3b8',
          }}
        />
      )}
    </div>
  );
};
