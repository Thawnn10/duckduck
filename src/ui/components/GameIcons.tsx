import React from 'react';
import { DUCK_CATALOG, DuckSpeciesId, Language } from '../../types/game';

interface IconProps {
  size?: number;
  className?: string;
}

/**
 * Crisp infinite-resolution Vector Logo faithfully recreating "BẮT VỊT Trên Hồ"
 * (yellow duck perched on top, 3D extruded golden-orange lettering, water splashes, wooden plank).
 */
export const GameLogoSVG: React.FC<{ language: Language; width?: number | string }> = ({
  language,
  width = 380,
}) => {
  const mainTitle = language === 'vi' ? 'BẮT VỊT' : 'DUCK CATCHER';
  const subTitle = language === 'vi' ? 'Trên Hồ' : 'Lake Expedition';

  return (
    <svg
      viewBox="0 0 460 225"
      style={{
        width,
        maxWidth: '88vw',
        height: 'auto',
        overflow: 'visible',
        filter: 'drop-shadow(0 12px 22px rgba(10, 40, 70, 0.38))',
      }}
      aria-label={`${mainTitle} - ${subTitle}`}
    >
      <defs>
        <linearGradient id="logoGold" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fff48f" />
          <stop offset="45%" stopColor="#ffcb2b" />
          <stop offset="100%" stopColor="#f27d0c" />
        </linearGradient>
        <linearGradient id="logoWood" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#c57b3d" />
          <stop offset="50%" stopColor="#9d5824" />
          <stop offset="100%" stopColor="#723c15" />
        </linearGradient>
        <linearGradient id="splashBlue" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#7fe2ff" />
          <stop offset="100%" stopColor="#269be8" />
        </linearGradient>
        <linearGradient id="leafGreen" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7ae858" />
          <stop offset="100%" stopColor="#2ea63a" />
        </linearGradient>
      </defs>

      {/* Water Splash Droplets framing the logo */}
      <g>
        <path
          d="M52 108 C22 92 22 70 42 74 C36 52 60 44 74 68 C82 54 102 68 88 94 Z"
          fill="url(#splashBlue)"
          stroke="#ffffff"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <path
          d="M408 106 C438 88 438 66 416 72 C424 48 398 42 384 68 C374 52 356 68 372 94 Z"
          fill="url(#splashBlue)"
          stroke="#ffffff"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <circle cx="34" cy="134" r="9" fill="#5bd4ff" stroke="#ffffff" strokeWidth="3" />
        <circle cx="426" cy="130" r="8" fill="#5bd4ff" stroke="#ffffff" strokeWidth="3" />
        <circle cx="94" cy="46" r="7" fill="#7be2ff" stroke="#ffffff" strokeWidth="2.5" />
        <circle cx="360" cy="42" r="8" fill="#7be2ff" stroke="#ffffff" strokeWidth="2.5" />
      </g>

      {/* Cute green lake leaves peeking behind letters */}
      <path d="M74 148 Q52 128 70 112 Q88 122 92 146 Z" fill="url(#leafGreen)" stroke="#1b6b28" strokeWidth="3.5" />
      <path d="M388 148 Q410 126 390 112 Q372 122 368 146 Z" fill="url(#leafGreen)" stroke="#1b6b28" strokeWidth="3.5" />

      {/* Cute Perched Yellow Duck sitting right on top of the title */}
      <g transform="translate(185, 8)">
        {/* Tail & plump body */}
        <ellipse cx="42" cy="54" rx="30" ry="21" fill="#ffd426" stroke="#7c3a0a" strokeWidth="5" />
        <path d="M12 46 Q2 32 18 36 Z" fill="#ffd426" stroke="#7c3a0a" strokeWidth="4" strokeLinejoin="round" />
        {/* Head */}
        <circle cx="52" cy="30" r="24" fill="#ffe042" stroke="#7c3a0a" strokeWidth="5" />
        {/* Cute crest tuft */}
        <path d="M46 8 Q52 -4 58 8 Q64 2 62 12" fill="#ffe042" stroke="#7c3a0a" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        {/* Glossy highlight on head */}
        <ellipse cx="43" cy="20" rx="8" ry="4.5" fill="#fff8b8" opacity="0.85" transform="rotate(-22 43 20)" />
        {/* Sculpted orange bill */}
        <path
          d="M72 28 Q90 25 90 34 Q90 42 71 40 Z"
          fill="#ff7b1c"
          stroke="#7c3a0a"
          strokeWidth="4.5"
          strokeLinejoin="round"
        />
        {/* Expressive eye + catchlight + blush */}
        <circle cx="62" cy="26" r="5" fill="#18181b" />
        <circle cx="63.8" cy="24.2" r="2" fill="#ffffff" />
        <ellipse cx="56" cy="36" rx="5" ry="3" fill="#ff949e" opacity="0.7" />
        {/* Wing */}
        <path d="M34 50 Q52 46 56 58 Q46 66 32 60 Z" fill="#f2ad14" stroke="#7c3a0a" strokeWidth="3.5" />
      </g>

      {/* Main 3D Extruded Title Text (Shadow -> Thick Brown Outline -> Glossy Gold Fill) */}
      <g transform="translate(230, 134)">
        <text
          textAnchor="middle"
          fontFamily="Fredoka, Nunito, sans-serif"
          fontWeight="800"
          fontSize={language === 'vi' ? 80 : 54}
          fill="#5c2808"
          stroke="#5c2808"
          strokeWidth="22"
          strokeLinejoin="round"
          y="8"
        >
          {mainTitle}
        </text>
        <text
          textAnchor="middle"
          fontFamily="Fredoka, Nunito, sans-serif"
          fontWeight="800"
          fontSize={language === 'vi' ? 80 : 54}
          fill="#ffffff"
          stroke="#ffffff"
          strokeWidth="15"
          strokeLinejoin="round"
          y="0"
        >
          {mainTitle}
        </text>
        <text
          textAnchor="middle"
          fontFamily="Fredoka, Nunito, sans-serif"
          fontWeight="800"
          fontSize={language === 'vi' ? 80 : 54}
          fill="url(#logoGold)"
          stroke="#7c370b"
          strokeWidth="7"
          strokeLinejoin="round"
          paintOrder="stroke"
          y="0"
        >
          {mainTitle}
        </text>
      </g>

      {/* Curved Wooden Plank Banner underneath reading "Trên Hồ" */}
      <g transform="translate(230, 178)">
        <path
          d="M-118 -24 Q0 -34 118 -24 L110 24 Q0 34 -110 24 Z"
          fill="#4a230a"
          transform="translate(0, 5)"
        />
        <path
          d="M-118 -24 Q0 -34 118 -24 L110 24 Q0 34 -110 24 Z"
          fill="url(#logoWood)"
          stroke="#592b0c"
          strokeWidth="5.5"
          strokeLinejoin="round"
        />
        {/* Subtle wood grain lines & brass rivets */}
        <path d="M-96 -12 Q0 -20 96 -12" stroke="rgba(255,224,176,0.28)" strokeWidth="3" fill="none" strokeLinecap="round" />
        <circle cx="-96" cy="0" r="4.5" fill="#f4c14a" stroke="#592b0c" strokeWidth="2" />
        <circle cx="96" cy="0" r="4.5" fill="#f4c14a" stroke="#592b0c" strokeWidth="2" />
        <text
          textAnchor="middle"
          y="10"
          fontFamily="Fredoka, Nunito, sans-serif"
          fontWeight="700"
          fontSize={language === 'vi' ? 32 : 24}
          fill="#fff9eb"
          stroke="#54270a"
          strokeWidth="5"
          paintOrder="stroke"
          strokeLinejoin="round"
        >
          {subTitle}
        </text>
      </g>
    </svg>
  );
};

