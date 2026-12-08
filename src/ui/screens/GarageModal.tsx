import React, { useEffect, useRef, useState } from 'react';
import {
  AvatarFrameId,
  BOAT_CATALOG,
  BoatId,
  CosmeticId,
  FLAG_CATALOG,
  FlagId,
  FRAME_CATALOG,
  LAKE_COSMETICS,
  NET_CATALOG,
  NetId,
  SaveData,
  TRAIL_CATALOG,
  TrailId,
} from '../../types/game';
import { STRINGS } from '../../i18n/strings';
import { GarageManager } from '../../game/GarageManager';
import { ProgressionManager } from '../../game/ProgressionManager';
import { BackIconSVG, CoinIconSVG, DuckPortraitSVG } from '../components/GameIcons';
import { CircleIconButton, GlossyButton } from '../components/SpriteButton';
import { useResponsiveUI } from '../ResponsiveUIManager';

interface GarageModalProps {
  saveData: SaveData;
  initialTab?: GarageTab;
  shopTitle?: string;
  onBuyOrEquipBoat: (id: BoatId) => void;
  onUpgradeBoat: (id: BoatId) => void;
  onBuyOrEquipNet: (id: NetId) => void;
  onBuyOrToggleCosmetic: (id: CosmeticId) => void;
  onBuyOrEquipTrail: (id: TrailId) => void;
  onBuyOrEquipFlag: (id: FlagId) => void;
  onBuyOrEquipFrame: (id: AvatarFrameId) => void;
  onClose: () => void;
}

type GarageTab = 'boats' | 'nets' | 'trails' | 'flair';

const StatBar: React.FC<{ label: string; valueText: string; pct: number; color: string }> = ({
  label,
  valueText,
  pct,
  color,
}) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 800 }}>
      <span>{label}</span>
      <span>{valueText}</span>
    </div>
    <div style={{ height: 8, borderRadius: 999, background: '#e2d5bc', overflow: 'hidden' }}>
      <div
        style={{
          width: `${Math.max(8, Math.min(100, pct))}%`,
          height: '100%',
          background: color,
          borderRadius: 999,
          transition: 'width 0.2s ease',
        }}
      />
    </div>
  </div>
);

