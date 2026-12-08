import React, { useEffect, useState } from 'react';
import { MAP_CATALOG, SaveData } from '../../types/game';
import { OnlineLeaderboardRow } from '../../types/online';
import { MODE_LABELS, STRINGS } from '../../i18n/strings';
import { apiRequest } from '../../online/apiClient';
import { BackIconSVG, DuckIconSVG } from '../components/GameIcons';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { CircleIconButton } from '../components/SpriteButton';

interface LeaderboardModalProps {
  saveData: SaveData;
  signedIn: boolean;
  onClose: () => void;
}

type BoardScope = 'weekly' | 'season' | 'alltime' | 'friends' | 'local';

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({ saveData, signedIn, onClose }) => {
  const lang = saveData.settings.language;
  const s = STRINGS[lang];

  const [scope, setScope] = useState<BoardScope>(signedIn ? 'season' : 'local');
  const [modeFilter, setModeFilter] = useState<'race_lake' | 'map_circuit'>('race_lake');
  const [mapFilter, setMapFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [rows, setRows] = useState<OnlineLeaderboardRow[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (scope === 'local' || !signedIn) return;
    let cancelled = false;
    setLoading(true);
    void apiRequest<{ entries: OnlineLeaderboardRow[]; hasMore: boolean; updatedAt: string }>(
      `/api/leaderboard?scope=${scope}&mode=${modeFilter}&mapId=${mapFilter}&page=${page}`,
    )
      .then((res) => {
        if (cancelled) return;
        setRows(res.entries);
        setHasMore(res.hasMore);
        setUpdatedAt(res.updatedAt);
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [scope, modeFilter, mapFilter, page, signedIn]);

  const scopes: [BoardScope, string][] = signedIn
    ? [
        ['weekly', s.scopeWeekly],
        ['season', s.scopeSeason],
        ['alltime', s.scopeAllTime],
        ['friends', s.scopeFriends],
        ['local', s.scopeLocal],
      ]
    : [['local', s.scopeLocal]];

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
        padding: 16,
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
          gap: 9,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <div className="lake-panel-header" style={{ padding: '6px 18px', fontSize: 17 }}>
            {s.leaderboard}
          </div>
          <CircleIconButton icon={<BackIconSVG size={20} />} size={40} onClick={onClose} title={s.close} />
        </div>

        {/* Scope Tabs */}
        <div style={{ display: 'flex', gap: 5, overflowX: 'auto', flexShrink: 0 }}>
          {scopes.map(([id, label]) => {
            const active = scope === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setScope(id);
                  setPage(1);
                }}
                style={{
                  flexShrink: 0,
                  padding: '5px 11px',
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

        {scope !== 'local' && (
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', flexShrink: 0 }}>
            <select
              value={modeFilter}
              onChange={(e) => {
                setModeFilter(e.target.value as 'race_lake' | 'map_circuit');
                setPage(1);
              }}
              style={{ padding: '4px 8px', borderRadius: 9, border: '1.5px solid #d6be92', fontWeight: 700, fontSize: 12 }}
            >
              <option value="race_lake">{s.modeATitle}</option>
              <option value="map_circuit">{s.modeBTitle}</option>
            </select>
            <select
              value={mapFilter}
              onChange={(e) => {
                setMapFilter(e.target.value);
                setPage(1);
              }}
              style={{ padding: '4px 8px', borderRadius: 9, border: '1.5px solid #d6be92', fontWeight: 700, fontSize: 12 }}
            >
              <option value="all">{lang === 'vi' ? 'Tất cả bản đồ' : 'All Maps'}</option>
              {MAP_CATALOG.map((m) => (
                <option key={m.id} value={m.id}>{m.name[lang]}</option>
              ))}
            </select>
            {updatedAt && (
              <span style={{ fontSize: 10.5, fontWeight: 700, color: '#785a3a', marginLeft: 'auto' }}>
                ⏱️ {new Date(updatedAt).toLocaleTimeString()}
              </span>
            )}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, flexShrink: 0 }}>
          <div className="lake-card" style={{ padding: '7px 10px', textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#785a3a' }}>{s.bestLabel}</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 17, color: '#d97706' }}>{saveData.highScore}</div>
          </div>
          <div className="lake-card" style={{ padding: '7px 10px', textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#785a3a' }}>{s.bestHaul}</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 17, color: '#15803d' }}>{saveData.bestDocked}</div>
          </div>
          <div className="lake-card" style={{ padding: '7px 10px', textAlign: 'center' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: '#785a3a' }}>{s.totalRescued}</div>
            <div style={{ fontFamily: 'var(--font-display)', fontSize: 17, color: '#0284c7' }}>{saveData.totalDocked}</div>
          </div>
        </div>

        <div className="lake-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 7, paddingRight: 4 }}>
          {scope === 'local' ? (
            saveData.leaderboard.length === 0 ? (
              <div className="lake-card" style={{ padding: 20, textAlign: 'center', fontWeight: 700, color: '#785a3a' }}>
                {s.noRecordsYet}
              </div>
            ) : (
              saveData.leaderboard.map((entry, idx) => {
                const mName = MAP_CATALOG.find((m) => m.id === entry.mapId)?.name[lang] ?? '';
                const modeLabel = MODE_LABELS[entry.mode]?.[lang] ?? entry.mode;
                return (
                  <div key={entry.id} className="lake-card" style={{ padding: '9px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span style={{ width: 28, height: 28, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-display)', fontWeight: 700, background: idx === 0 ? '#fbbf24' : idx === 1 ? '#cbd5e1' : idx === 2 ? '#fdba74' : '#e2e8f0', color: '#462712' }}>
                        {idx + 1}
                      </span>
                      <div>
                        <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15 }}>
                          {entry.score} {s.scoreLabel}
                        </div>
                        <div style={{ fontSize: 11, fontWeight: 700, color: '#785a3a' }}>
                          {modeLabel} {mName ? `• ${mName}` : ''} • {entry.date}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#15803d' }}>
                      <DuckIconSVG size={24} />
                      <span>{entry.docked}</span>
                    </div>
                  </div>
                );
              })
            )
          ) : loading ? (
            <div className="lake-card" style={{ padding: 20, textAlign: 'center', fontWeight: 800, color: '#0369a1' }}>
              ⏳ Loading...
            </div>
          ) : rows.length === 0 ? (
            <div className="lake-card" style={{ padding: 20, textAlign: 'center', fontWeight: 700, color: '#785a3a' }}>
              {s.noRecordsYet}
            </div>
          ) : (
            rows.map((r) => (
              <div key={r.id} className="lake-card" style={{ padding: '8px 12px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <span style={{ width: 26, height: 26, borderRadius: '50%', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-display)', fontWeight: 700, background: r.rank === 1 ? '#fbbf24' : '#e2e8f0' }}>
                    {r.rank}
                  </span>
                  <PlayerAvatar avatarId={r.profile?.avatar_id} frameId={r.profile?.avatar_frame} size={34} />
                  <div>
                    <div style={{ fontWeight: 800, fontSize: 13 }}>{r.profile?.display_name ?? 'Captain'}</div>
                    <div style={{ fontSize: 11, color: '#785a3a' }}>Lv.{r.profile?.level ?? 1} • 🦆 {r.ducks_caught} • 🏆 {r.wins}</div>
                  </div>
                </div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: 15, color: '#d97706' }}>
                  {r.score} {s.scoreLabel}
                </div>
              </div>
            ))
          )}
        </div>

        {scope !== 'local' && (page > 1 || hasMore) && (
          <div style={{ display: 'flex', justifyContent: 'center', gap: 10, alignItems: 'center', flexShrink: 0 }}>
            <button type="button" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} style={{ padding: '4px 10px', borderRadius: 8, fontWeight: 800 }}>‹</button>
            <span style={{ fontSize: 12, fontWeight: 800 }}>Page {page}</span>
            <button type="button" disabled={!hasMore} onClick={() => setPage((p) => p + 1)} style={{ padding: '4px 10px', borderRadius: 8, fontWeight: 800 }}>›</button>
          </div>
        )}
      </div>
    </div>
  );
};
