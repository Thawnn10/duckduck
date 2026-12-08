import React, { useState } from 'react';
import { AvatarFrameId, FRAME_CATALOG, Language, SaveData } from '../../types/game';
import { OnlineProfile } from '../../types/online';
import { STRINGS } from '../../i18n/strings';
import { apiRequest } from '../../online/apiClient';
import { getSupabaseClient } from '../../online/supabaseClient';
import { BackIconSVG } from '../components/GameIcons';
import { AVATAR_CHOICES, PlayerAvatar } from '../components/PlayerAvatar';
import { CircleIconButton, GlossyButton } from '../components/SpriteButton';

interface ProfileModalProps {
  language: Language;
  saveData: SaveData;
  profile: OnlineProfile | null;
  configured: boolean;
  onUpdateLocalSave: (next: SaveData) => void;
  onRefreshProfile: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenAuth: () => void;
  onClose: () => void;
}

export function xpNeededForLevel(level: number): number {
  return 100 + Math.max(0, level - 1) * 55;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  language,
  saveData,
  profile,
  configured,
  onUpdateLocalSave,
  onRefreshProfile,
  onSignOut,
  onOpenAuth,
  onClose,
}) => {
  const s = STRINGS[language];
  const [displayName, setDisplayName] = useState(profile?.display_name ?? '');
  const [copied, setCopied] = useState(false);
  const [newPass, setNewPass] = useState('');
  const [deleteText, setDeleteText] = useState('');
  const [showDeleteBox, setShowDeleteBox] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const activeAvatar = profile?.avatar_id || saveData.avatarId;
  const activeFrame = (profile?.avatar_frame || saveData.avatarFrame) as AvatarFrameId;
  const level = profile?.level ?? 1;
  const xp = profile?.xp ?? 0;
  const xpNeed = xpNeededForLevel(level);
  const xpPct = Math.min(100, Math.round((xp / xpNeed) * 100));

  const selectAvatar = async (avatarId: string) => {
    onUpdateLocalSave({ ...saveData, avatarId });
    if (profile) {
      await apiRequest('/api/profile/me', { method: 'PATCH', body: JSON.stringify({ avatar_id: avatarId }) }).catch(() => {});
      await onRefreshProfile().catch(() => {});
    }
  };

  const selectFrame = async (frameId: AvatarFrameId) => {
    if (!saveData.unlockedFrames.includes(frameId)) return;
    onUpdateLocalSave({ ...saveData, avatarFrame: frameId });
    if (profile) {
      await apiRequest('/api/profile/me', { method: 'PATCH', body: JSON.stringify({ avatar_frame: frameId }) }).catch(() => {});
      await onRefreshProfile().catch(() => {});
    }
  };

  const handleSaveName = async () => {
    if (!profile) return;
    const trimmed = displayName.trim();
    if (trimmed.length < 2 || trimmed.length > 24) return;
    setBusy(true);
    try {
      await apiRequest('/api/profile/me', { method: 'PATCH', body: JSON.stringify({ display_name: trimmed }) });
      await onRefreshProfile();
      setStatusMsg(language === 'vi' ? 'Đã cập nhật tên!' : 'Display name updated!');
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePrivacy = async (field: keyof OnlineProfile, val: boolean) => {
    if (!profile) return;
    await apiRequest('/api/profile/me', { method: 'PATCH', body: JSON.stringify({ [field]: val }) });
    await onRefreshProfile();
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !profile) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setStatusMsg(language === 'vi' ? 'Chỉ hỗ trợ PNG/JPEG/WebP.' : 'Only PNG/JPEG/WebP allowed.');
      return;
    }
    if (file.size > 512 * 1024) {
      setStatusMsg(language === 'vi' ? 'Ảnh tối đa 512KB.' : 'Max avatar size is 512KB.');
      return;
    }
    const sb = getSupabaseClient();
    if (!sb) return;
    setBusy(true);
    try {
      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      const path = `${profile.id}/avatar.${ext}`;
      const { error } = await sb.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
      if (error) {
        setStatusMsg(error.message);
        return;
      }
      const { data: signed } = await sb.storage.from('avatars').createSignedUrl(path, 60 * 60 * 24 * 30);
      if (signed?.signedUrl) {
        await apiRequest('/api/profile/me', { method: 'PATCH', body: JSON.stringify({ avatar_url: signed.signedUrl }) });
        await onRefreshProfile();
        setStatusMsg(language === 'vi' ? 'Đã cập nhật avatar!' : 'Avatar uploaded!');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async () => {
    const sb = getSupabaseClient();
    if (!sb || newPass.length < 8) {
      setStatusMsg(language === 'vi' ? 'Mật khẩu mới tối thiểu 8 ký tự.' : 'Password must be >= 8 chars.');
      return;
    }
    setBusy(true);
    try {
      const { error } = await sb.auth.updateUser({ password: newPass });
      setStatusMsg(error ? error.message : language === 'vi' ? 'Đã đổi mật khẩu!' : 'Password changed!');
      if (!error) setNewPass('');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteText !== 'DELETE') return;
    setBusy(true);
    try {
      await apiRequest('/api/auth/delete-account', { method: 'POST', body: JSON.stringify({ confirm: 'DELETE' }) });
      await onSignOut();
      onClose();
    } catch {
      setStatusMsg(language === 'vi' ? 'Không thể xóa tài khoản lúc này.' : 'Delete failed.');
    } finally {
      setBusy(false);
    }
  };

  const copyCode = () => {
    if (!profile?.friend_code) return;
    navigator.clipboard?.writeText(profile.friend_code).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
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
        zIndex: 46,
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
            {s.profileTitle}
          </div>
          <CircleIconButton icon={<BackIconSVG size={20} />} size={38} onClick={onClose} title={s.close} />
        </div>

        <div className="lake-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 4 }}>
          {statusMsg && (
            <div style={{ padding: '6px 10px', borderRadius: 10, background: '#e0f2fe', border: '1.5px solid #0284c7', fontSize: 12, fontWeight: 800, color: '#0c4a6e' }}>
              {statusMsg}
            </div>
          )}

          {/* Header Summary Card */}
          <div className="lake-card" style={{ padding: 12, display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <PlayerAvatar
              avatarId={activeAvatar}
              avatarUrl={profile?.avatar_url}
              frameId={activeFrame}
              size={64}
              onlineStatus={profile ? profile.status_activity : 'offline'}
            />
            <div style={{ flex: 1, minWidth: 180 }}>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 17 }}>
                {profile ? profile.display_name : s.guestLabel}
              </div>
              <div style={{ fontSize: 12, fontWeight: 800, color: '#6b4e32' }}>
                {profile ? `@${profile.username} • ${s.friendCodeLabel}: ${profile.friend_code}` : s.offlineModeBanner}
              </div>

              <div style={{ marginTop: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 800 }}>
                  <span>{s.levelLabel} {level}</span>
                  <span>{xp}/{xpNeed} XP</span>
                </div>
                <div style={{ height: 8, borderRadius: 999, background: '#e2d5bc', overflow: 'hidden', marginTop: 2 }}>
                  <div style={{ width: `${xpPct}%`, height: '100%', background: 'linear-gradient(90deg, #38bdf8, #22c55e)' }} />
                </div>
              </div>
            </div>

            {profile ? (
              <GlossyButton color="blue" label={copied ? s.copiedToast : s.copyCodeBtn} width={104} height={36} fontSize={12} onClick={copyCode} />
            ) : (
              <GlossyButton color="green" label={s.signInBtn} width={132} height={38} fontSize={13} onClick={onOpenAuth} disabled={!configured} />
            )}
          </div>

          {/* Stats Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 7 }}>
            {[
              [s.bestLabel, profile ? Math.max(profile.high_score, saveData.highScore) : saveData.highScore, '#d97706'],
              [s.totalRescued, profile ? Math.max(profile.total_ducks_caught, saveData.totalDocked) : saveData.totalDocked, '#0284c7'],
              [s.matchesPlayedLabel, profile?.total_matches ?? saveData.totalRuns, '#7c3aed'],
              [`${s.winsLabel}/${s.lossesLabel}`, `${profile?.wins ?? 0}/${profile?.losses ?? 0}`, '#15803d'],
            ].map(([label, val, col]) => (
              <div key={String(label)} className="lake-card" style={{ padding: '7px 6px', textAlign: 'center' }}>
                <div style={{ fontSize: 10.5, fontWeight: 800, color: '#785a3a' }}>{label}</div>
                <div style={{ fontFamily: 'var(--font-display)', fontSize: 16, fontWeight: 700, color: String(col) }}>{val}</div>
              </div>
            ))}
          </div>

          {/* Avatar & Frame Picker */}
          <div className="lake-card" style={{ padding: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <span style={{ fontWeight: 800, fontSize: 13 }}>Avatar</span>
              {profile && (
                <label style={{ fontSize: 11.5, fontWeight: 800, color: '#0284c7', cursor: 'pointer' }}>
                  + Upload (≤512KB)
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleAvatarUpload} style={{ display: 'none' }} />
                </label>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {AVATAR_CHOICES.map((av) => {
                const active = activeAvatar === av;
                return (
                  <button
                    key={av}
                    type="button"
                    onClick={() => void selectAvatar(av)}
                    style={{
                      padding: 2,
                      borderRadius: '50%',
                      border: active ? '3px solid #0284c7' : '2px solid transparent',
                      background: 'transparent',
                      cursor: 'pointer',
                    }}
                  >
                    <PlayerAvatar avatarId={av} frameId={activeFrame} size={38} />
                  </button>
                );
              })}
            </div>

            <div style={{ fontWeight: 800, fontSize: 12.5, marginTop: 8, marginBottom: 5 }}>Frame</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {FRAME_CATALOG.map((fr) => {
                const unlocked = saveData.unlockedFrames.includes(fr.id);
                const active = activeFrame === fr.id;
                return (
                  <button
                    key={fr.id}
                    type="button"
                    disabled={!unlocked}
                    onClick={() => void selectFrame(fr.id)}
                    style={{
                      padding: '4px 10px',
                      borderRadius: 999,
                      border: `2px solid ${active ? fr.borderColor : '#d6be92'}`,
                      background: active ? '#e0f2fe' : '#ffffff',
                      opacity: unlocked ? 1 : 0.45,
                      fontWeight: 800,
                      fontSize: 11.5,
                      cursor: unlocked ? 'pointer' : 'not-allowed',
                    }}
                  >
                    {fr.name[language]}
                  </button>
                );
              })}
            </div>
          </div>

          {profile && (
            <>
              {/* Display Name & Privacy */}
              <div className="lake-card" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <input
                    type="text"
                    maxLength={24}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    style={{
                      flex: 1,
                      padding: '7px 10px',
                      borderRadius: 10,
                      border: '2px solid #d6be92',
                      fontWeight: 700,
                      userSelect: 'text',
                      WebkitUserSelect: 'text',
                    }}
                  />
                  <GlossyButton color="blue" label={s.confirmTradeBtn} width={96} height={36} fontSize={12.5} disabled={busy} onClick={() => void handleSaveName()} />
                </div>

                <div style={{ fontWeight: 800, fontSize: 12.5, marginTop: 2 }}>{s.privacyTitle}</div>
                {(
                  [
                    ['privacy_show_online', s.privacyShowOnline],
                    ['privacy_allow_friend_requests', s.privacyAllowFriendReq],
                    ['privacy_allow_room_chat', s.privacyAllowChat],
                    ['privacy_allow_voice', s.privacyAllowVoice],
                    ['privacy_public_leaderboard', s.privacyPublicBoard],
                  ] as [keyof OnlineProfile, string][]
                ).map(([key, label]) => {
                  const val = Boolean(profile[key]);
                  return (
                    <div key={String(key)} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, fontWeight: 700 }}>
                      <span>{label}</span>
                      <button
                        type="button"
                        onClick={() => void handleTogglePrivacy(key, !val)}
                        style={{
                          padding: '3px 11px',
                          borderRadius: 999,
                          border: '2px solid #5c3317',
                          background: val ? '#22c55e' : '#94a3b8',
                          color: '#ffffff',
                          fontFamily: 'var(--font-display)',
                          fontSize: 11.5,
                          cursor: 'pointer',
                        }}
                      >
                        {val ? s.on : s.off}
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Password & Account Actions */}
              <div className="lake-card" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    type="password"
                    placeholder={s.newPasswordLabel}
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    style={{
                      flex: 1,
                      padding: '7px 10px',
                      borderRadius: 10,
                      border: '2px solid #d6be92',
                      fontWeight: 700,
                      userSelect: 'text',
                      WebkitUserSelect: 'text',
                    }}
                  />
                  <GlossyButton color="purple" label={s.changePasswordBtn} width={132} height={36} fontSize={12} disabled={busy} onClick={() => void handleChangePassword()} />
                </div>

                <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
                  <GlossyButton color="yellow" label={s.signOutBtn} width={140} height={38} fontSize={13} onClick={() => void onSignOut()} />
                  <GlossyButton color="coral" label={s.deleteAccountBtn} width={140} height={38} fontSize={13} onClick={() => setShowDeleteBox((v) => !v)} />
                </div>

                {showDeleteBox && (
                  <div style={{ padding: 8, borderRadius: 10, background: '#fee2e2', border: '1.5px solid #ef4444', display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ fontSize: 11.5, fontWeight: 800, color: '#991b1b' }}>{s.deleteAccountConfirm}</div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input
                        type="text"
                        value={deleteText}
                        onChange={(e) => setDeleteText(e.target.value)}
                        placeholder="DELETE"
                        style={{ flex: 1, padding: '6px 9px', borderRadius: 8, border: '1.5px solid #dc2626', userSelect: 'text', WebkitUserSelect: 'text' }}
                      />
                      <GlossyButton color="coral" label={s.confirmTradeBtn} width={94} height={34} fontSize={12} disabled={deleteText !== 'DELETE' || busy} onClick={() => void handleDeleteAccount()} />
                    </div>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
