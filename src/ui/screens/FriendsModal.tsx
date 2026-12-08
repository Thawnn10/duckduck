import React, { useState } from 'react';
import { Language } from '../../types/game';
import { FriendItem, RoomInviteItem } from '../../types/online';
import { STRINGS } from '../../i18n/strings';
import { apiRequest } from '../../online/apiClient';
import { BackIconSVG } from '../components/GameIcons';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { CircleIconButton, GlossyButton } from '../components/SpriteButton';

interface FriendsModalProps {
  language: Language;
  signedIn: boolean;
  friends: FriendItem[];
  incoming: FriendItem[];
  outgoing: FriendItem[];
  blocked: Array<{ userId: string; profile: { username?: string; display_name?: string; avatar_id?: string } | null }>;
  roomInvites: RoomInviteItem[];
  activeRoomCode: string | null;
  activeRoomMode: string | null;
  activeRoomMapId: string | null;
  onRefresh: () => Promise<void>;
  onAcceptRoomInvite: (invite: RoomInviteItem) => Promise<void>;
  onOpenAuth: () => void;
  onClose: () => void;
}

type FriendsTab = 'friends' | 'requests' | 'blocked';

export const FriendsModal: React.FC<FriendsModalProps> = ({
  language,
  signedIn,
  friends,
  incoming,
  outgoing,
  blocked,
  roomInvites,
  activeRoomCode,
  activeRoomMode,
  activeRoomMapId,
  onRefresh,
  onAcceptRoomInvite,
  onOpenAuth,
  onClose,
}) => {
  const s = STRINGS[language];
  const [tab, setTab] = useState<FriendsTab>('friends');
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState<Array<{ id: string; username: string; display_name: string; friend_code: string; avatar_id: string; level: number }>>([]);
  const [reportTarget, setReportTarget] = useState<{ id: string; name: string } | null>(null);
  const [reportReason, setReportReason] = useState('spam');
  const [reportDetails, setReportDetails] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  };

  const handleSearch = async () => {
    if (!signedIn || searchQ.trim().length < 2) return;
    try {
      const res = await apiRequest<{ results: typeof searchResults }>(
        `/api/friends/search?q=${encodeURIComponent(searchQ.trim())}`,
      );
      setSearchResults(res.results);
    } catch {
      showNotice(language === 'vi' ? 'Không tìm được lúc này.' : 'Search unavailable.');
    }
  };

  const sendFriendReq = async (targetUserId: string) => {
    try {
      await apiRequest('/api/friends/request', {
        method: 'POST',
        body: JSON.stringify({ targetUserId }),
      });
      await onRefresh();
      showNotice(language === 'vi' ? 'Đã gửi lời mời kết bạn!' : 'Friend request sent!');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Error');
    }
  };

  const respondFriend = async (friendshipId: string, action: 'accept' | 'decline' | 'cancel') => {
    await apiRequest(`/api/friends/${friendshipId}/respond`, {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    await onRefresh();
  };

  const unfriend = async (friendshipId: string) => {
    await apiRequest(`/api/friends/${friendshipId}`, { method: 'DELETE' });
    await onRefresh();
  };

  const blockUser = async (targetUserId: string) => {
    await apiRequest('/api/friends/block', { method: 'POST', body: JSON.stringify({ targetUserId }) });
    await onRefresh();
    showNotice(language === 'vi' ? 'Đã chặn người chơi.' : 'Player blocked.');
  };

  const unblockUser = async (targetUserId: string) => {
    await apiRequest(`/api/friends/block/${targetUserId}`, { method: 'DELETE' });
    await onRefresh();
  };

  const inviteToRoom = async (recipientId: string) => {
    if (!activeRoomCode) return;
    await apiRequest('/api/invites', {
      method: 'POST',
      body: JSON.stringify({
        recipientId,
        roomCode: activeRoomCode,
        mode: activeRoomMode || 'race_lake',
        mapId: activeRoomMapId || 'green_valley',
      }),
    });
    showNotice(language === 'vi' ? 'Đã gửi lời mời vào phòng!' : 'Room invite sent!');
  };

  const submitReport = async () => {
    if (!reportTarget) return;
    await apiRequest('/api/friends/report', {
      method: 'POST',
      body: JSON.stringify({
        targetUserId: reportTarget.id,
        reason: reportReason,
        contextType: 'profile',
        details: reportDetails.trim() || null,
      }),
    });
    setReportTarget(null);
    setReportDetails('');
    showNotice(language === 'vi' ? 'Đã gửi báo cáo an toàn.' : 'Report submitted.');
  };

  return (
    <div
      className="ui-interactive"
      style={{
        position: 'absolute',
        inset: 0,
        background: 'rgba(10, 32, 54, 0.6)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
        zIndex: 47,
      }}
    >
      <div
        className="lake-panel anim-pop-in"
        style={{
          width: 'min(620px, 95vw)',
          maxHeight: 'calc(100dvh - 16px)',
          overflow: 'hidden',
          padding: '14px 18px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: 9,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <div className="lake-panel-header" style={{ padding: '6px 16px', fontSize: 16 }}>
            {s.friendsTitle}
          </div>
          <CircleIconButton icon={<BackIconSVG size={20} />} size={38} onClick={onClose} title={s.close} />
        </div>

        {!signedIn ? (
          <div className="lake-card" style={{ padding: 18, textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10, alignItems: 'center' }}>
            <div style={{ fontWeight: 800, fontSize: 13.5, color: '#5c3317' }}>{s.offlineModeBanner}</div>
            <GlossyButton color="green" label={s.signInBtn} width={170} height={42} fontSize={14} onClick={onOpenAuth} />
          </div>
        ) : (
          <>
            {toast && (
              <div style={{ padding: '6px 10px', borderRadius: 10, background: '#dcfce7', border: '1.5px solid #22c55e', fontSize: 12, fontWeight: 800, color: '#166534' }}>
                {toast}
              </div>
            )}

            {/* Search Bar */}
            <div style={{ display: 'flex', gap: 7, flexShrink: 0 }}>
              <input
                type="text"
                placeholder={s.searchFriendPlaceholder}
                value={searchQ}
                onChange={(e) => setSearchQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void handleSearch();
                }}
                style={{
                  flex: 1,
                  padding: '8px 11px',
                  borderRadius: 12,
                  border: '2px solid #d6be92',
                  fontWeight: 700,
                  fontSize: 13,
                  userSelect: 'text',
                  WebkitUserSelect: 'text',
                }}
              />
              <GlossyButton color="blue" label="🔍" width={54} height={38} fontSize={15} onClick={() => void handleSearch()} />
            </div>

            {searchResults.length > 0 && (
              <div className="lake-card" style={{ padding: 8, display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 130, overflowY: 'auto' }}>
                {searchResults.map((r) => (
                  <div key={r.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <PlayerAvatar avatarId={r.avatar_id} size={32} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: 12.5 }}>{r.display_name}</div>
                        <div style={{ fontSize: 11, color: '#785a3a' }}>@{r.username} • {r.friend_code}</div>
                      </div>
                    </div>
                    <GlossyButton color="green" label={s.addFriendBtn} width={96} height={30} fontSize={11.5} onClick={() => void sendFriendReq(r.id)} />
                  </div>
                ))}
              </div>
            )}

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              {(
                [
                  ['friends', `${s.friendsTab} (${friends.length})`],
                  ['requests', `${s.requestsTab} (${incoming.length + roomInvites.length})`],
                  ['blocked', `${s.blockedTab} (${blocked.length})`],
                ] as [FriendsTab, string][]
              ).map(([id, label]) => {
                const active = tab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    style={{
                      flex: 1,
                      padding: '6px 8px',
                      borderRadius: 10,
                      border: `2px solid ${active ? '#0284c7' : '#d6be92'}`,
                      background: active ? '#0284c7' : '#ffffff',
                      color: active ? '#ffffff' : '#5c3317',
                      fontFamily: 'var(--font-display)',
                      fontWeight: 700,
                      fontSize: 12.5,
                      cursor: 'pointer',
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Body */}
            <div className="lake-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8, paddingRight: 4 }}>
              {tab === 'friends' &&
                (friends.length === 0 ? (
                  <div className="lake-card" style={{ padding: 16, textAlign: 'center', fontWeight: 700, color: '#785a3a' }}>
                    {language === 'vi' ? 'Chưa có bạn bè. Tìm @username hoặc mã DC-... ở trên nhé!' : 'No friends yet. Search by @username or DC- code above!'}
                  </div>
                ) : (
                  friends.map((f) => (
                    <div key={f.friendshipId} className="lake-card" style={{ padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        <PlayerAvatar
                          avatarId={f.profile.avatar_id}
                          frameId={f.profile.avatar_frame}
                          size={38}
                          onlineStatus={f.profile.status_activity}
                        />
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: 13 }}>{f.profile.display_name}</div>
                          <div style={{ fontSize: 11, color: '#785a3a' }}>
                            @{f.profile.username} • Lv.{f.profile.level} • {f.profile.status_activity}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                        {activeRoomCode && (
                          <GlossyButton color="green" label={s.inviteToRoomBtn} width={96} height={30} fontSize={11} onClick={() => void inviteToRoom(f.profile.id)} />
                        )}
                        <button type="button" onClick={() => void unfriend(f.friendshipId)} style={{ padding: '4px 8px', borderRadius: 8, border: '1.5px solid #cbd5e1', background: '#f8fafc', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>
                          {s.unfriendBtn}
                        </button>
                        <button type="button" onClick={() => void blockUser(f.profile.id)} style={{ padding: '4px 8px', borderRadius: 8, border: '1.5px solid #fca5a5', background: '#fef2f2', color: '#b91c1c', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>
                          {s.blockBtn}
                        </button>
                        <button type="button" onClick={() => setReportTarget({ id: f.profile.id, name: f.profile.display_name })} style={{ padding: '4px 8px', borderRadius: 8, border: '1.5px solid #fde68a', background: '#fffbeb', color: '#92400e', fontSize: 11, fontWeight: 800, cursor: 'pointer' }}>
                          {s.reportBtn}
                        </button>
                      </div>
                    </div>
                  ))
                ))}

              {tab === 'requests' && (
                <>
                  {roomInvites.map((inv) => (
                    <div key={inv.id} className="lake-card" style={{ padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, background: '#f0fdf4', borderColor: '#4ade80' }}>
                      <div>
                        <div style={{ fontWeight: 800, fontSize: 13 }}>🚤 {s.roomCodeLabel}: {inv.room_code}</div>
                        <div style={{ fontSize: 11, color: '#166534' }}>{inv.mode} • {inv.map_id}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <GlossyButton color="green" label={s.acceptBtn} width={86} height={32} fontSize={11.5} onClick={() => void onAcceptRoomInvite(inv)} />
                        <GlossyButton
                          color="coral"
                          label={s.declineBtn}
                          width={74}
                          height={32}
                          fontSize={11.5}
                          onClick={async () => {
                            await apiRequest(`/api/invites/${inv.id}/respond`, { method: 'POST', body: JSON.stringify({ action: 'decline' }) });
                            await onRefresh();
                          }}
                        />
                      </div>
                    </div>
                  ))}
                  {incoming.map((req) => (
                    <div key={req.friendshipId} className="lake-card" style={{ padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <PlayerAvatar avatarId={req.profile.avatar_id} size={34} />
                        <div>
                          <div style={{ fontWeight: 800, fontSize: 13 }}>{req.profile.display_name}</div>
                          <div style={{ fontSize: 11, color: '#785a3a' }}>@{req.profile.username}</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <GlossyButton color="green" label={s.acceptBtn} width={84} height={30} fontSize={11.5} onClick={() => void respondFriend(req.friendshipId, 'accept')} />
                        <GlossyButton color="coral" label={s.declineBtn} width={76} height={30} fontSize={11.5} onClick={() => void respondFriend(req.friendshipId, 'decline')} />
                      </div>
                    </div>
                  ))}
                  {outgoing.map((req) => (
                    <div key={req.friendshipId} className="lake-card" style={{ padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <div style={{ fontSize: 12.5, fontWeight: 700 }}>⏳ {req.profile.display_name} (@{req.profile.username})</div>
                      <GlossyButton color="purple" label={s.cancelBtn} width={82} height={30} fontSize={11.5} onClick={() => void respondFriend(req.friendshipId, 'cancel')} />
                    </div>
                  ))}
                  {roomInvites.length + incoming.length + outgoing.length === 0 && (
                    <div className="lake-card" style={{ padding: 14, textAlign: 'center', fontWeight: 700, color: '#785a3a' }}>
                      {language === 'vi' ? 'Không có lời mời nào đang chờ.' : 'No pending requests or invites.'}
                    </div>
                  )}
                </>
              )}

              {tab === 'blocked' &&
                (blocked.length === 0 ? (
                  <div className="lake-card" style={{ padding: 14, textAlign: 'center', fontWeight: 700, color: '#785a3a' }}>
                    {language === 'vi' ? 'Danh sách chặn trống.' : 'No blocked players.'}
                  </div>
                ) : (
                  blocked.map((b) => (
                    <div key={b.userId} className="lake-card" style={{ padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontWeight: 800, fontSize: 13 }}>
                        {b.profile?.display_name || b.userId.slice(0, 8)} {b.profile?.username ? `(@${b.profile.username})` : ''}
                      </span>
                      <GlossyButton color="blue" label={s.unblockBtn} width={96} height={30} fontSize={11.5} onClick={() => void unblockUser(b.userId)} />
                    </div>
                  ))
                ))}
            </div>

            {reportTarget && (
              <div className="lake-card" style={{ padding: 10, background: '#fffbeb', borderColor: '#f59e0b', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ fontWeight: 800, fontSize: 12.5 }}>{s.reportTitle}: {reportTarget.name}</div>
                <select value={reportReason} onChange={(e) => setReportReason(e.target.value)} style={{ padding: '6px 8px', borderRadius: 8, border: '1.5px solid #d6be92', fontWeight: 700 }}>
                  <option value="spam">Spam</option>
                  <option value="harassment">Harassment</option>
                  <option value="cheating">Cheating</option>
                  <option value="inappropriate_name">Inappropriate Name</option>
                  <option value="voice_abuse">Voice Abuse</option>
                  <option value="other">Other</option>
                </select>
                <input
                  type="text"
                  maxLength={200}
                  placeholder="..."
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  style={{ padding: '6px 8px', borderRadius: 8, border: '1.5px solid #d6be92', userSelect: 'text', WebkitUserSelect: 'text' }}
                />
                <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                  <GlossyButton color="purple" label={s.cancelBtn} width={78} height={30} fontSize={11.5} onClick={() => setReportTarget(null)} />
                  <GlossyButton color="coral" label={s.reportSubmitBtn} width={110} height={30} fontSize={11.5} onClick={() => void submitReport()} />
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