export const PlayIconSVG: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path
      d="M8 6.5C8 4.8 9.9 3.8 11.4 4.7L26.2 14.2C27.5 15 27.5 17 26.2 17.8L11.4 27.3C9.9 28.2 8 27.2 8 25.5V6.5Z"
      fill="#ffffff"
      stroke="#b45309"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  </svg>
);

export const TrophyIconSVG: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path
      d="M9 5H23V13C23 17.2 19.9 20.5 16 20.5C12.1 20.5 9 17.2 9 13V5Z"
      fill="#ffd43b"
      stroke="#78350f"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path d="M9 8H5.5C5.5 12.5 7 14.5 9.5 15" stroke="#ffd43b" strokeWidth="3" strokeLinecap="round" />
    <path d="M23 8H26.5C26.5 12.5 25 14.5 22.5 15" stroke="#ffd43b" strokeWidth="3" strokeLinecap="round" />
    <rect x="13.5" y="20.5" width="5" height="4.5" fill="#f59e0b" stroke="#78350f" strokeWidth="1.8" />
    <rect x="9.5" y="25" width="13" height="3.5" rx="1.5" fill="#ffd43b" stroke="#78350f" strokeWidth="2" />
  </svg>
);

export const BookIconSVG: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path
      d="M4.5 7.5C4.5 6.4 5.4 5.5 6.5 5.5H12.5C14.4 5.5 16 7 16 8.9V26.5C16 25.2 14.6 24.3 13 24.3H6.5C5.4 24.3 4.5 23.4 4.5 22.3V7.5Z"
      fill="#ffffff"
      stroke="#581c87"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path
      d="M27.5 7.5C27.5 6.4 26.6 5.5 25.5 5.5H19.5C17.6 5.5 16 7 16 8.9V26.5C16 25.2 17.4 24.3 19 24.3H25.5C26.6 24.3 27.5 23.4 27.5 22.3V7.5Z"
      fill="#f3e8ff"
      stroke="#581c87"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
  </svg>
);

