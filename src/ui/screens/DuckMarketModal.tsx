import React, { useMemo, useState } from 'react';
import {
  DUCK_CATALOG,
  DUCK_SPECIES_ORDER,
  DuckSpeciesId,
  MapId,
  NetId,
  SaveData,
} from '../../types/game';
import { ProgressionManager } from '../../game/ProgressionManager';
import { STRINGS } from '../../i18n/strings';
import { BackIconSVG, CoinIconSVG, DuckPortraitSVG } from '../components/GameIcons';
import { CircleIconButton, GlossyButton } from '../components/SpriteButton';
import { useResponsiveUI } from '../ResponsiveUIManager';

interface DuckMarketModalProps {
  saveData: SaveData;
  currentMapId: MapId;
  onSellDucks: (selection: Partial<Record<DuckSpeciesId, number>>) => number;
  onClose: () => void;
}

export const DuckMarketModal: React.FC<DuckMarketModalProps> = ({
  saveData,
  currentMapId,
  onSellDucks,
  onClose,
}) => {
  const [confirmSelection, setConfirmSelection] = useState<Partial<Record<DuckSpeciesId, number>> | null>(null);
  const [lastEarned, setLastEarned] = useState<number | null>(null);

  const lang = saveData.settings.language;
  const s = STRINGS[lang];
  const vp = useResponsiveUI(saveData.settings.uiLayout);
  const shortScreen = vp.height < 480;

  const carriedCounts = useMemo(() => {
    const map: Partial<Record<DuckSpeciesId, number>> = {};
    for (const sp of saveData.carriedDucks) {
      map[sp] = (map[sp] ?? 0) + 1;
    }
    return map;
  }, [saveData.carriedDucks]);

  const carriedSpecies = useMemo(
    () => DUCK_SPECIES_ORDER.filter((sp) => (carriedCounts[sp] ?? 0) > 0),
    [carriedCounts],
  );

  const totalValue = useMemo(() => {
    return carriedSpecies.reduce((sum, sp) => {
      const count = carriedCounts[sp] ?? 0;
      const unit = ProgressionManager.getDuckSellPrice(sp, currentMapId, saveData.equippedNet as NetId);
      return sum + count * unit;
    }, 0);
  }, [carriedSpecies, carriedCounts, currentMapId, saveData.equippedNet]);

  const pendingCoins = useMemo(() => {
    if (!confirmSelection) return 0;
    return Object.entries(confirmSelection).reduce((sum, [k, qty]) => {
      const sp = k as DuckSpeciesId;
      const n = qty ?? 0;
      return sum + n * ProgressionManager.getDuckSellPrice(sp, currentMapId, saveData.equippedNet as NetId);
    }, 0);
  }, [confirmSelection, currentMapId, saveData.equippedNet]);

  const handleConfirmSale = () => {
    if (!confirmSelection) return;
    const earned = onSellDucks(confirmSelection);
    setConfirmSelection(null);
    if (earned > 0) {
      setLastEarned(earned);
    }
  };

  return (
    <div
      className="ui-interactive"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(10, 32, 54, 0.58)',
        backdropFilter: 'blur(5px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: shortScreen ? 8 : 16,
        zIndex: 54,
      }}
    >
      <div
        className="lake-panel anim-pop-in"
        style={{
          width: 'min(740px, 95vw)',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          gap: shortScreen ? 8 : 12,
          padding: shortScreen ? 12 : 18,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <CircleIconButton icon={<BackIconSVG size={19} />} size={shortScreen ? 36 : 42} onClick={onClose} />
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: shortScreen ? 16 : 21,
                  fontWeight: 700,
                  color: '#7c2d12',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {s.shopDuckMarketName}
              </div>
              <div style={{ fontSize: 11.5, fontWeight: 800, color: '#b45309' }}>
                {s.npcDuckTraderName} • {s.duckMarketCarry}: {saveData.carriedDucks.length}
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '5px 12px',
              borderRadius: 999,
              background: '#fff3c4',
              border: '2px solid #f59e0b',
              fontWeight: 900,
              fontSize: 14,
              color: '#8a3e00',
              flexShrink: 0,
            }}
          >
            <CoinIconSVG size={18} />
            {saveData.coins}
          </div>
        </div>

        {lastEarned !== null && lastEarned > 0 && (
          <div
            style={{
              padding: '6px 12px',
              borderRadius: 12,
              background: '#dcfce7',
              border: '2px solid #22c55e',
              color: '#14532d',
              fontWeight: 800,
              fontSize: 12.5,
              textAlign: 'center',
            }}
          >
            {s.tradeSuccessToast} +{lastEarned} {s.coinsLabel}
          </div>
        )}

        {/* Inventory List or Empty State */}
        <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
          {carriedSpecies.length === 0 ? (
            <div
              className="lake-card"
              style={{
                padding: shortScreen ? 16 : 24,
                textAlign: 'center',
                fontWeight: 700,
                fontSize: shortScreen ? 13 : 14.5,
                color: '#6b4e32',
              }}
            >
              {s.duckMarketEmpty}
            </div>
          ) : (
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: shortScreen ? 'repeat(auto-fill, minmax(230px, 1fr))' : 'repeat(auto-fill, minmax(280px, 1fr))',
                gap: 8,
              }}
            >
              {carriedSpecies.map((sp) => {
                const qty = carriedCounts[sp] ?? 0;
                const info = DUCK_CATALOG[sp];
                const unitPrice = ProgressionManager.getDuckSellPrice(sp, currentMapId, saveData.equippedNet as NetId);
                return (
                  <div
                    key={sp}
                    className="lake-card"
                    style={{
                      padding: '8px 10px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <DuckPortraitSVG
                        species={sp}
                        size={shortScreen ? 36 : 42}
                      />
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontFamily: 'var(--font-display)',
                            fontWeight: 700,
                            fontSize: 13.5,
                            color: '#451a03',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {info.name[lang]} x{qty}
                        </div>
                        <div style={{ fontSize: 11.5, fontWeight: 800, color: '#b45309' }}>
                          {s.duckMarketUnitPrice}: {unitPrice} {s.coinsLabel}
                        </div>
                      </div>
                    </div>

                    <GlossyButton
                      color="green"
                      label={`${s.sellOneSpeciesBtn} (+${qty * unitPrice})`}
                      width={shortScreen ? 112 : 126}
                      height={34}
                      fontSize={11.5}
                      onClick={() => setConfirmSelection({ [sp]: qty })}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Inline Confirmation Guard or Sell All Footer */}
        {confirmSelection ? (
          <div
            style={{
              padding: '9px 12px',
              borderRadius: 14,
              background: '#fef3c7',
              border: '2px solid #f59e0b',
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <div style={{ fontSize: 12.5, fontWeight: 800, color: '#78350f' }}>
              {s.confirmSalePrompt} (+{pendingCoins} {s.coinsLabel})
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <GlossyButton
                color="green"
                label={s.confirmTradeBtn}
                width={118}
                height={36}
                fontSize={13}
                onClick={handleConfirmSale}
              />
              <GlossyButton
                color="purple"
                label={s.cancelTradeBtn}
                width={94}
                height={36}
                fontSize={13}
                onClick={() => setConfirmSelection(null)}
              />
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ fontSize: shortScreen ? 12.5 : 14, fontWeight: 800, color: '#5c3317' }}>
              {s.duckMarketTotalValue}:{' '}
              <span style={{ color: '#b45309', fontSize: shortScreen ? 14 : 16 }}>
                {totalValue} {s.coinsLabel}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              {carriedSpecies.length > 0 && (
                <GlossyButton
                  color="yellow"
                  label={`${s.sellAllDucksBtn} (+${totalValue})`}
                  width={shortScreen ? 175 : 210}
                  height={shortScreen ? 38 : 42}
                  fontSize={shortScreen ? 12.5 : 14}
                  onClick={() => setConfirmSelection({ ...carriedCounts })}
                />
              )}
              <GlossyButton
                color="blue"
                label={s.farewellBtn}
                width={shortScreen ? 102 : 120}
                height={shortScreen ? 38 : 42}
                fontSize={shortScreen ? 12.5 : 13.5}
                onClick={onClose}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
