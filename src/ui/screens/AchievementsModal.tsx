import React, { useState } from 'react';
import { ACHIEVEMENTS, AchievementCategory, AchievementId, SaveData } from '../../types/game';
import { OnlineAchievementItem } from '../../types/online';
import { STRINGS } from '../../i18n/strings';
import { apiRequest } from '../../online/apiClient';
import { BackIconSVG } from '../components/GameIcons';
import { CircleIconButton, GlossyButton } from '../components/SpriteButton';

interface AchievementsModalProps {
  saveData: SaveData;
  onlineAchievements: OnlineAchievementItem[];
  signedIn: boolean;
  onRefreshAchievements: () => Promise<void>;
  onClose: () => void;
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  saveData,
  onlineAchievements,
  signedIn,
  onRefreshAchievements,
  onClose,
}) => {
  const lang = saveData.settings.language;
  const s = STRINGS[lang];
  const [cat, setCat] = useState<'all' | AchievementCategory>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  const onlineMap = new Map(onlineAchievements.map((a) => [a.id, a]));
  const allIds = Object.keys(ACHIEVEMENTS) as AchievementId[];
  const filtered = allIds.filter((id) => cat === 'all' || ACHIEVEMENTS[id].category === cat);

  const handleClaim = async (id: AchievementId) => {
    setBusyId(id);
    try {
      await apiRequest(`/api/achievements/${id}/claim`, {
        method: 'POST',
        body: JSON.stringify({ idempotencyKey: `ach:${id}:${saveData.linkedUserId || 'me'}` }),
      });
      await onRefreshAchievements();
    } finally {
      setBusyId(null);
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
        padding: 14,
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
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <div className="lake-panel-header" style={{ padding: '6px 16px', fontSize: 16 }}>
            🏅 {s.achievementsTitle}
          </div>
          <CircleIconButton icon={<BackIconSVG size={20} />} size={38} onClick={onClose} title={s.close} />
        </div>

        <div style={{ display: 'flex', gap: 6, overflowX: 'auto', flexShrink: 0 }}>
          {(
            [
              ['all', lang === 'vi' ? 'Tất Cả' : 'All'],
              ['basic', lang === 'vi' ? 'Cơ Bản' : 'Basic'],
              ['collection', lang === 'vi' ? 'Sưu Tầm' : 'Collection'],
              ['explore', lang === 'vi' ? 'Khám Phá' : 'Explore'],
              ['multiplayer', 'Multiplayer'],
            ] as ['all' | AchievementCategory, string][]
          ).map(([id, label]) => {
            const active = cat === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setCat(id)}
                style={{
                  flexShrink: 0,
                  padding: '5px 12px',
                  borderRadius: 999,
                  border: `2px solid ${active ? '#0284c7' : '#d6be92'}`,
                  background: active ? '#0284c7' : '#ffffff',
                  color: active ? '#ffffff' : '#5c3317',
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: 12,
                  cursor: 'pointer',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="lake-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingRight: 4 }}>
          {filtered.map((id) => {
            const info = ACHIEVEMENTS[id];
            const srv = onlineMap.get(id);
            const localUnlocked = saveData.unlockedAchievements.includes(id);
            const unlocked = Boolean(srv?.unlockedAt) || localUnlocked;
            const prog = srv ? srv.progress : localUnlocked ? info.target : 0;
            const pct = Math.min(100, Math.round((prog / info.target) * 100));
            const canClaim = Boolean(signedIn && srv?.unlockedAt && !srv.rewardClaimed);

            return (
              <div
                key={id}
                className="lake-card"
                style={{
                  padding: '10px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  background: unlocked ? '#f0fdf4' : '#ffffff',
                  borderColor: unlocked ? '#4ade80' : '#e2c897',
                }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 14 }}>
                      {unlocked ? '🏆' : '🔒'} {info.title[lang]}
                    </span>
                    <span style={{ fontSize: 10.5, fontWeight: 800, padding: '1px 7px', borderRadius: 999, background: '#fef3c7', color: '#92400e' }}>
                      +{info.rewardCoins} 🪙 • +{info.rewardXp} XP
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#6b4e32', marginTop: 2 }}>{info.desc[lang]}</div>
                  <div style={{ height: 7, borderRadius: 999, background: '#e2d5bc', overflow: 'hidden', marginTop: 5, maxWidth: 260 }}>
                    <div style={{ width: `${pct}%`, height: '100%', background: unlocked ? '#22c55e' : '#38bdf8' }} />
                  </div>
                </div>

                <div style={{ flexShrink: 0, textAlign: 'right' }}>
                  {canClaim ? (
                    <GlossyButton color="green" label={busyId === id ? '...' : s.claimRewardBtn} width={116} height={34} fontSize={11.5} disabled={busyId === id} onClick={() => void handleClaim(id)} />
                  ) : (
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: 999,
                        fontSize: 11.5,
                        fontWeight: 800,
                        background: unlocked ? '#dcfce7' : '#f1f5f9',
                        color: unlocked ? '#166534' : '#64748b',
                      }}
                    >
                      {srv?.rewardClaimed || localUnlocked ? s.claimedBadge : s.lockedBadge}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