export const GarageModal: React.FC<GarageModalProps> = ({
  saveData,
  initialTab = 'boats',
  shopTitle,
  onBuyOrEquipBoat,
  onUpgradeBoat,
  onBuyOrEquipNet,
  onBuyOrToggleCosmetic,
  onBuyOrEquipTrail,
  onBuyOrEquipFlag,
  onBuyOrEquipFrame,
  onClose,
}) => {
  const [tab, setTab] = useState<GarageTab>(initialTab);
  const [previewBoat, setPreviewBoat] = useState<BoatId>(saveData.equippedBoat);
  const [previewNet, setPreviewNet] = useState<NetId>(saveData.equippedNet);
  const [pendingBuy, setPendingBuy] = useState<{ label: string; cost: number; run: () => void } | null>(null);
  const studioHostRef = useRef<HTMLDivElement>(null);
  const garageRef = useRef<GarageManager | null>(null);

  const lang = saveData.settings.language;
  const s = STRINGS[lang];
  const vp = useResponsiveUI(saveData.settings.uiLayout);
  const shortScreen = vp.height < 480;

  useEffect(() => {
    const host = studioHostRef.current;
    if (!host) return;
    const mgr = new GarageManager(host);
    garageRef.current = mgr;
    if (tab === 'nets') mgr.showNet(previewNet);
    else mgr.showBoat(previewBoat);

    const onRes = () => mgr.resize();
    window.addEventListener('resize', onRes);
    return () => {
      window.removeEventListener('resize', onRes);
      mgr.dispose();
      garageRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!garageRef.current) return;
    if (tab === 'nets') garageRef.current.showNet(previewNet);
    else if (tab === 'trails') garageRef.current.showCosmeticBoat(saveData.equippedBoat, saveData.equippedTrail, saveData.equippedFlag);
    else garageRef.current.showBoat(previewBoat);
  }, [tab, previewBoat, previewNet, saveData.equippedBoat, saveData.equippedTrail, saveData.equippedFlag]);

  const activeBoatInfo = BOAT_CATALOG.find((b) => b.id === previewBoat) ?? BOAT_CATALOG[0];
  const boatLv = saveData.boatUpgrades[previewBoat] ?? 1;
  const boatOwned = saveData.unlockedBoats.includes(previewBoat);
  const boatEquipped = saveData.equippedBoat === previewBoat;
  const boatUpgCost = ProgressionManager.getBoatUpgradeCost(previewBoat, boatLv);

  const activeNetInfo = NET_CATALOG.find((n) => n.id === previewNet) ?? NET_CATALOG[0];
  const netOwned = saveData.unlockedNets.includes(previewNet);
  const netEquipped = saveData.equippedNet === previewNet;

  return (
    <div
      className="ui-interactive"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(10, 32, 54, 0.62)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
        zIndex: 45,
      }}
    >
      <div
        className="lake-panel anim-pop-in"
        style={{
          width: 'min(880px, 96vw)',
          maxHeight: 'calc(100dvh - 16px)',
          overflow: 'hidden',
          padding: shortScreen ? '10px 12px 12px' : '16px 20px 18px',
          display: 'flex',
          flexDirection: 'column',
          gap: shortScreen ? 7 : 11,
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <div className="lake-panel-header" style={{ padding: '7px 18px', fontSize: 18 }}>
            {shopTitle ?? s.garageBtn}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '4px 12px',
                borderRadius: 999,
                background: '#fef3c7',
                border: '2px solid #f59e0b',
                fontFamily: 'var(--font-display)',
                fontWeight: 700,
              }}
            >
              <CoinIconSVG size={20} />
              <span>{saveData.coins}</span>
            </div>
            <CircleIconButton icon={<BackIconSVG size={22} />} size={42} onClick={onClose} title={s.close} />
          </div>
        </div>

        {/* Category Tabs */}
        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', flexShrink: 0 }}>
          {(
            [
              ['boats', s.boatsTab],
              ['nets', s.netsTab],
              ['trails', s.trailsTab],
              ['flair', s.flairTab],
            ] as [GarageTab, string][]
          ).map(([id, label]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                style={{
                  flex: 1,
                  flexShrink: 0,
                  padding: shortScreen ? '5px 8px' : '7px 8px',
                  borderRadius: 12,
                  border: `2px solid ${active ? '#0284c7' : '#d6be92'}`,
                  background: active ? 'linear-gradient(180deg, #38bdf8 0%, #0284c7 100%)' : '#ffffff',
                  color: active ? '#ffffff' : '#5c3317',
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: shortScreen ? 12 : 13,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div style={{ fontSize: 11, fontWeight: 800, color: '#0369a1', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6, flexShrink: 0 }}>
          <span>🏷️ {tab === 'trails' || tab === 'flair' ? s.cosmeticTag : s.gameplayTag}</span>
          <span>⚖️ {s.fairPlayNote}</span>
        </div>

        {tab === 'boats' || tab === 'nets' ? (
          <div
            style={{
              flex: 1,
              minHeight: 0,
              display: 'grid',
              gridTemplateColumns: shortScreen
                ? 'minmax(0, 1fr) minmax(0, 1fr)'
                : 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: shortScreen ? 9 : 12,
              overflow: shortScreen ? 'hidden' : 'auto',
            }}
            className="lake-scroll"
          >
            {/* Left: Interactive 3D Studio Preview + Selected Item Stats */}
            <div
              className="lake-card lake-scroll"
              style={{
                padding: shortScreen ? 9 : 12,
                display: 'flex',
                flexDirection: 'column',
                gap: shortScreen ? 6 : 9,
                overflowY: shortScreen ? 'auto' : 'visible',
                minHeight: 0,
                minWidth: 0,
              }}
            >
              <div
                style={{
                  position: 'relative',
                  height: shortScreen ? 112 : vp.isLargeMobile ? 220 : 196,
                  flexShrink: 0,
                  borderRadius: 14,
                  background: 'radial-gradient(circle at 50% 35%, #bfeaff 0%, #3d9ad1 100%)',
                  border: '2px solid #7dd3fc',
                  overflow: 'hidden',
                }}
              >
                <div ref={studioHostRef} style={{ width: '100%', height: '100%', cursor: 'grab' }} />
                <span
                  style={{
                    position: 'absolute',
                    bottom: 6,
                    left: '50%',
                    transform: 'translateX(-50%)',
                    padding: '2px 10px',
                    borderRadius: 999,
                    background: 'rgba(15, 23, 42, 0.55)',
                    color: '#ffffff',
                    fontSize: 11,
                    fontWeight: 700,
                    pointerEvents: 'none',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {s.dragRotateHint}
                </span>
              </div>

              {tab === 'boats' ? (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16 }}>
                      {activeBoatInfo.name[lang]}
                    </span>
                    {boatOwned && (
                      <span
                        style={{
                          padding: '2px 10px',
                          borderRadius: 999,
                          background: '#dbeafe',
                          color: '#1d4ed8',
                          fontWeight: 800,
                          fontSize: 12,
                        }}
                      >
                        Lv.{boatLv}/3
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 12, color: '#6b4e32' }}>{activeBoatInfo.desc[lang]}</div>
                  <StatBar
                    label={s.capacityLabel}
                    valueText={`${activeBoatInfo.capacity + (boatLv - 1) * 2} 🦆`}
                    pct={((activeBoatInfo.capacity + (boatLv - 1) * 2) / 44) * 100}
                    color="#22c55e"
                  />
                  <StatBar
                    label={s.speedLabel}
                    valueText={`${(activeBoatInfo.maxSpeed * (1 + (boatLv - 1) * 0.07)).toFixed(1)}`}
                    pct={(activeBoatInfo.maxSpeed / 14) * 100}
                    color="#0ea5e9"
                  />
                  <StatBar
                    label={s.handlingLabel}
                    valueText={`${(activeBoatInfo.stabilityFactor * (1 + (boatLv - 1) * 0.12)).toFixed(2)}x`}
                    pct={(activeBoatInfo.stabilityFactor / 2.1) * 100}
                    color="#f59e0b"
                  />

                  <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                    <GlossyButton
                      color={boatEquipped ? 'green' : boatOwned ? 'blue' : 'yellow'}
                      label={
                        boatEquipped
                          ? s.equipped
                          : boatOwned
                          ? s.equip
                          : `${s.buy} (${activeBoatInfo.cost})`
                      }
                      width="100%"
                      height={42}
                      fontSize={14}
                      disabled={boatEquipped || (!boatOwned && saveData.coins < activeBoatInfo.cost)}
                      onClick={() => {
                        if (boatOwned) {
                          onBuyOrEquipBoat(previewBoat);
                        } else {
                          setPendingBuy({
                            label: activeBoatInfo.name[lang],
                            cost: activeBoatInfo.cost,
                            run: () => onBuyOrEquipBoat(previewBoat),
                          });
                        }
                      }}
                    />
                    {boatOwned && (
                      <GlossyButton
                        color="purple"
                        label={boatLv >= 3 ? s.maxLevel : `${s.upgrade} (${boatUpgCost})`}
                        width="100%"
                        height={42}
                        fontSize={13}
                        disabled={boatLv >= 3 || saveData.coins < boatUpgCost}
                        onClick={() =>
                          setPendingBuy({
                            label: `${activeBoatInfo.name[lang]} Lv.${boatLv + 1}`,
                            cost: boatUpgCost,
                            run: () => onUpgradeBoat(previewBoat),
                          })
                        }
                      />
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16 }}>
                    {activeNetInfo.name[lang]}
                  </div>
                  <div style={{ fontSize: 12, color: '#6b4e32' }}>{activeNetInfo.desc[lang]}</div>
                  <StatBar
                    label={s.hoopLabel}
                    valueText={`${activeNetInfo.catchRadius.toFixed(2)}m`}
                    pct={(activeNetInfo.catchRadius / 4.0) * 100}
                    color="#0ea5e9"
                  />
                  <StatBar
                    label={s.reachLabel}
                    valueText={`${activeNetInfo.catchReach.toFixed(2)}m`}
                    pct={(activeNetInfo.catchReach / 4.2) * 100}
                    color="#22c55e"
                  />
                  <StatBar
                    label={s.swingSpeedLabel}
                    valueText={`${activeNetInfo.cooldown.toFixed(2)}s`}
                    pct={((0.9 - activeNetInfo.cooldown) / 0.55) * 100}
                    color="#f59e0b"
                  />
                  <StatBar
                    label={s.multiCatchLabel}
                    valueText={`${activeNetInfo.maxMultiCatch} 🦆 (+${activeNetInfo.coinBonusPct}% $)`}
                    pct={(activeNetInfo.maxMultiCatch / 3) * 100}
                    color="#a855f7"
                  />

                  <GlossyButton
                    color={netEquipped ? 'green' : netOwned ? 'blue' : 'yellow'}
                    label={
                      netEquipped
                        ? s.equipped
                        : netOwned
                        ? s.equip
                        : `${s.buy} (${activeNetInfo.cost})`
                    }
                    width="100%"
                    height={42}
                    fontSize={14}
                    disabled={netEquipped || (!netOwned && saveData.coins < activeNetInfo.cost)}
                    onClick={() => {
                      if (netOwned) {
                        onBuyOrEquipNet(previewNet);
                      } else {
                        setPendingBuy({
                          label: activeNetInfo.name[lang],
                          cost: activeNetInfo.cost,
                          run: () => onBuyOrEquipNet(previewNet),
                        });
                      }
                    }}
                  />
                </>
              )}
              {pendingBuy && (
                <div
                  style={{
                    marginTop: 6,
                    padding: '7px 10px',
                    borderRadius: 10,
                    background: '#fef3c7',
                    border: '2px solid #f59e0b',
                    display: 'flex',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                  }}
                >
                  <span style={{ fontSize: 11.5, fontWeight: 800, color: '#78350f' }}>
                    {s.confirmBuyPrompt} ({pendingBuy.label}: {pendingBuy.cost} {s.coinsLabel})
                  </span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <GlossyButton
                      color="green"
                      label={s.confirmTradeBtn}
                      width={96}
                      height={30}
                      fontSize={11.5}
                      onClick={() => {
                        pendingBuy.run();
                        setPendingBuy(null);
                      }}
                    />
                    <GlossyButton
                      color="purple"
                      label={s.cancelTradeBtn}
                      width={76}
                      height={30}
                      fontSize={11.5}
                      onClick={() => setPendingBuy(null)}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Right: Scrollable Selector List */}
            <div
              className="lake-scroll"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 7,
                overflowY: shortScreen ? 'auto' : 'visible',
                minHeight: 0,
                minWidth: 0,
                paddingRight: 2,
              }}
            >
              {tab === 'boats'
                ? BOAT_CATALOG.map((b) => {
                    const owned = saveData.unlockedBoats.includes(b.id);
                    const eq = saveData.equippedBoat === b.id;
                    const sel = previewBoat === b.id;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setPreviewBoat(b.id)}
                        className="lake-card"
                        style={{
                          padding: '10px 12px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          cursor: 'pointer',
                          textAlign: 'left',
                          border: sel ? '3px solid #0284c7' : '2px solid #e2c897',
                          background: sel ? '#eef8ff' : '#ffffff',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              width: 36,
                              height: 36,
                              flexShrink: 0,
                              borderRadius: 10,
                              background: `linear-gradient(135deg, ${b.plankColor}, ${b.hullColor})`,
                              border: `3px solid ${b.trimColor}`,
                              boxShadow: `inset 0 0 0 2px ${b.accentColor}`,
                            }}
                          />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div
                              style={{
                                fontFamily: 'var(--font-display)',
                                fontWeight: 700,
                                fontSize: 13.5,
                                color: '#462712',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {b.name[lang]}
                            </div>
                            <div style={{ fontSize: 11, fontWeight: 800, color: '#785a3a' }}>
                              {s.capacityLabel}: {b.capacity} • {owned ? `Lv.${saveData.boatUpgrades[b.id] ?? 1}` : `${b.cost} $`}
                            </div>
                          </div>
                        </div>
                        <span
                          style={{
                            flexShrink: 0,
                            padding: '3px 8px',
                            borderRadius: 999,
                            fontSize: 10.5,
                            fontWeight: 800,
                            background: eq ? '#dcfce7' : owned ? '#e0f2fe' : '#fef3c7',
                            color: eq ? '#166534' : owned ? '#0369a1' : '#b45309',
                          }}
                        >
                          {eq ? s.equipped : owned ? s.owned : `${b.cost} $`}
                        </span>
                      </button>
                    );
                  })
                : NET_CATALOG.map((n) => {
                    const owned = saveData.unlockedNets.includes(n.id);
                    const eq = saveData.equippedNet === n.id;
                    const sel = previewNet === n.id;
                    return (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => setPreviewNet(n.id)}
                        className="lake-card"
                        style={{
                          padding: '10px 12px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          cursor: 'pointer',
                          textAlign: 'left',
                          border: sel ? '3px solid #0284c7' : '2px solid #e2c897',
                          background: sel ? '#eef8ff' : '#ffffff',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              width: 36,
                              height: 36,
                              flexShrink: 0,
                              borderRadius: 10,
                              background: '#0284c7',
                              border: `3.5px solid ${n.hoopColor}`,
                            }}
                          />
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div
                              style={{
                                fontFamily: 'var(--font-display)',
                                fontWeight: 700,
                                fontSize: 13.5,
                                color: '#462712',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}
                            >
                              {n.name[lang]}
                            </div>
                            <div style={{ fontSize: 11, fontWeight: 800, color: '#785a3a' }}>
                              {n.catchRadius.toFixed(1)}m • {n.maxMultiCatch}x • {owned ? s.owned : `${n.cost} $`}
                            </div>
                          </div>
                        </div>
                        <span
                          style={{
                            flexShrink: 0,
                            padding: '3px 8px',
                            borderRadius: 999,
                            fontSize: 10.5,
                            fontWeight: 800,
                            background: eq ? '#dcfce7' : owned ? '#e0f2fe' : '#fef3c7',
                            color: eq ? '#166534' : owned ? '#0369a1' : '#b45309',
                          }}
                        >
                          {eq ? s.equipped : owned ? s.owned : `${n.cost} $`}
                        </span>
                      </button>
                    );
                  })}
            </div>
          </div>
        ) : tab === 'trails' ? (
          <div className="lake-scroll" style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 9 }}>
            <div style={{ fontWeight: 800, fontSize: 13, color: '#5c3317' }}>✨ {s.trailsTab}</div>
            {TRAIL_CATALOG.map((tr) => {
              const owned = saveData.unlockedTrails.includes(tr.id);
              const eq = saveData.equippedTrail === tr.id;
              return (
                <div key={tr.id} className="lake-card" style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 26, height: 26, borderRadius: '50%', background: tr.color, border: '2px solid #5c3317', flexShrink: 0 }} />
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13.5 }}>
                        {tr.name[lang]} <span style={{ fontSize: 10.5, color: '#0369a1' }}>[{tr.rarity.toUpperCase()}]</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: '#6b4e32' }}>{tr.desc[lang]}</div>
                    </div>
                  </div>
                  <GlossyButton color={eq ? 'green' : owned ? 'blue' : 'yellow'} label={eq ? s.equipped : owned ? s.equip : `${s.buy} (${tr.cost})`} width={128} height={36} fontSize={12} disabled={eq || (!owned && saveData.coins < tr.cost)} onClick={() => onBuyOrEquipTrail(tr.id)} />
                </div>
              );
            })}

            {FLAG_CATALOG.map((fl) => {
              const owned = saveData.unlockedFlags.includes(fl.id);
              const eq = saveData.equippedFlag === fl.id;
              return (
                <div key={fl.id} className="lake-card" style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 26, height: 18, borderRadius: 4, background: fl.color, border: '2px solid #5c3317', flexShrink: 0 }} />
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13.5 }}>
                        🚩 {fl.name[lang]} <span style={{ fontSize: 10.5, color: '#0369a1' }}>[{fl.rarity.toUpperCase()}]</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: '#6b4e32' }}>{fl.desc[lang]}</div>
                    </div>
                  </div>
                  <GlossyButton color={eq ? 'green' : owned ? 'blue' : 'yellow'} label={eq ? s.equipped : owned ? s.equip : `${s.buy} (${fl.cost})`} width={128} height={36} fontSize={12} disabled={eq || (!owned && saveData.coins < fl.cost)} onClick={() => onBuyOrEquipFlag(fl.id)} />
                </div>
              );
            })}

            <div style={{ fontWeight: 800, fontSize: 13, color: '#5c3317', marginTop: 4 }}>🖼️ {s.framesTab}</div>
            {FRAME_CATALOG.map((fr) => {
              const owned = saveData.unlockedFrames.includes(fr.id);
              const eq = saveData.avatarFrame === fr.id;
              return (
                <div key={fr.id} className="lake-card" style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 26, height: 26, borderRadius: '50%', border: `4px solid ${fr.borderColor}`, background: '#dff3ff', flexShrink: 0 }} />
                    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13.5 }}>
                      {fr.name[lang]} <span style={{ fontSize: 10.5, color: '#0369a1' }}>[{fr.rarity.toUpperCase()}]</span>
                    </div>
                  </div>
                  <GlossyButton color={eq ? 'green' : owned ? 'blue' : 'yellow'} label={eq ? s.equipped : owned ? s.equip : `${s.buy} (${fr.cost})`} width={128} height={36} fontSize={12} disabled={eq || (!owned && saveData.coins < fr.cost)} onClick={() => onBuyOrEquipFrame(fr.id)} />
                </div>
              );
            })}
          </div>
        ) : (
          <div className="lake-scroll" style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {LAKE_COSMETICS.map((c) => {
              const owned = saveData.unlockedCosmetics.includes(c.id);
              const enabled = saveData.enabledCosmetics.includes(c.id);
              const affordable = saveData.coins >= c.cost;
              return (
                <div
                  key={c.id}
                  className="lake-card"
                  style={{
                    padding: '12px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <DuckPortraitSVG species={c.previewSpecies} size={50} />
                    <div>
                      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14 }}>
                        {c.name[lang]}
                      </div>
                      <div style={{ fontSize: 12, color: '#6b4e32' }}>{c.desc[lang]}</div>
                    </div>
                  </div>

                  <GlossyButton
                    color={enabled ? 'green' : owned ? 'purple' : 'yellow'}
                    label={enabled ? s.enabled : owned ? s.enable : `${s.buy} (${c.cost})`}
                    width={138}
                    height={40}
                    fontSize={13}
                    disabled={!owned && !affordable}
                    onClick={() => onBuyOrToggleCosmetic(c.id)}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
