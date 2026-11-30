import React, { useState } from 'react';
import { DUCK_CATALOG, DUCK_SPECIES_ORDER, MapId, NetId, NPCId, SaveData, WORLD_QUESTS } from '../../types/game';
import { ProgressionManager } from '../../game/ProgressionManager';
import { STRINGS } from '../../i18n/strings';
import { BackIconSVG, CoinIconSVG } from '../components/GameIcons';
import { CircleIconButton, GlossyButton } from '../components/SpriteButton';
import { useResponsiveUI } from '../ResponsiveUIManager';

interface NPCDialogueModalProps {
  npcId: NPCId;
  saveData: SaveData;
  currentMapId: MapId;
  onOpenShop: (tab: 'boats' | 'nets') => void;
  onOpenDuckMarket: () => void;
  onClose: () => void;
}

const NPCPortraitSVG: React.FC<{ npcId: NPCId; size?: number }> = ({ npcId, size = 76 }) => {
  if (npcId === 'boat_builder') {
    return (
      <svg width={size} height={size} viewBox="0 0 80 80">
        <circle cx="40" cy="40" r="38" fill="#dbeafe" stroke="#1e40af" strokeWidth="3.5" />
        <path d="M18 72 C20 55 60 55 62 72 Z" fill="#2563eb" />
        <circle cx="40" cy="36" r="15" fill="#f7c89b" />
        <ellipse cx="40" cy="23" rx="18" ry="6" fill="#0284c7" />
        <rect x="27" y="16" width="26" height="8" rx="4" fill="#0ea5e9" />
        <circle cx="34" cy="35" r="2.2" fill="#1e293b" />
        <circle cx="46" cy="35" r="2.2" fill="#1e293b" />
        <path d="M32 43 Q40 50 48 43 Z" fill="#e2e8f0" />
        <path d="M35 41 Q40 44 45 41" stroke="#7c2d12" strokeWidth="2" fill="none" />
      </svg>
    );
  }
  if (npcId === 'net_maker') {
    return (
      <svg width={size} height={size} viewBox="0 0 80 80">
        <circle cx="40" cy="40" r="38" fill="#ccfbf1" stroke="#0f766e" strokeWidth="3.5" />
        <path d="M18 72 C20 56 60 56 62 72 Z" fill="#14b8a6" />
        <circle cx="40" cy="36" r="15" fill="#f9d2b0" />
        <path d="M24 34 Q26 16 40 16 Q54 16 56 34 Q49 25 40 26 Q31 25 24 34 Z" fill="#3f2718" />
        <ellipse cx="40" cy="18" rx="14" ry="4.5" fill="#fbbf24" />
        <circle cx="34" cy="36" r="2.1" fill="#1e293b" />
        <circle cx="46" cy="36" r="2.1" fill="#1e293b" />
        <circle cx="30" cy="40" r="2.4" fill="#fb7185" opacity="0.55" />
        <circle cx="50" cy="40" r="2.4" fill="#fb7185" opacity="0.55" />
        <path d="M35 43 Q40 47 45 43" stroke="#9f1239" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 80 80">
      <circle cx="40" cy="40" r="38" fill="#fef3c7" stroke="#b45309" strokeWidth="3.5" />
      <path d="M18 72 C20 56 60 56 62 72 Z" fill="#f59e0b" />
      <circle cx="40" cy="37" r="15" fill="#f4bf8e" />
      <polygon points="16,28 40,12 64,28" fill="#fde047" stroke="#b45309" strokeWidth="2.2" />
      <circle cx="34" cy="36" r="2.2" fill="#1e293b" />
      <circle cx="46" cy="36" r="2.2" fill="#1e293b" />
      <path d="M34 44 Q40 49 46 44" stroke="#7c2d12" strokeWidth="2.3" fill="none" strokeLinecap="round" />
    </svg>
  );
};

export const NPCDialogueModal: React.FC<NPCDialogueModalProps> = ({
  npcId,
  saveData,
  currentMapId,
  onOpenShop,
  onOpenDuckMarket,
  onClose,
}) => {
  const [branch, setBranch] = useState<'greet' | 'info'>('greet');
  const lang = saveData.settings.language;
  const s = STRINGS[lang];
  const vp = useResponsiveUI(saveData.settings.uiLayout);
  const shortScreen = vp.height < 480;
  const questDef = WORLD_QUESTS[currentMapId];

  const npcTitle =
    npcId === 'boat_builder'
      ? s.npcBoatBuilderName
      : npcId === 'net_maker'
      ? s.npcNetMakerName
      : s.npcDuckTraderName;

  const shopTitle =
    npcId === 'boat_builder'
      ? s.shopBoatName
      : npcId === 'net_maker'
      ? s.shopNetName
      : s.shopDuckMarketName;

  const greetingText = (() => {
    if (npcId === 'boat_builder') {
      return lang === 'vi'
        ? `Chào thuyền trưởng! Ta là Bác Lâm ở ${s.shopBoatName}. Thuyền chắc khoang rộng mới giữ thăng bằng tốt khi chở nhiều vịt và vượt sóng sang hồ mới!`
        : `Welcome, captain! I am Master Lam at ${s.shopBoatName}. A wider, upgraded hull keeps ducks steady across rough waves.`;
    }
    if (npcId === 'net_maker') {
      return lang === 'vi'
        ? `Rất vui gặp bạn! Mình là Cô Hạnh tại ${s.shopNetName}. Vợt rộng và vợt hai vòng giúp xúc vịt nhanh, còn Vợt Hoàng Kim tăng thêm 25% Xu khi bán vịt đấy!`
        : `Good to see you! I am Miss Hanh at ${s.shopNetName}. Better nets scoop farther, catch multiples, and the Golden Net adds +25% Coins on duck sales!`;
    }
    return lang === 'vi'
      ? `Chào cháu! Chú Tư đây, chủ ${s.shopDuckMarketName}. Hiện trên thuyền cháu đang chở ${saveData.carriedDucks.length} chú vịt. Vào quầy chú cân đo tính Xu sòng phẳng nhé!`
      : `Hey there! Uncle Tu here at ${s.shopDuckMarketName}. You currently have ${saveData.carriedDucks.length} ducks onboard. Bring them to my counter for fair Coin payouts!`;
  })();

  const infoText = (() => {
    if (npcId === 'boat_builder') {
      return lang === 'vi'
        ? 'Mẹo đóng thuyền: Thuyền Đánh Cá (160 Xu) chở 15 vịt, Thuyền Gia Cố (340 Xu) đầm sóng tốt, còn Catamaran (620 Xu) chở tới 30 vịt!'
        : 'Shipwright tip: The Fishing Boat holds 15 ducks, Reinforced Workboat braves storms, and the Twin-Hull Catamaran carries 30 ducks!';
    }
    if (npcId === 'net_maker') {
      return lang === 'vi'
        ? 'Mẹo chọn vợt: Vợt Hai Vòng xúc tới 3 chú vịt một lượt, còn Vợt Hoàng Kim cộng thêm 25% giá thu mua ở Vựa Vịt Bờ Lau!'
        : 'Net tip: Double Hoop scoops 3 ducks in one swing, and the Golden Net boosts duck sell prices by +25%!';
    }
    const samplePrices = (['classic', 'scarf', 'aqua', 'royal'] as const)
      .map((sp) => `${DUCK_CATALOG[sp].name[lang]}: ${ProgressionManager.getDuckSellPrice(sp, currentMapId, saveData.equippedNet as NetId)}`)
      .join(' • ');
    return lang === 'vi'
      ? `Bảng giá tham khảo tại hồ này: ${samplePrices} Xu/con.`
      : `Today's market rates here: ${samplePrices} Coins each.`;
  })();

  return (
    <div
      className="ui-interactive"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(10, 32, 54, 0.52)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: shortScreen ? 10 : 18,
        zIndex: 52,
      }}
    >
      <div
        className="lake-panel anim-pop-in"
        style={{
          width: 'min(640px, 95vw)',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          gap: shortScreen ? 8 : 12,
          padding: shortScreen ? 12 : 18,
          overflowY: 'auto',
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
                  fontSize: shortScreen ? 16 : 20,
                  fontWeight: 700,
                  color: '#7c2d12',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {npcTitle}
              </div>
              <div style={{ fontSize: shortScreen ? 11 : 12.5, fontWeight: 800, color: '#0369a1' }}>
                {shopTitle}
              </div>
            </div>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              padding: '4px 10px',
              borderRadius: 999,
              background: '#fff3c4',
              border: '2px solid #f59e0b',
              fontWeight: 900,
              fontSize: 13,
              color: '#8a3e00',
              flexShrink: 0,
            }}
          >
            <CoinIconSVG size={17} />
            {saveData.coins}
          </div>
        </div>

        {/* NPC Dialogue Bubble */}
        <div
          className="lake-card"
          style={{
            padding: shortScreen ? '10px 12px' : '14px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: shortScreen ? 10 : 14,
          }}
        >
          <div style={{ flexShrink: 0 }}>
            <NPCPortraitSVG npcId={npcId} size={shortScreen ? 56 : 74} />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
            <div style={{ fontSize: shortScreen ? 12.5 : 14, fontWeight: 700, color: '#451a03', lineHeight: 1.42 }}>
              {branch === 'greet' ? greetingText : infoText}
            </div>
            {branch === 'greet' && (
              <div style={{ fontSize: 11.5, fontWeight: 800, color: '#0f766e' }}>
                {s.questTrackerPrefix}: {questDef.title[lang]}
              </div>
            )}
          </div>
        </div>

        {/* Choices */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          {npcId === 'duck_trader' ? (
            <GlossyButton
              color="yellow"
              label={`${s.openMarketBtn} (${saveData.carriedDucks.length})`}
              width={shortScreen ? 190 : 220}
              height={shortScreen ? 38 : 44}
              fontSize={shortScreen ? 13 : 14.5}
              onClick={onOpenDuckMarket}
            />
          ) : (
            <GlossyButton
              color="blue"
              label={s.openShopBtn}
              width={shortScreen ? 176 : 210}
              height={shortScreen ? 38 : 44}
              fontSize={shortScreen ? 13 : 14.5}
              onClick={() => onOpenShop(npcId === 'boat_builder' ? 'boats' : 'nets')}
            />
          )}

          <GlossyButton
            color="green"
            label={
              branch === 'greet'
                ? npcId === 'boat_builder'
                  ? s.askBoatAdviceBtn
                  : npcId === 'net_maker'
                  ? s.askNetAdviceBtn
                  : s.askPriceListBtn
                : lang === 'vi'
                ? `Mục tiêu: ${DUCK_SPECIES_ORDER.length} loài vịt`
                : `${DUCK_SPECIES_ORDER.length} Duck Species`
            }
            width={shortScreen ? 185 : 215}
            height={shortScreen ? 38 : 44}
            fontSize={shortScreen ? 12 : 13}
            onClick={() => setBranch(branch === 'greet' ? 'info' : 'greet')}
          />

          <GlossyButton
            color="purple"
            label={s.farewellBtn}
            width={shortScreen ? 120 : 140}
            height={shortScreen ? 38 : 44}
            fontSize={shortScreen ? 12.5 : 14}
            onClick={onClose}
          />
        </div>
      </div>
    </div>
  );
};