export const PauseIconSVG: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <rect x="8" y="6" width="6" height="20" rx="2.5" fill="#ffffff" />
    <rect x="18" y="6" width="6" height="20" rx="2.5" fill="#ffffff" />
  </svg>
);

export const SoundIconSVG: React.FC<IconProps & { muted?: boolean }> = ({ size = 24, muted }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path
      d="M6 12.5H11.5L18.5 6.5V25.5L11.5 19.5H6C5.2 19.5 4.5 18.8 4.5 18V14C4.5 13.2 5.2 12.5 6 12.5Z"
      fill="#ffffff"
    />
    {muted ? (
      <path d="M22 12L28 20M28 12L22 20" stroke="#fecaca" strokeWidth="3" strokeLinecap="round" />
    ) : (
      <>
        <path d="M22 11.5C24 13.2 24 18.8 22 20.5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M25.2 8.5C28.4 12 28.4 20 25.2 23.5" stroke="#ffffff" strokeWidth="2.6" strokeLinecap="round" />
      </>
    )}
  </svg>
);

export const MusicIconSVG: React.FC<IconProps & { muted?: boolean }> = ({ size = 24, muted }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path
      d="M12.5 22.5V8.5L25 6V19.5"
      stroke="#ffffff"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="9.5" cy="23" r="3.6" fill="#ffffff" />
    <circle cx="22" cy="20" r="3.6" fill="#ffffff" />
    {muted && <path d="M6 6L26 26" stroke="#fecaca" strokeWidth="3.2" strokeLinecap="round" />}
  </svg>
);

