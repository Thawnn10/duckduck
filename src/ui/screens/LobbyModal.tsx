import React, { useEffect, useState } from 'react';
import {
  BOAT_CATALOG,
  FLAG_CATALOG,
  Language,
  MAP_CATALOG,
  MapId,
  NET_CATALOG,
  SaveData,
  TRAIL_CATALOG,
} from '../../types/game';
import { MultiplayerMode, RoomInviteItem, RoomPrivacy } from '../../types/online';
import { STRINGS } from '../../i18n/strings';
import { OnlineSnapshot, OnlineStore } from '../../online/OnlineStore';
import { BackIconSVG } from '../components/GameIcons';
import { PlayerAvatar } from '../components/PlayerAvatar';
import { RoomChatVoiceBar } from '../components/RoomChatVoiceBar';
import { CircleIconButton, GlossyButton } from '../components/SpriteButton';
import { useResponsiveUI } from '../ResponsiveUIManager';

interface LobbyModalProps {
  language: Language;
  saveData: SaveData;
  online: OnlineSnapshot;
  store: OnlineStore;
  onOpenAuth: () => void;
  onOpenFriends: () => void;
  onClose: () => void;
}

export const LobbyModal: React.FC<LobbyModalProps> = ({
  language,
  saveData,
  online,
  store,
  onOpenAuth,
  onOpenFriends,
  onClose,
}) => {
  const s = STRINGS[language];
  const vp = useResponsiveUI(saveData.settings.uiLayout);
  const compact = vp.isMobile;

  const [mode, setMode] = useState<MultiplayerMode>('race_lake');
  const [mapId, setMapId] = useState<MapId>(saveData.selectedMap || 'green_valley');
  const [privacy, setPrivacy] = useState<RoomPrivacy>('private');
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showOdds, setShowOdds] = useState(false);
  const [copied, setCopied] = useState(false);
  const [countdownSec, setCountdownSec] = useState<number | null>(null);

  useEffect(() => {
    if (!online.countdownEndsAtMs) {
      setCountdownSec(null);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((online.countdownEndsAtMs! - Date.now()) / 1000));
      setCountdownSec(rem);
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [online.countdownEndsAtMs]);

  const sock = store.getRoomClient();
  const isHost = Boolean(online.roomMeta && online.userId === online.roomMeta.hostUserId);
  const selfMember = online.roomMembers.find((m) => m.userId === online.userId);

  const blockReasonText = (code: string | null): string => {
    if (!code) return '';
    if (code === 'NEED_MIN_2_PLAYERS') return language === 'vi' ? 'Cần tối thiểu 2 người để bắt đầu.' : 'Need at least 2 players to start.';
    if (code === 'PLAYERS_NOT_READY') return language === 'vi' ? 'Đang chờ tất cả thành viên bấm Sẵn Sàng.' : 'Waiting for all players to Ready up.';
    if (code === 'PLAYERS_DISCONNECTED') return language === 'vi' ? 'Có thành viên đang mất kết nối.' : 'A player is currently reconnecting.';
    return code;
  };

  const handleCreate = async () => {
    setErrorMsg(null);
    setBusy(true);
    try {
      await store.createAndJoinRoom(mode, mapId, privacy);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'CREATE_FAILED');
    } finally {
      setBusy(false);
    }
  };

  const handleJoin = async (code: string) => {
    setErrorMsg(null);
    setBusy(true);
    try {
      await store.joinRoom(code);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'JOIN_FAILED');
    } finally {
      setBusy(false);
    }
  };

  const handleAcceptInvite = async (inv: RoomInviteItem) => {
    await handleJoin(inv.room_code);
  };

  const copyRoomCode = () => {
    if (!online.roomMeta?.roomCode) return;
    navigator.clipboard?.writeText(online.roomMeta.roomCode).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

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
        padding: compact ? 8 : 14,
        zIndex: 44,
      }}
    >
      <div
        className="lake-panel anim-pop-in"
        style={{
          width: 'min(820px, 96vw)',
          maxHeight: 'calc(100dvh - 16px)',
          overflow: 'hidden',
          padding: compact ? '10px 12px 12px' : '14px 18px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: compact ? 7 : 10,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexShrink: 0 }}>
          <div className="lake-panel-header" style={{ padding: '6px 15px', fontSize: compact ? 14 : 16.5 }}>
            {online.roomMeta ? `${s.roomCodeLabel}: ${online.roomMeta.roomCode}` : s.lobbyTitle}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              type="button"
              onClick={() => setShowOdds((v) => !v)}
              style={{
                padding: '5px 10px',
                borderRadius: 999,
                border: '2px solid #d97706',
                background: '#fef3c7',
                color: '#92400e',
                fontWeight: 800,
                fontSize: 11.5,
                cursor: 'pointer',
              }}
            >
              🎲 {s.itemOddsBtn}
            </button>
            <CircleIconButton
              icon={<BackIconSVG size={20} />}
              size={38}
              onClick={() => {
                if (online.roomMeta) store.leaveRoom();
                onClose();
              }}
              title={s.close}
            />
          </div>
        </div>

        {showOdds && (
          <div className="lake-card" style={{ padding: 10, background: '#fffbeb', borderColor: '#f59e0b', fontSize: 11.5, display: 'grid', gridTemplateColumns: compact ? '1fr' : '1fr 1fr', gap: 6, flexShrink: 0 }}>
            <div><strong>👁️ {s.itemBlindName}:</strong> {s.itemBlindDesc}</div>
            <div><strong>🌊 {s.itemWaveName}:</strong> {s.itemWaveDesc}</div>
            <div><strong>🤏 {s.itemSnatchName}:</strong> {s.itemSnatchDesc}</div>
            <div><strong>🥅 {s.itemJamName}:</strong> {s.itemJamDesc}</div>
          </div>
        )}

        {(errorMsg || online.lastRoomError) && (
          <div style={{ padding: '6px 10px', borderRadius: 10, background: '#fee2e2', border: '1.5px solid #ef4444', color: '#991b1b', fontSize: 12, fontWeight: 800, flexShrink: 0 }}>
            ⚠️ {errorMsg || online.lastRoomError}
          </div>
        )}

        <div className="lake-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 9, paddingRight: 3 }}>
          {!online.userId ? (
            <div className="lake-card" style={{ padding: 18, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
              <div style={{ fontWeight: 800, fontSize: 14, color: '#5c3317' }}>
                {online.configured
                  ? language === 'vi'
                    ? 'Đăng nhập tài khoản để tạo phòng, mời bạn bè và đua Online 2–4 người!'
                    : 'Sign in to create rooms, invite friends, and race 2–4 players online!'
                  : s.offlineModeBanner}
              </div>
              <GlossyButton color="green" label={s.signInBtn} width={170} height={42} fontSize={14} disabled={!online.configured} onClick={onOpenAuth} />
            </div>
          ) : !online.roomMeta ? (
            /* PRE-LOBBY: MODE SELECT + CREATE OR JOIN */
            <>
              <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : '1fr 1fr', gap: 8 }}>
                {(
                  [
                    ['race_lake', s.modeATitle, s.modeADesc, '🦆'],
                    ['map_circuit', s.modeBTitle, s.modeBDesc, '🗺️'],
                  ] as [MultiplayerMode, string, string, string][]
                ).map(([mId, title, desc, icon]) => {
                  const active = mode === mId;
                  return (
                    <button
                      key={mId}
                      type="button"
                      onClick={() => setMode(mId)}
                      className="lake-card"
                      style={{
                        padding: 10,
                        textAlign: 'left',
                        cursor: 'pointer',
                        border: active ? '3px solid #0284c7' : '2px solid #e2c897',
                        background: active ? '#eef8ff' : '#ffffff',
                      }}
                    >
                      <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13.5, color: '#0c4a6e' }}>
                        {icon} {title}
                      </div>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: '#6b4e32', marginTop: 3 }}>{desc}</div>
                    </button>
                  );
                })}
              </div>

              <div className="lake-card" style={{ padding: 10, display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <select value={mapId} onChange={(e) => setMapId(e.target.value as MapId)} style={{ padding: '6px 10px', borderRadius: 10, border: '2px solid #d6be92', fontWeight: 800, fontSize: 12.5 }}>
                    {MAP_CATALOG.map((m) => (
                      <option key={m.id} value={m.id}>{m.name[language]}</option>
                    ))}
                  </select>
                  <select value={privacy} onChange={(e) => setPrivacy(e.target.value as RoomPrivacy)} style={{ padding: '6px 10px', borderRadius: 10, border: '2px solid #d6be92', fontWeight: 800, fontSize: 12.5 }}>
                    <option value="private">{s.privacyPrivate}</option>
                    <option value="friends">{s.privacyFriendsOnly}</option>
                  </select>
                </div>

                <GlossyButton color="green" label={busy ? '...' : s.createRoomBtn} width={166} height={40} fontSize={13.5} disabled={busy} onClick={() => void handleCreate()} />
              </div>

              <div className="lake-card" style={{ padding: 10, display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="text"
                  maxLength={10}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  placeholder={s.roomCodePlaceholder}
                  style={{
                    flex: 1,
                    padding: '8px 11px',
                    borderRadius: 11,
                    border: '2px solid #d6be92',
                    fontWeight: 800,
                    letterSpacing: '0.12em',
                    userSelect: 'text',
                    WebkitUserSelect: 'text',
                  }}
                />
                <GlossyButton color="blue" label={s.joinRoomBtn} width={128} height={38} fontSize={13} disabled={busy || joinCode.trim().length < 4} onClick={() => void handleJoin(joinCode)} />
              </div>

              <div style={{ fontSize: 11, fontWeight: 800, color: '#0369a1', textAlign: 'center' }}>⚖️ {s.fairPlayNote}</div>

              {online.roomInvites.length > 0 && (
                <div className="lake-card" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 6, background: '#f0fdf4', borderColor: '#4ade80' }}>
                  <div style={{ fontWeight: 800, fontSize: 12.5 }}>📩 {s.requestsTab}</div>
                  {online.roomInvites.map((inv) => (
                    <div key={inv.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <span style={{ fontWeight: 700, fontSize: 12 }}>
                        {inv.room_code} • {inv.mode === 'race_lake' ? 'Mode A' : 'Mode B'} ({inv.map_id})
                      </span>
                      <GlossyButton color="green" label={s.acceptBtn} width={92} height={30} fontSize={11.5} onClick={() => void handleAcceptInvite(inv)} />
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            /* ACTIVE ROOM LOBBY (UP TO 4 PLAYERS) */
            <>
              <div className="lake-card" style={{ padding: '8px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 13.5, color: '#0369a1' }}>
                    {online.roomMeta.mode === 'race_lake' ? s.modeATitle : s.modeBTitle}
                  </span>
                  <span style={{ fontSize: 12, fontWeight: 800, color: '#6b4e32' }}>
                    • {MAP_CATALOG.find((m) => m.id === online.roomMeta?.mapId)?.name[language]} • {online.roomPingMs}ms
                  </span>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <GlossyButton color="blue" label={copied ? s.copiedToast : s.copyCodeBtn} width={96} height={32} fontSize={11.5} onClick={copyRoomCode} />
                  <GlossyButton color="purple" label={s.inviteToRoomBtn} width={116} height={32} fontSize={11.5} onClick={onOpenFriends} />
                </div>
              </div>

              {/* 4 Player Slots */}
              <div style={{ display: 'grid', gridTemplateColumns: compact ? '1fr 1fr' : 'repeat(4, minmax(0, 1fr))', gap: 8 }}>
                {[0, 1, 2, 3].map((slotIdx) => {
                  const m = online.roomMembers[slotIdx];
                  if (!m) {
                    return (
                      <div key={slotIdx} className="lake-card" style={{ padding: 10, minHeight: compact ? 88 : 112, display: 'flex', alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed', color: '#94a3b8', fontWeight: 800, fontSize: 12 }}>
                        + Slot {slotIdx + 1}/4
                      </div>
                    );
                  }
                  const slotHost = m.userId === online.roomMeta?.hostUserId;
                  const speaking =
                    m.userId === online.userId
                      ? online.voiceSelfSpeaking
                      : online.voiceSpeakingUsers.includes(m.userId);
                  return (
                    <div
                      key={m.userId}
                      className="lake-card"
                      style={{
                        padding: 9,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 4,
                        border: m.ready ? '2.5px solid #22c55e' : '2px solid #e2c897',
                        background: m.connected ? '#ffffff' : '#f1f5f9',
                      }}
                    >
                      <PlayerAvatar avatarId={m.avatarId} frameId={m.avatarFrame} size={42} onlineStatus={m.connected ? 'lobby' : 'offline'} speaking={speaking} />
                      <div style={{ fontWeight: 800, fontSize: 12, textAlign: 'center', maxWidth: '100%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {slotHost ? '👑 ' : ''}{m.displayName}
                      </div>
                      <div style={{ fontSize: 10.5, fontWeight: 700, color: '#785a3a' }}>
                        ⛵ {m.boatId} • 🥅 {m.netId} • {m.pingMs}ms
                      </div>
                      <div style={{ fontSize: 11, fontWeight: 800, color: m.ready ? '#15803d' : '#b45309' }}>
                        {m.ready ? `✅ ${s.readyBtn}` : '⏳ ...'}
                      </div>
                      {isHost && m.userId !== online.userId && (
                        <button
                          type="button"
                          onClick={() => sock?.send({ type: 'kick_player', targetUserId: m.userId })}
                          style={{ padding: '2px 8px', borderRadius: 8, border: '1px solid #fca5a5', background: '#fef2f2', color: '#b91c1c', fontSize: 10.5, fontWeight: 800, cursor: 'pointer' }}
                        >
                          {s.kickBtn}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Loadout Quick Picker */}
              <div className="lake-card" style={{ padding: 8, display: 'grid', gridTemplateColumns: compact ? '1fr 1fr' : 'repeat(4, minmax(0, 1fr))', gap: 6 }}>
                <select
                  value={selfMember?.boatId || saveData.equippedBoat}
                  onChange={(e) => sock?.send({ type: 'set_loadout', boatId: e.target.value })}
                  style={{ padding: '5px 8px', borderRadius: 9, border: '1.5px solid #d6be92', fontWeight: 700, fontSize: 11.5 }}
                >
                  {BOAT_CATALOG.filter((b) => saveData.unlockedBoats.includes(b.id)).map((b) => (
                    <option key={b.id} value={b.id}>{b.name[language]}</option>
                  ))}
                </select>
                <select
                  value={selfMember?.netId || saveData.equippedNet}
                  onChange={(e) => sock?.send({ type: 'set_loadout', netId: e.target.value })}
                  style={{ padding: '5px 8px', borderRadius: 9, border: '1.5px solid #d6be92', fontWeight: 700, fontSize: 11.5 }}
                >
                  {NET_CATALOG.filter((n) => saveData.unlockedNets.includes(n.id)).map((n) => (
                    <option key={n.id} value={n.id}>{n.name[language]}</option>
                  ))}
                </select>
                <select
                  value={selfMember?.trailId || saveData.equippedTrail}
                  onChange={(e) => sock?.send({ type: 'set_loadout', trailId: e.target.value })}
                  style={{ padding: '5px 8px', borderRadius: 9, border: '1.5px solid #d6be92', fontWeight: 700, fontSize: 11.5 }}
                >
                  {TRAIL_CATALOG.filter((t) => saveData.unlockedTrails.includes(t.id)).map((t) => (
                    <option key={t.id} value={t.id}>{t.name[language]}</option>
                  ))}
                </select>
                <select
                  value={selfMember?.flagId || saveData.equippedFlag}
                  onChange={(e) => sock?.send({ type: 'set_loadout', flagId: e.target.value })}
                  style={{ padding: '5px 8px', borderRadius: 9, border: '1.5px solid #d6be92', fontWeight: 700, fontSize: 11.5 }}
                >
                  {FLAG_CATALOG.filter((f) => saveData.unlockedFlags.includes(f.id)).map((f) => (
                    <option key={f.id} value={f.id}>{f.name[language]}</option>
                  ))}
                </select>
              </div>

              {/* Action Footer */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <GlossyButton color="coral" label={s.leaveRoomBtn} width={122} height={40} fontSize={13} onClick={() => store.leaveRoom()} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {!isHost && (
                    <GlossyButton
                      color={selfMember?.ready ? 'purple' : 'green'}
                      label={selfMember?.ready ? s.unreadyBtn : s.readyBtn}
                      width={142}
                      height={40}
                      fontSize={13.5}
                      onClick={() => sock?.send({ type: 'set_ready', ready: !selfMember?.ready })}
                    />
                  )}
                  {isHost && (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3 }}>
                      <GlossyButton
                        color="yellow"
                        label={s.startMatchBtn}
                        width={168}
                        height={42}
                        fontSize={14}
                        disabled={Boolean(online.startBlockReason)}
                        onClick={() => sock?.send({ type: 'start_match' })}
                      />
                      {online.startBlockReason && (
                        <span style={{ fontSize: 11, fontWeight: 800, color: '#b45309' }}>
                          {blockReasonText(online.startBlockReason)}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Play Together Left Chat & Voice Bar inside Active Lobby */}
      {online.roomMeta && online.userId && (
        <RoomChatVoiceBar
          language={language}
          compact={compact}
          selfUserId={online.userId}
          members={online.roomMembers}
          messages={online.chatMessages}
          socket={sock}
          voiceMgr={store.getVoiceManager()}
          voiceJoined={online.voiceJoined}
          voiceMicMuted={online.voiceMicMuted}
          voiceDeafened={online.voiceDeafened}
          voiceSelfSpeaking={online.voiceSelfSpeaking}
          voiceSpeakingUsers={online.voiceSpeakingUsers}
          voiceError={online.voiceError}
        />
      )}

      {/* Server Countdown Overlay */}
      {countdownSec !== null && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(8, 28, 50, 0.72)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 60,
            color: '#ffffff',
          }}
        >
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 20, fontWeight: 700, color: '#bae6fd' }}>
            {s.countdownTitle}
          </div>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 78, fontWeight: 800, color: '#ffe24a', textShadow: '0 6px 0 #9a4e05' }}>
            {countdownSec > 0 ? countdownSec : 'GO!'}
          </div>
        </div>
      )}
    </div>
  );
};
