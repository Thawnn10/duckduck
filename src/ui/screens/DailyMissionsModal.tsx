import React, { useEffect, useState } from 'react';
import { Language } from '../../types/game';
import { DailyMissionItem } from '../../types/online';
import { STRINGS } from '../../i18n/strings';
import { MissionManager } from '../../game/MissionManager';
import { apiRequest } from '../../online/apiClient';
import { BackIconSVG } from '../components/GameIcons';
import { CircleIconButton, GlossyButton } from '../components/SpriteButton';

interface DailyMissionsModalProps {
  language: Language;
  signedIn: boolean;
  missions: DailyMissionItem[];
  resetUtcIso: string | null;
  streak: { current_streak: number; best_streak: number };
  onRefresh: () => Promise<void>;
  onStartLocalDaily: () => void;
  onOpenAuth: () => void;
  onClose: () => void;
}

function formatUtcCountdown(resetIso: string | null): string {
  const target = resetIso
    ? Date.parse(resetIso)
    : Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate() + 1);
  const diffSec = Math.max(0, Math.floor((target - Date.now()) / 1000));
  const h = Math.floor(diffSec / 3600);
  const m = Math.floor((diffSec % 3600) / 60);
  const s = diffSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const DailyMissionsModal: React.FC<DailyMissionsModalProps> = ({
  language,
  signedIn,
  missions,
  resetUtcIso,
  streak,
  onRefresh,
  onStartLocalDaily,
  onOpenAuth,
  onClose,
}) => {
  const s = STRINGS[language];
  const [countdown, setCountdown] = useState(() => formatUtcCountdown(resetUtcIso));
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setInterval(() => setCountdown(formatUtcCountdown(resetUtcIso)), 1000);
    return () => window.clearInterval(t);
  }, [resetUtcIso]);

  const localDaily = MissionManager.getDailyConfig();

  const handleClaim = async (missionId: string) => {
    setBusyId(missionId);
    try {
      const utcDate = new Date().toISOString().slice(0, 10);
      await apiRequest(`/api/dailies/${missionId}/claim`, {
        method: 'POST',
        body: JSON.stringify({ idempotencyKey: `daily:${utcDate}:${missionId}` }),
      });
      await onRefresh();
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
          width: 'min(580px, 95vw)',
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
            📅 {s.dailiesTitle}
          </div>
          <CircleIconButton icon={<BackIconSVG size={20} />} size={38} onClick={onClose} title={s.close} />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, flexShrink: 0 }}>
          <span style={{ padding: '4px 10px', borderRadius: 999, background: '#e0f2fe', color: '#0369a1', fontWeight: 800, fontSize: 12 }}>
            ⏱️ {s.resetsInUtc}: {countdown} UTC
          </span>
          <span style={{ padding: '4px 10px', borderRadius: 999, background: '#fef3c7', color: '#92400e', fontWeight: 800, fontSize: 12 }}>
            🔥 {s.streakLabel}: {streak.current_streak} (Best: {streak.best_streak})
          </span>
        </div>

        <div className="lake-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingRight: 4 }}>
          {/* Offline / Solo Daily Challenge Card */}
          <div className="lake-card" style={{ padding: '10px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, background: '#eff6ff', borderColor: '#60a5fa' }}>
            <div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13.5, color: '#1d4ed8' }}>
                ⛵ {localDaily.title[language]}
              </div>
              <div style={{ fontSize: 11.5, fontWeight: 700, color: '#334155' }}>
                {language === 'vi' ? 'Chế độ chơi đơn hằng ngày (hoạt động cả khi Offline)' : 'Solo Daily Expedition (works offline too)'}
              </div>
            </div>
            <GlossyButton color="blue" label={s.playNow} width={104} height={36} fontSize={12.5} onClick={onStartLocalDaily} />
          </div>

          {!signedIn ? (
            <div className="lake-card" style={{ padding: 14, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
              <div style={{ fontWeight: 800, fontSize: 12.5, color: '#6b4e32' }}>
                {language === 'vi' ? 'Đăng nhập để đồng bộ 3 nhiệm vụ UTC hằng ngày & chuỗi thưởng.' : 'Sign in to track 3 shared UTC daily missions & streaks.'}
              </div>
              <GlossyButton color="green" label={s.signInBtn} width={144} height={36} fontSize={12.5} onClick={onOpenAuth} />
            </div>
          ) : (
            missions.map((m) => {
              const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
              return (
                <div
                  key={m.missionId}
                  className="lake-card"
                  style={{
                    padding: '10px 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    background: m.completed ? '#f0fdf4' : '#ffffff',
                    borderColor: m.completed ? '#4ade80' : '#e2c897',
                  }}
                >
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13.5 }}>
                      {m.title[language]} ({m.progress}/{m.target})
                    </div>
                    <div style={{ fontSize: 11.5, color: '#6b4e32' }}>{m.desc[language]}</div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: '#b45309', marginTop: 2 }}>
                      +{m.rewardCoins} 🪙 • +{m.rewardXp} XP
                    </div>
                    <div style={{ height: 7, borderRadius: 999, background: '#e2d5bc', overflow: 'hidden', marginTop: 4 }}>
                      <div style={{ width: `${pct}%`, height: '100%', background: m.completed ? '#22c55e' : '#f59e0b' }} />
                    </div>
                  </div>
                  <div style={{ flexShrink: 0 }}>
                    {m.claimed ? (
                      <span style={{ padding: '4px 10px', borderRadius: 999, background: '#dcfce7', color: '#166534', fontWeight: 800, fontSize: 11.5 }}>
                        ✅ {s.claimedBadge}
                      </span>
                    ) : m.completed ? (
                      <GlossyButton color="green" label={busyId === m.missionId ? '...' : s.claimRewardBtn} width={116} height={34} fontSize={11.5} disabled={busyId === m.missionId} onClick={() => void handleClaim(m.missionId)} />
                    ) : (
                      <span style={{ fontSize: 12, fontWeight: 800, color: '#64748b' }}>
                        {m.progress}/{m.target}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