export const SettingsIconSVG: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path
      d="M14 4.5H18L19 7.8C19.8 8.1 20.6 8.5 21.3 9L24.5 7.6L27.3 10.4L25.9 13.6C26.4 14.3 26.8 15.1 27.1 16L30.4 17V21L27.1 22C26.8 22.9 26.4 23.7 25.9 24.4L27.3 27.6L24.5 30.4L21.3 29C20.6 29.5 19.8 29.9 19 30.2L18 33.5H14L13 30.2C12.2 29.9 11.4 29.5 10.7 29L7.5 30.4L4.7 27.6L6.1 24.4C5.6 23.7 5.2 22.9 4.9 22L1.6 21V17L4.9 16C5.2 15.1 5.6 14.3 6.1 13.6L4.7 10.4L7.5 7.6L10.7 9C11.4 8.5 12.2 8.1 13 7.8L14 4.5Z"
      transform="scale(0.84) translate(3, 1.5)"
      fill="#ffffff"
    />
    <circle cx="16" cy="16" r="4.5" fill="#1b6fd6" />
  </svg>
);

export const HomeIconSVG: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path d="M4.5 15.5L16 5.5L27.5 15.5H24V26H18.5V19.5H13.5V26H8V15.5H4.5Z" fill="#ffffff" strokeLinejoin="round" />
  </svg>
);

export const BackIconSVG: React.FC<IconProps> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path
      d="M15 7L6 16L15 25V19.5H26V12.5H15V7Z"
      fill="#ffffff"
      strokeLinejoin="round"
    />
  </svg>
);

export const AnchorIconSVG: React.FC<IconProps> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <circle cx="16" cy="7.5" r="3" stroke="#ffffff" strokeWidth="2.8" />
    <path d="M16 10.5V26M11 14H21M7 18.5C7 23.2 11 26.5 16 26.5C21 26.5 25 23.2 25 18.5" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" />
  </svg>
);

export const RefreshIconSVG: React.FC<IconProps> = ({ size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <path d="M25.5 16A9.5 9.5 0 1 1 22.5 9" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" />
    <path d="M23 4.5V10.5H17" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const StarIconSVG: React.FC<IconProps> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
    <path
      d="M18 3.5L22.3 12.2L32 13.6L25 20.4L26.6 30L18 25.5L9.4 30L11 20.4L4 13.6L13.7 12.2L18 3.5Z"
      fill="#ffd43b"
      stroke="#9a4e05"
      strokeWidth="2.6"
      strokeLinejoin="round"
    />
    <path d="M18 7.5L20.5 13L26.5 13.8L22 18" stroke="#fff7c2" strokeWidth="2" strokeLinecap="round" opacity="0.85" />
  </svg>
);

export const CoinIconSVG: React.FC<IconProps> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
    <circle cx="18" cy="18" r="14.5" fill="#ffb703" stroke="#8a4706" strokeWidth="2.6" />
    <circle cx="18" cy="18" r="10.2" fill="#ffe059" stroke="#d97706" strokeWidth="2" />
    <ellipse cx="14" cy="12" rx="4" ry="2.2" fill="#fffbeb" opacity="0.85" transform="rotate(-25 14 12)" />
    <text x="18" y="23" textAnchor="middle" fontFamily="Fredoka, sans-serif" fontWeight="700" fontSize="14" fill="#b45309">
      $
    </text>
  </svg>
);

export const ClockIconSVG: React.FC<IconProps> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
    <circle cx="18" cy="18" r="14" fill="#2b95f5" stroke="#ffffff" strokeWidth="2.6" />
    <circle cx="18" cy="18" r="10.2" fill="#eaf6ff" />
    <path d="M18 11.5V18L22.8 20.8" stroke="#165ab5" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="18" cy="18" r="2" fill="#165ab5" />
  </svg>
);

export const WarningIconSVG: React.FC<IconProps> = ({ size = 32 }) => (
  <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
    <path
      d="M16 4.8C16.9 3.2 19.1 3.2 20 4.8L32.8 27.6C33.7 29.2 32.5 31.2 30.7 31.2H5.3C3.5 31.2 2.3 29.2 3.2 27.6L16 4.8Z"
      fill="#ef4444"
      stroke="#ffffff"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
    <rect x="16.2" y="12.5" width="3.6" height="10" rx="1.8" fill="#ffffff" />
    <circle cx="18" cy="26.5" r="2.2" fill="#ffffff" />
  </svg>
);

