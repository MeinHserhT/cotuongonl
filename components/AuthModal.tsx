'use client';

import React, { useState } from 'react';
import {
  X,
  Mail,
  Lock,
  User as UserIcon,
  LogIn,
  UserPlus,
  AlertCircle,
  Eye,
  EyeOff,
  ShieldCheck
} from 'lucide-react';
import { User } from 'firebase/auth';
import { ModalShell } from './ui/ModalShell';
import { AnimatedHeight } from './ui/AnimatedHeight';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  signInWithEmail: (email: string, pass: string) => Promise<User>;
  signUpWithEmail: (email: string, pass: string, name: string) => Promise<User>;
  signInWithGoogle: () => Promise<User>;
  signInGuest: () => Promise<User>;
  resetPassword: (email: string) => Promise<void>;
  initialTab?: 'login' | 'register';
  onSuccess?: () => void;
}

export function AuthModal({
  isOpen,
  onClose,
  signInWithEmail,
  signUpWithEmail,
  signInWithGoogle,
  signInGuest,
  resetPassword,
  initialTab = 'login',
  onSuccess
}: AuthModalProps) {
  const [tab, setTab] = useState<'login' | 'register' | 'forgot'>(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [errorNonce, setErrorNonce] = useState(0);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const showError = (msg: string) => {
    setErrorMsg(msg);
    setErrorNonce((n) => n + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (tab === 'forgot') {
      if (!email.trim()) {
        showError('Vui lòng nhập địa chỉ email của bạn.');
        return;
      }
      setLoading(true);
      try {
        await resetPassword(email.trim());
        setSuccessMsg('Đã gửi email khôi phục mật khẩu. Vui lòng kiểm tra hộp thư đến của bạn!');
      } catch (err: unknown) {
        showError(err instanceof Error ? err.message : 'Không thể gửi email đặt lại mật khẩu.');
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      showError('Vui lòng điền đầy đủ email và mật khẩu.');
      return;
    }

    if (tab === 'register') {
      if (!displayName.trim()) {
        showError('Vui lòng nhập tên kỳ thủ / biệt danh hiển thị.');
        return;
      }
      if (password.length < 6) {
        showError('Mật khẩu phải có ít nhất 6 ký tự.');
        return;
      }
      if (password !== confirmPassword) {
        showError('Mật khẩu xác nhận không khớp.');
        return;
      }
    }

    setLoading(true);
    try {
      if (tab === 'login') {
        await signInWithEmail(email, password);
      } else {
        await signUpWithEmail(email, password, displayName);
      }
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Đã có lỗi xảy ra.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Đăng nhập Google thất bại.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestAuth = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      await signInGuest();
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Chế độ khách thất bại.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      disableClose={loading}
      size="md"
      titleId="auth-modal-title"
      panelClassName="bg-[var(--bg-surface)] border border-[var(--border-interactive)] rounded-xl shadow-2xl text-[var(--text-primary)]"
    >
      <div className="relative px-6 pt-6 pb-4 border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          aria-label="Đóng cửa sổ đăng nhập"
          className="absolute top-2.5 right-2.5 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-colors"
        >
          <X className="w-5 h-5" aria-hidden="true" />
        </button>

        <div className="flex items-center gap-3 pr-10">
          <div className="w-10 h-10 rounded-xl bg-[var(--accent)] flex items-center justify-center font-piece text-2xl text-[var(--text-inverse)] shadow-md">
            帥
          </div>
          <div>
            <h2
              id="auth-modal-title"
              className="text-lg font-heading font-bold text-[var(--text-primary)] tracking-wide"
            >
              {tab === 'login' ? 'Đăng Nhập Kỳ Thủ' : tab === 'register' ? 'Đăng Ký Tài Khoản' : 'Khôi Phục Mật Khẩu'}
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Lưu lại tiến trình trận đấu, điểm Elo và bảng xếp hạng
            </p>
          </div>
        </div>

        {tab !== 'forgot' && (
          <div
            role="tablist"
            aria-label="Chọn hình thức xác thực"
            className="flex rounded-lg bg-[var(--bg-surface-subtle)] p-1 mt-4 border border-[var(--border-default)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => {
                setTab('login');
                setErrorMsg(null);
              }}
              className={`flex-1 min-h-[44px] py-2 text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                tab === 'login'
                  ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đăng Nhập</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              onClick={() => {
                setTab('register');
                setErrorMsg(null);
              }}
              className={`flex-1 min-h-[44px] py-2 text-xs font-bold rounded-lg transition-colors flex items-center justify-center gap-1.5 ${
                tab === 'register'
                  ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-sm'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Đăng Ký</span>
            </button>
          </div>
        )}
      </div>

      <AnimatedHeight>
      <div className="p-6">
        {errorMsg && (
          <div
            key={errorNonce}
            role="alert"
            className="xq-shake mb-4 p-3.5 rounded-xl bg-red-950/90 border border-red-500/70 text-red-100 text-xs flex flex-col gap-2.5 shadow-md"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-300 mt-0.5" aria-hidden="true" />
              <span className="leading-relaxed">{errorMsg}</span>
            </div>
            {(errorMsg.includes('unauthorized-domain') ||
              errorMsg.includes('popup') ||
              errorMsg.includes('Google') ||
              errorMsg.includes('Firebase')) && (
              <div className="pt-2 border-t border-red-800/60 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-amber-200 font-medium">Giải pháp nhanh không cần tài khoản Google:</span>
                <button
                  type="button"
                  onClick={handleGuestAuth}
                  disabled={loading}
                  className="px-3 py-1.5 rounded-lg bg-[#D97706] hover:bg-[#F59E0B] text-[#120E0A] text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
                >
                  <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Vào chơi ngay với Khách</span>
                </button>
              </div>
            )}
          </div>
        )}

        {successMsg && (
          <div
            role="status"
            aria-live="polite"
            className="mb-4 p-3 rounded-xl bg-emerald-950/90 border border-emerald-500/70 text-emerald-100 text-xs flex items-start gap-2"
          >
            <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-300 mt-0.5" aria-hidden="true" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {tab === 'register' && (
            <div>
              <label
                htmlFor="auth-display-name"
                className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
              >
                Tên kỳ thủ / Biệt danh hiển thị:
              </label>
              <div className="relative">
                <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                <input
                  id="auth-display-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ví dụ: Quang Trung, Kỳ Vương..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-interactive)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] transition-colors"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
            >
              Địa chỉ Email:
            </label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="kythu@example.com"
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-interactive)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] transition-colors"
              />
            </div>
          </div>

          {tab !== 'forgot' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label
                  htmlFor="auth-password"
                  className="text-xs font-semibold text-[var(--text-secondary)]"
                >
                  Mật khẩu:
                </label>
                {tab === 'login' && (
                  <button
                    type="button"
                    onClick={() => {
                      setTab('forgot');
                      setErrorMsg(null);
                      setSuccessMsg(null);
                    }}
                    className="text-xs font-semibold text-[var(--text-accent)] hover:underline transition-colors"
                  >
                    Quên mật khẩu?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Tối thiểu 6 ký tự"
                  className="w-full pl-9 pr-11 py-2 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-interactive)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  aria-pressed={showPassword}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                </button>
              </div>
            </div>
          )}

          {tab === 'register' && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="block text-xs font-semibold text-[var(--text-secondary)] mb-1"
              >
                Xác nhận mật khẩu:
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu"
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-[var(--bg-surface-elevated)] border border-[var(--border-interactive)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] transition-colors"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 py-2.5 rounded-lg font-bold text-sm bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] shadow-md transition-all flex items-center justify-center gap-2 disabled:opacity-60"
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : tab === 'login' ? (
              <span>Đăng Nhập</span>
            ) : tab === 'register' ? (
              <span>Hoàn Tất Đăng Ký</span>
            ) : (
              <span>Gửi Email Khôi Phục</span>
            )}
          </button>
        </form>

        {tab === 'forgot' && (
          <button
            type="button"
            onClick={() => {
              setTab('login');
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className="w-full mt-3 py-1.5 text-xs text-center text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-colors"
          >
            Quay lại Đăng Nhập
          </button>
        )}

        {tab !== 'forgot' && (
          <>
            <div className="relative my-4 flex items-center justify-center">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[var(--border-default)]" />
              </div>
              <span className="relative px-3 bg-[var(--bg-surface)] text-xs text-[var(--text-muted)] font-medium uppercase tracking-wider">
                Hoặc đăng nhập nhanh
              </span>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={handleGoogleAuth}
                disabled={loading}
                className="w-full py-2.5 px-3 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-xs font-semibold flex items-center justify-center gap-2.5 transition-all shadow-xs disabled:opacity-60"
              >
                <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.5 1 3.7 3.6 1.9 7.4l3.7 2.9C6.5 7.1 9 5 12 5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.6 14.7c-.2-.7-.4-1.5-.4-2.7 0-1.2.2-2 .4-2.7L1.9 6.4C.7 8.8 0 10.8 0 12c0 1.2.7 3.2 1.9 5.6l3.7-2.9z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3 0-5.5-2.1-6.4-5.3L1.9 16C3.7 19.8 7.5 23 12 23z"
                  />
                </svg>
                <span>Tiếp tục với Google</span>
              </button>

              <button
                type="button"
                onClick={handleGuestAuth}
                disabled={loading}
                className="w-full py-2.5 px-3 rounded-lg border border-dashed border-[var(--border-interactive)] hover:bg-[var(--bg-surface-active)] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-xs font-medium flex items-center justify-center gap-1.5 transition-all disabled:opacity-60"
              >
                <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Chơi nhanh với tài khoản Khách (Ẩn danh)</span>
              </button>
            </div>
          </>
        )}
      </div>
      </AnimatedHeight>
    </ModalShell>
  );
}

