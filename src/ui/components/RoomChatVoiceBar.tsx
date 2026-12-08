import React, { useState } from 'react';
import { Language } from '../../types/game';
import { RoomChatMessage, RoomMember } from '../../types/online';
import { STRINGS } from '../../i18n/strings';
import { RoomSocketClient } from '../../online/RoomSocketClient';
import { VoiceChatManager } from '../../online/VoiceChatManager';

interface RoomChatVoiceBarProps {
  language: Language;
  compact?: boolean;
  selfUserId: string;
  members: RoomMember[];
  messages: RoomChatMessage[];
  socket: RoomSocketClient | null;
  voiceMgr: VoiceChatManager | null;
  voiceJoined: boolean;
  voiceMicMuted: boolean;
  voiceDeafened: boolean;
  voiceSelfSpeaking: boolean;
  voiceSpeakingUsers: string[];
  voiceError: string | null;
}

const QUICK_CHATS = ['👋 Xin chào!', '🦆 Bắt vịt thôi!', '⚡ Chuẩn bị!', '🎉 Hay quá!'];

export const RoomChatVoiceBar: React.FC<RoomChatVoiceBarProps> = ({
  language,
  compact = false,
  selfUserId,
  members,
  messages,
  socket,
  voiceMgr,
  voiceJoined,
  voiceMicMuted,
  voiceDeafened,
  voiceSelfSpeaking,
  voiceSpeakingUsers,
  voiceError,
}) => {
  const s = STRINGS[language];
  const [expanded, setExpanded] = useState(false);
  const [draft, setDraft] = useState('');

  const sendChat = (text: string) => {
    const clean = text.trim();
    if (!clean || !socket) return;
    socket.send({ type: 'chat_send', text: clean });
    setDraft('');
  };

  const handleToggleVoice = async () => {
    if (!voiceMgr) return;
    if (voiceJoined) {
      voiceMgr.leaveVoice();
    } else {
      const voiceIds = members.filter((m) => m.voiceJoined).map((m) => m.userId);
      await voiceMgr.joinVoice(voiceIds);
    }
  };

  const recent = messages.slice(-3);
  const activeSpeakerNames = members
    .filter((m) => (m.userId === selfUserId ? voiceSelfSpeaking : voiceSpeakingUsers.includes(m.userId)))
    .map((m) => m.displayName);

  return (
    <div
      style={{
        position: 'absolute',
        left: 'max(10px, env(safe-area-inset-left))',
        top: compact ? 66 : 96,
        zIndex: 38,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: 5,
        maxWidth: compact ? 226 : 268,
        pointerEvents: 'none',
      }}
    >
      {/* Compact Voice + Chat Trigger Pill */}
      <div
        className="ui-interactive"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          padding: '4px 8px',
          borderRadius: 999,
          background: 'rgba(11, 35, 58, 0.78)',
          backdropFilter: 'blur(6px)',
          border: '1.5px solid rgba(255, 255, 255, 0.48)',
          boxShadow: '0 4px 12px rgba(8, 28, 48, 0.3)',
          color: '#ffffff',
          fontSize: compact ? 11 : 12,
          fontWeight: 800,
        }}
      >
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-label={s.chatTitle}
          style={{
            border: 'none',
            borderRadius: 999,
            padding: '3px 8px',
            background: expanded ? '#0284c7' : 'rgba(255,255,255,0.14)',
            color: '#ffffff',
            fontWeight: 800,
            fontSize: compact ? 10.5 : 11.5,
            cursor: 'pointer',
          }}
        >
          💬 {expanded ? '▼' : messages.length > 0 ? `${messages.length}` : s.chatTitle}
        </button>

        <button
          type="button"
          onClick={() => void handleToggleVoice()}
          title={voiceJoined ? s.voiceLeave : s.voiceJoin}
          style={{
            border: 'none',
            borderRadius: 999,
            padding: '3px 8px',
            background: voiceJoined ? '#16a34a' : 'rgba(255,255,255,0.14)',
            color: '#ffffff',
            fontWeight: 800,
            fontSize: compact ? 10.5 : 11.5,
            cursor: 'pointer',
          }}
        >
          {voiceJoined ? '🔊' : '🎙️'} {voiceJoined ? (voiceMicMuted ? 'Muted' : 'Live') : 'Voice'}
        </button>

        {voiceJoined && (
          <>
            <button
              type="button"
              onClick={() => voiceMgr?.toggleMic()}
              title={voiceMicMuted ? s.voiceMicOn : s.voiceMicOff}
              style={{
                border: 'none',
                borderRadius: 999,
                padding: '3px 7px',
                background: voiceMicMuted ? '#dc2626' : '#0ea5e9',
                color: '#ffffff',
                fontSize: 11,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {voiceMicMuted ? '🔇' : '🎤'}
            </button>
            <button
              type="button"
              onClick={() => voiceMgr?.toggleDeafen()}
              title={s.voiceDeafen}
              style={{
                border: 'none',
                borderRadius: 999,
                padding: '3px 7px',
                background: voiceDeafened ? '#b45309' : 'rgba(255,255,255,0.14)',
                color: '#ffffff',
                fontSize: 11,
                fontWeight: 800,
                cursor: 'pointer',
              }}
            >
              {voiceDeafened ? '🔕' : '🎧'}
            </button>
          </>
        )}
      </div>

      {activeSpeakerNames.length > 0 && (
        <div
          style={{
            padding: '2px 8px',
            borderRadius: 999,
            background: 'rgba(22, 163, 74, 0.85)',
            color: '#ffffff',
            fontSize: 10.5,
            fontWeight: 800,
          }}
        >
          🗣️ {activeSpeakerNames.join(', ')}
        </div>
      )}

      {voiceError && (
        <div
          style={{
            padding: '2px 8px',
            borderRadius: 8,
            background: 'rgba(185, 28, 28, 0.9)',
            color: '#ffffff',
            fontSize: 10.5,
            fontWeight: 800,
          }}
        >
          ⚠️ {voiceError}
        </div>
      )}

      {/* Collapsed Play-Together style floating message preview */}
      {!expanded && recent.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3, width: '100%' }}>
          {recent.map((m) => (
            <div
              key={m.id}
              style={{
                padding: '3px 8px',
                borderRadius: 10,
                background: 'rgba(10, 30, 50, 0.62)',
                border: '1px solid rgba(255,255,255,0.2)',
                color: '#f0f9ff',
                fontSize: compact ? 10.5 : 11.5,
                lineHeight: 1.25,
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              <strong style={{ color: '#fde047' }}>{m.displayName}:</strong> {m.text}
            </div>
          ))}
        </div>
      )}

      {/* Expanded Slim Left Chat & Voice Drawer */}
      {expanded && (
        <div
          className="ui-interactive"
          style={{
            width: compact ? 224 : 264,
            maxHeight: compact ? 'calc(100dvh - 180px)' : 290,
            borderRadius: 16,
            background: 'rgba(11, 35, 58, 0.88)',
            backdropFilter: 'blur(8px)',
            border: '2px solid rgba(255, 255, 255, 0.55)',
            boxShadow: '0 10px 26px rgba(8, 24, 44, 0.45)',
            padding: 8,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            color: '#ffffff',
          }}
        >
          {/* Voice Peer Mute Strip */}
          {members.filter((m) => m.userId !== selfUserId).length > 0 && (
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {members
                .filter((m) => m.userId !== selfUserId)
                .map((m) => {
                  const mutedByMe = voiceMgr?.isPeerMutedByMe(m.userId) ?? false;
                  return (
                    <button
                      key={m.userId}
                      type="button"
                      onClick={() => voiceMgr?.toggleMutePeer(m.userId)}
                      style={{
                        padding: '2px 7px',
                        borderRadius: 999,
                        border: '1px solid rgba(255,255,255,0.35)',
                        background: mutedByMe ? 'rgba(220, 38, 38, 0.65)' : 'rgba(255,255,255,0.12)',
                        color: '#ffffff',
                        fontSize: 10,
                        fontWeight: 700,
                        cursor: 'pointer',
                      }}
                    >
                      {mutedByMe ? '🔇' : '🔈'} {m.displayName.slice(0, 10)}
                    </button>
                  );
                })}
            </div>
          )}

          {/* Chat Feed */}
          <div className="lake-scroll" style={{ flex: 1, minHeight: 72, maxHeight: 135, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 4, paddingRight: 3 }}>
            {messages.length === 0 ? (
              <div style={{ fontSize: 11, color: '#bae6fd', opacity: 0.8 }}>{s.chatPlaceholder}</div>
            ) : (
              messages.slice(-25).map((m) => (
                <div key={m.id} style={{ fontSize: 11.5, lineHeight: 1.3, wordBreak: 'break-word' }}>
                  <strong style={{ color: m.userId === selfUserId ? '#4ade80' : '#fde047' }}>{m.displayName}: </strong>
                  <span>{m.text}</span>
                </div>
              ))
            )}
          </div>

          {/* Quick Emotes */}
          <div style={{ display: 'flex', gap: 4, overflowX: 'auto' }}>
            {QUICK_CHATS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => sendChat(q)}
                style={{
                  flexShrink: 0,
                  padding: '2px 7px',
                  borderRadius: 999,
                  border: '1px solid rgba(255,255,255,0.35)',
                  background: 'rgba(255,255,255,0.14)',
                  color: '#ffffff',
                  fontSize: 10.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {q}
              </button>
            ))}
          </div>

          {/* Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendChat(draft);
            }}
            style={{ display: 'flex', gap: 5 }}
          >
            <input
              type="text"
              maxLength={140}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={s.chatPlaceholder}
              style={{
                flex: 1,
                minWidth: 0,
                padding: '5px 8px',
                borderRadius: 9,
                border: '1.5px solid rgba(255,255,255,0.45)',
                background: 'rgba(255,255,255,0.94)',
                color: '#1e293b',
                fontSize: 12,
                fontWeight: 700,
                userSelect: 'text',
                WebkitUserSelect: 'text',
              }}
            />
            <button
              type="submit"
              style={{
                border: 'none',
                borderRadius: 9,
                padding: '5px 10px',
                background: '#22c55e',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              ➤
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