export const NetIconSVG: React.FC<IconProps> = ({ size = 56 }) => (
  <svg width={size} height={size} viewBox="0 0 64 64" fill="none">
    {/* Handle */}
    <path d="M46 46L57 57" stroke="#ffffff" strokeWidth="5.5" strokeLinecap="round" />
    <path d="M41 41L47 47" stroke="#e2f2ff" strokeWidth="6.5" strokeLinecap="round" />
    {/* Oval Hoop */}
    <ellipse cx="26" cy="26" rx="18" ry="15" transform="rotate(-45 26 26)" stroke="#ffffff" strokeWidth="4.2" fill="rgba(255,255,255,0.16)" />
    {/* Crisp woven diagonal lattice */}
    <g stroke="#ffffff" strokeWidth="1.9" opacity="0.92" strokeLinecap="round">
      <path d="M16 18L34 36" />
      <path d="M21 13L39 31" />
      <path d="M12 24L29 41" />
      <path d="M14 34L35 13" />
      <path d="M19 39L40 18" />
      <path d="M11 28L28 11" />
    </g>
  </svg>
);

export const CheckBadgeSVG: React.FC<IconProps> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <circle cx="16" cy="16" r="13.5" fill="#15803d" stroke="#ffffff" strokeWidth="2.4" />
    <path d="M10 16.5L14.2 20.8L22.5 11.8" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const CrossBadgeSVG: React.FC<IconProps> = ({ size = 28 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none">
    <circle cx="16" cy="16" r="13.5" fill="#991b1b" stroke="#ffffff" strokeWidth="2.4" />
    <path d="M11 11L21 21M21 11L11 21" stroke="#ffffff" strokeWidth="3.4" strokeLinecap="round" />
  </svg>
);

export const DuckIconSVG: React.FC<IconProps> = ({ size = 34 }) => (
  <DuckPortraitSVG species="classic" size={size} />
);

/**
 * Crisp custom Vector Portrait matching every one of the 10 sculpted 3D duck species!
 */
export const DuckPortraitSVG: React.FC<{ species: DuckSpeciesId; size?: number; locked?: boolean }> = ({
  species,
  size = 54,
  locked = false,
}) => {
  const info = DUCK_CATALOG[species];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      style={{
        filter: locked ? 'grayscale(0.9) brightness(0.7)' : 'drop-shadow(0 3px 5px rgba(15, 42, 68, 0.22))',
      }}
    >
      {/* Plump body & upturned tail */}
      <path
        d="M11 39 C7 32 14 29 18 35 C22 33 44 33 47 41 C50 51 39 56 27 56 C15 56 9 49 11 39 Z"
        fill={info.bodyColor}
        stroke="#6b340c"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      {/* Wing */}
      <path
        d="M21 42 C28 39 36 42 36 47 C36 51 27 52 21 48 Z"
        fill={info.wingColor}
        stroke="#6b340c"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Royal velvet cape */}
      {info.accessory === 'crown' && (
        <path d="M13 38 Q22 36 28 45 L14 48 Z" fill="#c1121f" stroke="#6b1019" strokeWidth="2" />
      )}
      {/* Scarf */}
      {info.accessory === 'scarf' && (
        <>
          <rect x="24" y="34" width="21" height="7" rx="3.5" fill="#f04e3e" stroke="#7c1d13" strokeWidth="2.2" />
          <path d="M26 39 L21 50 L29 50 L31 40 Z" fill="#dc3526" stroke="#7c1d13" strokeWidth="2" strokeLinejoin="round" />
        </>
      )}
      {/* Head */}
      <circle cx="36" cy="26" r="14.5" fill={info.bodyColor} stroke="#6b340c" strokeWidth="3.2" />
      {/* Gloss sheen */}
      <ellipse cx="31" cy="19" rx="5.5" ry="3" fill="#ffffff" opacity="0.52" transform="rotate(-24 31 19)" />
      {/* Sculpted Beak */}
      <path
        d="M48 25 C56 23 59 27 58 31 C56 34 49 34 46 31 Z"
        fill={info.beakColor}
        stroke="#6b340c"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Rosy Cheek */}
      <ellipse cx="40" cy="31" rx="3.8" ry="2.2" fill="#ff8fa3" opacity="0.65" />

      {/* Eyes or Cool Shades */}
      {info.accessory === 'cool' ? (
        <g>
          <rect x="33" y="20.5" width="10" height="7.5" rx="3" fill="#111827" stroke="#374151" strokeWidth="1.6" />
          <rect x="44.5" y="20.5" width="8.5" height="7.5" rx="3" fill="#111827" stroke="#374151" strokeWidth="1.6" />
          <path d="M24 23.5H33M43 23.5H45" stroke="#111827" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M35.5 22.5L39 26" stroke="#7dd3fc" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M47 22.5L50 26" stroke="#7dd3fc" strokeWidth="1.6" strokeLinecap="round" />
        </g>
      ) : (
        <g>
          <circle cx="42.5" cy="24.5" r="3.4" fill="#141418" />
          <circle cx="43.6" cy="23.2" r="1.35" fill="#ffffff" />
        </g>
      )}

      {/* Sailor Hat */}
      {info.accessory === 'hat' && (
        <g>
          <path d="M25 14 Q36 4 47 14 Z" fill="#f8fafc" stroke="#1e3a8a" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="24" y="12.5" width="24" height="5" rx="2.5" fill="#1d4ed8" stroke="#1e3a8a" strokeWidth="2" />
          <circle cx="36" cy="7.5" r="2.8" fill="#1d4ed8" />
        </g>
      )}

      {/* Wide Woven Sunhat */}
      {info.accessory === 'sunhat' && (
        <g>
          <ellipse cx="36" cy="14" rx="20" ry="4.5" fill="#f5cf72" stroke="#8a5a14" strokeWidth="2.4" />
          <path d="M25 13 Q36 3 47 13 Z" fill="#f7d988" stroke="#8a5a14" strokeWidth="2.4" />
          <rect x="26" y="11" width="20" height="3.2" rx="1.5" fill="#ff6b6b" />
        </g>
      )}

      {/* Starfish for Aqua Duck */}
      {info.accessory === 'starfish' && (
        <path
          d="M36 5L38 10L43 10.5L39 13.5L40.5 18L36 15.5L31.5 18L33 13.5L29 10.5L34 10Z"
          fill="#ff9f1c"
          stroke="#9a4e05"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
      )}

      {/* Pink Satin Ribbon */}
      {info.accessory === 'ribbon' && (
        <g transform="translate(26, 13) rotate(-22)">
          <ellipse cx="-5" cy="0" rx="5.5" ry="3.5" fill="#e63975" stroke="#881337" strokeWidth="1.8" />
          <ellipse cx="5" cy="0" rx="5.5" ry="3.5" fill="#e63975" stroke="#881337" strokeWidth="1.8" />
          <circle cx="0" cy="0" r="2.8" fill="#ff75a3" stroke="#881337" strokeWidth="1.6" />
        </g>
      )}

      {/* Royal Gold Crown */}
      {info.accessory === 'crown' && (
        <g>
          <path
            d="M25 14L27 4L32.5 9.5L36 2.5L39.5 9.5L45 4L47 14Z"
            fill="#ffd43b"
            stroke="#9a4e05"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <circle cx="36" cy="11" r="2.2" fill="#ef233c" />
        </g>
      )}
    </svg>
  );
};
