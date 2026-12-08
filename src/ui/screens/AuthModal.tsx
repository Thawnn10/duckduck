import React, { useEffect, useState } from 'react';
import { Language } from '../../types/game';
import { STRINGS } from '../../i18n/strings';
import { apiRequest } from '../../online/apiClient';
import { isOnlineConfigured } from '../../online/config';
import { getSupabaseClient } from '../../online/supabaseClient';
import { BackIconSVG } from '../components/GameIcons';
import { CircleIconButton, GlossyButton } from '../components/SpriteButton';

interface AuthModalProps {
  language: Language;
  onSuccess: () => void;
  onClose: () => void;
}

type AuthTab = 'signin' | 'signup' | 'recover';
type SignInMethod = 'password' | 'otp';

export function validateEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateUsernameFormat(username: string): boolean {
  return /^[a-zA-Z0-9_]{3,20}$/.test(username.trim());
}

export const AuthModal: React.FC<AuthModalProps> = ({ language, onSuccess, onClose }) => {
  const s = STRINGS[language];
  const configured = isOnlineConfigured();

  const [tab, setTab] = useState<AuthTab>('signin');
  const [method, setMethod] = useState<SignInMethod>('password');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [recoverIdentifier, setRecoverIdentifier] = useState('');
  const [recoverStep, setRecoverStep] = useState<'request' | 'verify'>('request');
  const [newPassword, setNewPassword] = useState('');
  const [usernameStatus, setUsernameStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  useEffect(() => {
    if (tab !== 'signup') return;
    const trimmed = username.trim();
    if (!trimmed) {
      setUsernameStatus('idle');
      return;
    }
    if (!validateUsernameFormat(trimmed)) {
      setUsernameStatus('invalid');
      return;
    }
    if (!configured) {
      setUsernameStatus('available');
      return;
    }
    setUsernameStatus('checking');
    const timer = window.setTimeout(() => {
      void apiRequest<{ available: boolean }>(
        '/api/auth/check-username',
        { method: 'POST', body: JSON.stringify({ username: trimmed }) },
        false,
      )
        .then((res) => setUsernameStatus(res.available ? 'available' : 'taken'))
        .catch(() => setUsernameStatus('idle'));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [username, tab, configured]);

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: '9px 12px',
    borderRadius: 12,
    border: '2px solid #d6be92',
    background: '#ffffff',
    color: '#462712',
    fontFamily: 'var(--font-body)',
    fontWeight: 700,
    fontSize: 13.5,
    outline: 'none',
    userSelect: 'text',
    WebkitUserSelect: 'text',
  };

  const scrollInputIntoView = (e: React.FocusEvent<HTMLInputElement>) => {
    e.currentTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const sb = getSupabaseClient();
    if (!sb) {
      setErrorMsg(s.offlineModeBanner);
      return;
    }
    if (!validateEmailFormat(email)) {
      setErrorMsg(language === 'vi' ? 'Email không hợp lệ.' : 'Invalid email format.');
      return;
    }

    setBusy(true);
    try {
      if (method === 'password') {
        if (password.length < 6) {
          setErrorMsg(language === 'vi' ? 'Vui lòng nhập mật khẩu.' : 'Please enter your password.');
          return;
        }
        const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password });
        if (error) {
          if (/email not confirmed/i.test(error.message)) {
            setErrorMsg(
              language === 'vi'
                ? 'Email chưa xác minh — chuyển sang OTP để xác thực hoặc kiểm tra hộp thư.'
                : 'Email not verified yet — check your inbox or sign in via Email OTP.',
            );
          } else {
            setErrorMsg(
              language === 'vi' ? 'Sai email hoặc mật khẩu, hoặc lỗi mạng.' : 'Invalid credentials or network error.',
            );
          }
          return;
        }
        onSuccess();
      } else if (!otpSent) {
        const { error } = await sb.auth.signInWithOtp({
          email: email.trim(),
          options: { shouldCreateUser: false },
        });
        if (error) {
          setErrorMsg(error.message);
          return;
        }
        setOtpSent(true);
        setInfoMsg(
          language === 'vi'
            ? 'Đã gửi mã OTP 6 số tới email của bạn.'
            : 'Sent a 6-digit OTP code to your email.',
        );
      } else {
        const { error } = await sb.auth.verifyOtp({
          email: email.trim(),
          token: otpCode.trim(),
          type: 'email',
        });
        if (error) {
          setErrorMsg(
            language === 'vi' ? 'Mã OTP không đúng hoặc đã hết hạn.' : 'Invalid or expired OTP code.',
          );
          return;
        }
        onSuccess();
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    const sb = getSupabaseClient();
    if (!sb) {
      setErrorMsg(s.offlineModeBanner);
      return;
    }
    if (!validateEmailFormat(email)) {
      setErrorMsg(language === 'vi' ? 'Email không hợp lệ.' : 'Invalid email address.');
      return;
    }
    if (!validateUsernameFormat(username)) {
      setErrorMsg(
        language === 'vi'
          ? 'Username chỉ gồm 3–20 ký tự chữ, số hoặc _.'
          : 'Username must be 3–20 alphanumeric or _ characters.',
      );
      return;
    }
    if (usernameStatus === 'taken') {
      setErrorMsg(language === 'vi' ? 'Username đã có người dùng.' : 'Username is already taken.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg(language === 'vi' ? 'Mật khẩu tối thiểu 8 ký tự.' : 'Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg(language === 'vi' ? 'Mật khẩu xác nhận chưa khớp.' : 'Passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const { data, error } = await sb.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            username: username.trim().toLowerCase(),
            display_name: displayName.trim() || username.trim(),
          },
        },
      });
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      if (data.session) {
        onSuccess();
      } else {
        setInfoMsg(
          language === 'vi'
            ? 'Đã tạo tài khoản! Vui lòng kiểm tra email để xác nhận trước khi đăng nhập.'
            : 'Account created! Check your email to confirm before signing in.',
        );
        setTab('signin');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!configured) {
      setErrorMsg(s.offlineModeBanner);
      return;
    }
    setBusy(true);
    try {
      if (recoverStep === 'request') {
        await apiRequest(
          '/api/auth/recover',
          { method: 'POST', body: JSON.stringify({ identifier: recoverIdentifier.trim() }) },
          false,
        );
        setInfoMsg(s.recoverSentGeneric);
        if (validateEmailFormat(recoverIdentifier)) {
          setEmail(recoverIdentifier.trim());
          setRecoverStep('verify');
        }
      } else {
        const sb = getSupabaseClient();
        if (!sb) return;
        if (newPassword.length < 8) {
          setErrorMsg(language === 'vi' ? 'Mật khẩu mới tối thiểu 8 ký tự.' : 'New password must be >= 8 characters.');
          return;
        }
        const { error: verErr } = await sb.auth.verifyOtp({
          email: email.trim(),
          token: otpCode.trim(),
          type: 'recovery',
        });
        if (verErr) {
          setErrorMsg(language === 'vi' ? 'OTP hết hạn hoặc không hợp lệ.' : 'Expired or invalid recovery OTP.');
          return;
        }
        const { error: updErr } = await sb.auth.updateUser({ password: newPassword });
        if (updErr) {
          setErrorMsg(updErr.message);
          return;
        }
        setInfoMsg(
          language === 'vi'
            ? 'Đặt lại mật khẩu thành công! Bạn có thể đăng nhập ngay.'
            : 'Password updated! You can sign in now.',
        );
        setTab('signin');
        setRecoverStep('request');
      }
    } catch {
      setErrorMsg(language === 'vi' ? 'Không thể kết nối máy chủ.' : 'Unable to reach server.');
    } finally {
      setBusy(false);
    }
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
        padding: 12,
        zIndex: 48,
      }}
    >
      <div
        className="lake-panel anim-pop-in"
        style={{
          width: 'min(480px, 95vw)',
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
            {s.accountBtn}
          </div>
          <CircleIconButton icon={<BackIconSVG size={20} />} size={38} onClick={onClose} title={s.close} />
        </div>

        {!configured && (
          <div
            className="lake-card"
            style={{
              padding: '8px 12px',
              background: '#fef3c7',
              borderColor: '#f59e0b',
              fontSize: 12,
              fontWeight: 800,
              color: '#92400e',
            }}
          >
            ⚠️ {s.offlineModeBanner}
          </div>
        )}

        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          {(
            [
              ['signin', s.signInBtn],
              ['signup', s.signUpBtn],
              ['recover', s.recoverBtn],
            ] as [AuthTab, string][]
          ).map(([id, label]) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTab(id);
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '7px 6px',
                  borderRadius: 11,
                  border: `2px solid ${active ? '#0284c7' : '#d6be92'}`,
                  background: active ? 'linear-gradient(180deg, #38bdf8 0%, #0284c7 100%)' : '#ffffff',
                  color: active ? '#ffffff' : '#5c3317',
                  fontFamily: 'var(--font-display)',
                  fontWeight: 700,
                  fontSize: 12.5,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="lake-scroll" style={{ flex: 1, minHeight: 0, overflowY: 'auto', paddingRight: 4 }}>
          {errorMsg && (
            <div style={{ padding: '7px 11px', borderRadius: 10, background: '#fee2e2', border: '1.5px solid #ef4444', color: '#991b1b', fontSize: 12, fontWeight: 800, marginBottom: 8 }}>
              {errorMsg}
            </div>
          )}
          {infoMsg && (
            <div style={{ padding: '7px 11px', borderRadius: 10, background: '#dcfce7', border: '1.5px solid #22c55e', color: '#166534', fontSize: 12, fontWeight: 800, marginBottom: 8 }}>
              {infoMsg}
            </div>
          )}

          {tab === 'signin' && (
            <form onSubmit={handleSignIn} style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  onClick={() => { setMethod('password'); setOtpSent(false); }}
                  style={{
                    flex: 1, padding: '5px 8px', borderRadius: 9, border: '1.5px solid #cbd5e1',
                    background: method === 'password' ? '#e0f2fe' : '#f8fafc', fontWeight: 800, fontSize: 11.5, cursor: 'pointer',
                  }}
                >
                  {s.usePasswordMode}
                </button>
                <button
                  type="button"
                  onClick={() => setMethod('otp')}
                  style={{
                    flex: 1, padding: '5px 8px', borderRadius: 9, border: '1.5px solid #cbd5e1',
                    background: method === 'otp' ? '#e0f2fe' : '#f8fafc', fontWeight: 800, fontSize: 11.5, cursor: 'pointer',
                  }}
                >
                  {s.useOtpMode}
                </button>
              </div>

              <label style={{ fontSize: 12, fontWeight: 800 }}>
                {s.emailLabel}
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={scrollInputIntoView}
                  style={{ ...inputStyle, marginTop: 3 }}
                  required
                />
              </label>

              {method === 'password' ? (
                <label style={{ fontSize: 12, fontWeight: 800 }}>
                  {s.passwordLabel}
                  <input
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={scrollInputIntoView}
                    style={{ ...inputStyle, marginTop: 3 }}
                    required
                  />
                </label>
              ) : (
                otpSent && (
                  <label style={{ fontSize: 12, fontWeight: 800 }}>
                    {s.otpCodeLabel}
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={8}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      onFocus={scrollInputIntoView}
                      style={{ ...inputStyle, marginTop: 3 }}
                      required
                    />
                  </label>
                )
              )}

              <GlossyButton
                type="submit"
                color="green"
                label={
                  busy
                    ? '...'
                    : method === 'password'
                    ? s.signInBtn
                    : otpSent
                    ? s.verifyOtpBtn
                    : s.sendOtpBtn
                }
                width="100%"
                height={42}
                fontSize={14}
                disabled={busy || !configured}
              />
            </form>
          )}

          {tab === 'signup' && (
            <form onSubmit={handleSignUp} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <label style={{ fontSize: 12, fontWeight: 800 }}>
                {s.emailLabel}
                <input
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={scrollInputIntoView}
                  style={{ ...inputStyle, marginTop: 3 }}
                  required
                />
              </label>

              <label style={{ fontSize: 12, fontWeight: 800 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span>{s.usernameLabel}</span>
                  <span style={{ fontSize: 11, color: usernameStatus === 'available' ? '#15803d' : usernameStatus === 'taken' || usernameStatus === 'invalid' ? '#dc2626' : '#64748b' }}>
                    {usernameStatus === 'checking' && '...'}
                    {usernameStatus === 'available' && '✓ OK'}
                    {usernameStatus === 'taken' && (language === 'vi' ? 'Đã tồn tại' : 'Taken')}
                    {usernameStatus === 'invalid' && '3–20 a-z, 0-9, _'}
                  </span>
                </div>
                <input
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  onFocus={scrollInputIntoView}
                  style={{ ...inputStyle, marginTop: 3 }}
                  required
                />
              </label>

              <label style={{ fontSize: 12, fontWeight: 800 }}>
                {s.displayNameLabel}
                <input
                  type="text"
                  maxLength={24}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  onFocus={scrollInputIntoView}
                  style={{ ...inputStyle, marginTop: 3 }}
                />
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <label style={{ fontSize: 12, fontWeight: 800 }}>
                  {s.passwordLabel}
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={scrollInputIntoView}
                    style={{ ...inputStyle, marginTop: 3 }}
                    required
                  />
                </label>
                <label style={{ fontSize: 12, fontWeight: 800 }}>
                  {s.confirmPasswordLabel}
                  <input
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    onFocus={scrollInputIntoView}
                    style={{ ...inputStyle, marginTop: 3 }}
                    required
                  />
                </label>
              </div>

              <GlossyButton
                type="submit"
                color="yellow"
                label={busy ? '...' : s.signUpBtn}
                width="100%"
                height={42}
                fontSize={14}
                disabled={busy || !configured}
              />
            </form>
          )}

          {tab === 'recover' && (
            <form onSubmit={handleRecover} style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#6b4e32' }}>{s.recoverHint}</div>

              {recoverStep === 'request' ? (
                <label style={{ fontSize: 12, fontWeight: 800 }}>
                  {s.emailLabel} / @username
                  <input
                    type="text"
                    value={recoverIdentifier}
                    onChange={(e) => setRecoverIdentifier(e.target.value)}
                    onFocus={scrollInputIntoView}
                    style={{ ...inputStyle, marginTop: 3 }}
                    required
                  />
                </label>
              ) : (
                <>
                  <label style={{ fontSize: 12, fontWeight: 800 }}>
                    {s.otpCodeLabel}
                    <input
                      type="text"
                      inputMode="numeric"
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      onFocus={scrollInputIntoView}
                      style={{ ...inputStyle, marginTop: 3 }}
                      required
                    />
                  </label>
                  <label style={{ fontSize: 12, fontWeight: 800 }}>
                    {s.newPasswordLabel}
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      onFocus={scrollInputIntoView}
                      style={{ ...inputStyle, marginTop: 3 }}
                      required
                    />
                  </label>
                </>
              )}

              <GlossyButton
                type="submit"
                color="blue"
                label={busy ? '...' : recoverStep === 'request' ? s.sendOtpBtn : s.recoverBtn}
                width="100%"
                height={42}
                fontSize={14}
                disabled={busy || !configured}
              />
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
