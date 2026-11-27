import React from 'react';
import { DUCK_CATALOG, DUCK_SPECIES_ORDER, SaveData } from '../../types/game';
import { STRINGS } from '../../i18n/strings';
import { BackIconSVG, DuckPortraitSVG } from '../components/GameIcons';
import { CircleIconButton } from '../components/SpriteButton';

interface CollectionModalProps {
  saveData: SaveData;
  onClose: () => void;
}

export const CollectionModal: React.FC<CollectionModalProps> = ({ saveData, onClose }) => {
  const lang = saveData.settings.language;
  const s = STRINGS[lang];
  const discovered = DUCK_SPECIES_ORDER.filter((id) => (saveData.collectionCounts[id] ?? 0) > 0).length;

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
          width: 'min(640px, 95vw)',
          maxHeight: 'calc(100dvh - 16px)',
          overflow: 'hidden',
          padding: '14px 18px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <div className="lake-panel-header" style={{ padding: '6px 16px', fontSize: 17, whiteSpace: 'nowrap' }}>
              {s.collection}
            </div>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                background: '#e0f2fe',
                border: '2px solid #38bdf8',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
                fontSize: 12,
                color: '#0369a1',
                whiteSpace: 'nowrap',
              }}
            >
              {discovered} / {DUCK_SPECIES_ORDER.length}
            </span>
          </div>
          <CircleIconButton icon={<BackIconSVG size={20} />} size={40} onClick={onClose} title={s.close} />
        </div>

        <div
          className="lake-scroll"
          style={{
            flex: 1,
            minHeight: 0,
            overflowY: 'auto',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))',
            gap: 10,
            paddingRight: 4,
          }}
        >
          {DUCK_SPECIES_ORDER.map((id) => {
            const info = DUCK_CATALOG[id];
            const count = saveData.collectionCounts[id] ?? 0;
            const unlocked = count > 0;
            const rarityLabel =
              info.rarity === 'rare'
                ? s.rarityRare
                : info.rarity === 'special'
                ? s.raritySpecial
                : s.rarityCommon;
            const rarityColor =
              info.rarity === 'rare'
                ? '#f59e0b'
                : info.rarity === 'special'
                ? '#0284c7'
                : '#16a34a';

            return (
              <div
                key={id}
                className="lake-card"
                style={{
                  padding: '12px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  opacity: unlocked ? 1 : 0.78,
                }}
              >
                <div
                  style={{
                    width: 64,
                    height: 64,
                    borderRadius: 16,
                    background:
                      info.rarity === 'rare'
                        ? 'linear-gradient(180deg, #fef3c7 0%, #fde68a 100%)'
                        : 'linear-gradient(180deg, #dff4ff 0%, #bae6fd 100%)',
                    border: `2px solid ${info.rarity === 'rare' ? '#f59e0b' : '#7dd3fc'}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <DuckPortraitSVG species={id} size={54} locked={!unlocked} />
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 3, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14 }}>
                      {info.name[lang]}
                    </span>
                    <span
                      style={{
                        padding: '2px 7px',
                        borderRadius: 999,
                        background: rarityColor,
                        color: '#ffffff',
                        fontSize: 10,
                        fontWeight: 800,
                      }}
                    >
                      {rarityLabel}
                    </span>
                  </div>
                  <span style={{ fontSize: 12, color: '#6b4e32', lineHeight: 1.3 }}>
                    {info.desc[lang]}
                  </span>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, fontWeight: 800, marginTop: 2 }}>
                    <span style={{ color: '#b45309' }}>+{info.points} {s.scoreLabel}</span>
                    <span style={{ color: unlocked ? '#15803d' : '#64748b' }}>
                      {unlocked ? `${s.caughtTimes}: ${count}` : s.undiscovered}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
