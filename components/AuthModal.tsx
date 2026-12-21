'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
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
import type { User } from 'firebase/auth';
import { ModalShell } from './ui/ModalShell';
import {
  MAX_DISPLAY_NAME_LENGTH,
  MAX_EMAIL_LENGTH,
  MAX_PASSWORD_LENGTH,
  MIN_PASSWORD_LENGTH,
  isValidEmailAddress,
  sanitizeDisplayName
} from '@/lib/input-security';

export interface AuthModalProps {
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

type AuthField = 'displayName' | 'email' | 'password' | 'confirmPassword' | 'consent';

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
  const [acceptedConsent, setAcceptedConsent] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [invalidField, setInvalidField] = useState<AuthField | null>(null);
  const [errorNonce, setErrorNonce] = useState(0);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const displayNameRef = useRef<HTMLInputElement | null>(null);
  const emailRef = useRef<HTMLInputElement | null>(null);
  const passwordRef = useRef<HTMLInputElement | null>(null);
  const confirmPasswordRef = useRef<HTMLInputElement | null>(null);
  const consentRef = useRef<HTMLInputElement | null>(null);

  const showError = (msg: string, field: AuthField | null = null) => {
    setErrorMsg(msg);
    setInvalidField(field);
    setErrorNonce((n) => n + 1);
    const fieldRefs: Record<AuthField, React.RefObject<HTMLInputElement | null>> = {
      displayName: displayNameRef,
      email: emailRef,
      password: passwordRef,
      confirmPassword: confirmPasswordRef,
      consent: consentRef,
    };
    if (field) {
      fieldRefs[field].current?.focus();
    }
  };

  const clearFieldError = (field: AuthField) => {
    if (invalidField === field) {
      setInvalidField(null);
    }
  };

  const switchTab = (nextTab: 'login' | 'register' | 'forgot') => {
    setTab(nextTab);
    setErrorMsg(null);
    setInvalidField(null);
    setSuccessMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInvalidField(null);
    setSuccessMsg(null);

    const trimmedEmail = email.trim();

    if (tab === 'forgot') {
      if (!trimmedEmail) {
        showError('Vui lòng nhập địa chỉ email của bạn.', 'email');
        return;
      }
      if (!isValidEmailAddress(trimmedEmail)) {
        showError('Địa chỉ email không hợp lệ. Vui lòng kiểm tra lại.', 'email');
        return;
      }
      setLoading(true);
      try {
        await resetPassword(trimmedEmail);
        setSuccessMsg('Đã gửi email khôi phục mật khẩu. Vui lòng kiểm tra hộp thư đến của bạn.');
      } catch (err: unknown) {
        showError(err instanceof Error ? err.message : 'Không thể gửi email đặt lại mật khẩu.');
      } finally {
        setLoading(false);
      }
      return;
    }

    let safeRegisterName = '';
    if (tab === 'register') {
      const nameCheck = sanitizeDisplayName(displayName);
      if (!nameCheck.ok) {
        showError(nameCheck.error, 'displayName');
        return;
      }
      safeRegisterName = nameCheck.value;
    }

    if (!trimmedEmail) {
      showError('Vui lòng nhập địa chỉ email của bạn.', 'email');
      return;
    }

    if (!isValidEmailAddress(trimmedEmail)) {
      showError('Địa chỉ email không hợp lệ. Vui lòng kiểm tra lại.', 'email');
      return;
    }

    if (!password) {
      showError('Vui lòng nhập mật khẩu của bạn.', 'password');
      return;
    }

    if (password.length < MIN_PASSWORD_LENGTH || password.length > MAX_PASSWORD_LENGTH) {
      showError(
        `Mật khẩu phải từ ${MIN_PASSWORD_LENGTH} đến ${MAX_PASSWORD_LENGTH} ký tự.`,
        'password'
      );
      return;
    }

    if (tab === 'register') {
      if (!confirmPassword) {
        showError('Vui lòng nhập lại mật khẩu xác nhận.', 'confirmPassword');
        return;
      }
      if (password !== confirmPassword) {
        showError('Mật khẩu xác nhận không khớp.', 'confirmPassword');
        return;
      }
      if (!acceptedConsent) {
        showError(
          'Vui lòng xác nhận độ tuổi (từ 16 tuổi hoặc có sự đồng ý của người giám hộ) và đồng ý với Điều khoản sử dụng & Chính sách bảo mật.',
          'consent'
        );
        return;
      }
    }

    setLoading(true);
    try {
      if (tab === 'login') {
        await signInWithEmail(trimmedEmail, password);
      } else {
        await signUpWithEmail(trimmedEmail, password, safeRegisterName);
      }
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Đã có lỗi xảy ra. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleAuth = async () => {
    setErrorMsg(null);
    setInvalidField(null);
    setLoading(true);
    try {
      await signInWithGoogle();
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Đăng nhập Google thất bại. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const handleGuestAuth = async () => {
    setErrorMsg(null);
    setInvalidField(null);
    setLoading(true);
    try {
      await signInGuest();
      onSuccess?.();
      onClose();
    } catch (err: unknown) {
      showError(err instanceof Error ? err.message : 'Chế độ khách thất bại. Vui lòng thử lại.');
    } finally {
      setLoading(false);
    }
  };

  const inputBorderClass = (field: AuthField) =>
    invalidField === field
      ? 'border-[var(--text-danger-strong)] focus:border-[var(--text-danger-strong)]'
      : 'border-[var(--border-interactive)] focus:border-[var(--border-focus)]';

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      disableClose={loading}
      size="md"
      titleId="auth-modal-title"
      panelClassName="bg-[var(--bg-surface)] border border-[var(--border-interactive)] rounded-xl shadow-[var(--shadow-surface)] text-[var(--text-primary)] max-h-[90svh] flex flex-col"
    >
      <div className="relative px-5 sm:px-6 pt-5 pb-4 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] shrink-0">
        <button
          type="button"
          onClick={onClose}
          disabled={loading}
          aria-label="Đóng cửa sổ đăng nhập"
          className="ui-ease absolute top-3 right-3 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div className="pr-12 space-y-1">
          <h2
            id="auth-modal-title"
            className="text-xl font-heading font-bold text-[var(--text-primary)]"
          >
            {tab === 'login' ? 'Đăng nhập' : tab === 'register' ? 'Tạo tài khoản' : 'Khôi phục mật khẩu'}
          </h2>
          <p className="text-sm text-[var(--text-secondary)]">
            {tab === 'forgot'
              ? 'Nhập email để nhận liên kết đặt lại mật khẩu.'
              : 'Lưu Elo, lịch sử ván đấu và tên trên bảng xếp hạng.'}
          </p>
        </div>

        {tab !== 'forgot' && (
          <div
            role="tablist"
            aria-label="Chọn hình thức xác thực"
            className="flex gap-1 rounded-xl bg-[var(--bg-surface)] p-1 mt-4 border border-[var(--border-default)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'login'}
              onClick={() => switchTab('login')}
              className={`ui-ease flex-1 min-h-[44px] py-2 text-sm font-semibold rounded-lg border transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center justify-center gap-1.5 ${
                tab === 'login'
                  ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
              }`}
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>Đăng nhập</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'register'}
              onClick={() => switchTab('register')}
              className={`ui-ease flex-1 min-h-[44px] py-2 text-sm font-semibold rounded-lg border transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center justify-center gap-1.5 ${
                tab === 'register'
                  ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                  : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
              }`}
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>Đăng ký</span>
            </button>
          </div>
        )}
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain">
        <div className="p-5 sm:p-6">
          {errorMsg && (
            <div
              id="auth-form-error"
              key={errorNonce}
              role="alert"
              className="xq-shake mb-4 p-3.5 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--text-danger-strong)] text-[var(--text-primary)] text-[13px] flex flex-col gap-2.5"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-[var(--text-danger)] mt-0.5" aria-hidden="true" />
                <span className="leading-relaxed">{errorMsg}</span>
              </div>
              {(errorMsg.includes('unauthorized-domain') ||
                errorMsg.includes('popup') ||
                errorMsg.includes('Google') ||
                errorMsg.includes('Firebase')) && (
                <div className="pt-2.5 border-t border-[var(--border-default)] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[13px] text-[var(--text-secondary)] font-medium">
                    Không cần tài khoản Google:
                  </span>
                  <button
                    type="button"
                    onClick={handleGuestAuth}
                    disabled={loading}
                    className="ui-ease min-h-[44px] px-3 py-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] text-[13px] font-bold whitespace-nowrap transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center gap-1.5"
                  >
                    <UserIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Chơi với tư cách khách</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              aria-live="polite"
              className="mb-4 p-3.5 rounded-xl bg-[var(--bg-surface-subtle)] border border-[var(--text-success)] text-[var(--text-primary)] text-[13px] flex items-start gap-2.5"
            >
              <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--text-success)] mt-0.5" aria-hidden="true" />
              <span className="leading-relaxed">{successMsg}</span>
            </div>
          )}

          <form noValidate onSubmit={handleSubmit} aria-busy={loading} className="space-y-3.5">
            {tab === 'register' && (
              <div>
                <label
                  htmlFor="auth-display-name"
                  className="block text-[13px] font-semibold text-[var(--text-secondary)] mb-1"
                >
                  Tên hiển thị
                </label>
                <div className="relative">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                  <input
                    ref={displayNameRef}
                    id="auth-display-name"
                    type="text"
                    required
                    maxLength={MAX_DISPLAY_NAME_LENGTH}
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      clearFieldError('displayName');
                    }}
                    placeholder="Nhập biệt danh kỳ thủ (tối đa 32 ký tự)"
                    aria-invalid={invalidField === 'displayName'}
                    aria-describedby={invalidField === 'displayName' ? 'auth-form-error' : undefined}
                    className={`w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg bg-[var(--bg-surface-elevated)] border text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] user-invalid:border-[var(--text-danger-strong)] transition-[border-color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${inputBorderClass('displayName')}`}
                  />
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-[13px] font-semibold text-[var(--text-secondary)] mb-1"
              >
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                <input
                  ref={emailRef}
                  id="auth-email"
                  type="email"
                  required
                  maxLength={MAX_EMAIL_LENGTH}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    clearFieldError('email');
                  }}
                  placeholder="email@example.com"
                  aria-invalid={invalidField === 'email'}
                  aria-describedby={invalidField === 'email' ? 'auth-form-error' : undefined}
                  className={`w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg bg-[var(--bg-surface-elevated)] border text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] user-invalid:border-[var(--text-danger-strong)] transition-[border-color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${inputBorderClass('email')}`}
                />
              </div>
            </div>

            {tab !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <label
                    htmlFor="auth-password"
                    className="text-[13px] font-semibold text-[var(--text-secondary)]"
                  >
                    Mật khẩu
                  </label>
                  {tab === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchTab('forgot')}
                      className="ui-ease min-h-[44px] px-2 -mr-2 inline-flex items-center text-[13px] font-semibold text-[var(--text-accent)] hover:underline whitespace-nowrap transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                    >
                      Quên mật khẩu?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                  <input
                    ref={passwordRef}
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={MIN_PASSWORD_LENGTH}
                    maxLength={MAX_PASSWORD_LENGTH}
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      clearFieldError('password');
                    }}
                    placeholder="Tối thiểu 6 ký tự"
                    aria-invalid={invalidField === 'password'}
                    aria-describedby={invalidField === 'password' ? 'auth-form-error' : undefined}
                    className={`w-full min-h-[44px] pl-9 pr-12 py-2 rounded-lg bg-[var(--bg-surface-elevated)] border text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] user-invalid:border-[var(--text-danger-strong)] transition-[border-color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${inputBorderClass('password')}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    aria-pressed={showPassword}
                    className="ui-ease absolute right-0 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </div>
              </div>
            )}

            {tab === 'register' && (
              <>
                <div>
                  <label
                    htmlFor="auth-confirm-password"
                    className="block text-[13px] font-semibold text-[var(--text-secondary)] mb-1"
                  >
                    Nhập lại mật khẩu
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                    <input
                      ref={confirmPasswordRef}
                      id="auth-confirm-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={MIN_PASSWORD_LENGTH}
                      maxLength={MAX_PASSWORD_LENGTH}
                      value={confirmPassword}
                      onChange={(e) => {
                        setConfirmPassword(e.target.value);
                        clearFieldError('confirmPassword');
                      }}
                      placeholder="Nhập lại mật khẩu"
                      aria-invalid={invalidField === 'confirmPassword'}
                      aria-describedby={invalidField === 'confirmPassword' ? 'auth-form-error' : undefined}
                      className={`w-full min-h-[44px] pl-9 pr-3 py-2 rounded-lg bg-[var(--bg-surface-elevated)] border text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] user-invalid:border-[var(--text-danger-strong)] transition-[border-color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${inputBorderClass('confirmPassword')}`}
                    />
                  </div>
                </div>

                <label
                  htmlFor="auth-consent"
                  className={`flex items-start gap-2.5 p-2.5 rounded-lg border text-[13px] leading-relaxed text-[var(--text-secondary)] ${
                    invalidField === 'consent'
                      ? 'border-[var(--text-danger-strong)] bg-[var(--bg-surface-subtle)]'
                      : 'border-[var(--border-default)] bg-[var(--bg-surface-subtle)]'
                  }`}
                >
                  <input
                    ref={consentRef}
                    id="auth-consent"
                    type="checkbox"
                    checked={acceptedConsent}
                    onChange={(e) => {
                      setAcceptedConsent(e.target.checked);
                      clearFieldError('consent');
                    }}
                    aria-invalid={invalidField === 'consent'}
                    aria-describedby={invalidField === 'consent' ? 'auth-form-error' : undefined}
                    className="mt-0.5 h-5 w-5 shrink-0 rounded border-[var(--border-interactive)] accent-[var(--accent)]"
                  />
                  <span>
                    Tôi xác nhận từ 16 tuổi trở lên (hoặc có sự đồng ý của người giám hộ) và đồng ý
                    với{' '}
                    <Link
                      href="/dieu-khoan"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[var(--text-accent)] underline underline-offset-2 hover:text-[var(--accent-hover)]"
                    >
                      Điều khoản sử dụng
                    </Link>{' '}
                    và{' '}
                    <Link
                      href="/chinh-sach-bao-mat"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[var(--text-accent)] underline underline-offset-2 hover:text-[var(--accent-hover)]"
                    >
                      Chính sách bảo mật
                    </Link>
                    .
                  </span>
                </label>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="ui-ease w-full min-h-[46px] mt-2 py-2.5 rounded-lg font-bold text-sm whitespace-nowrap bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] transition-[background-color,color,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center justify-center gap-2 disabled:opacity-60"
            >
              {loading && (
                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" aria-hidden="true" />
              )}
              <span>
                {tab === 'login'
                  ? loading ? 'Đang đăng nhập…' : 'Đăng nhập'
                  : tab === 'register'
                  ? loading ? 'Đang tạo tài khoản…' : 'Tạo tài khoản'
                  : loading ? 'Đang gửi…' : 'Gửi liên kết đặt lại'}
              </span>
            </button>
          </form>

          {tab === 'forgot' && (
            <button
              type="button"
              onClick={() => switchTab('login')}
              className="ui-ease w-full min-h-[44px] mt-3 py-2 text-sm text-center font-medium whitespace-nowrap text-[var(--text-secondary)] hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
            >
              Quay lại đăng nhập
            </button>
          )}

          {tab !== 'forgot' && (
            <>
              <div className="relative my-4 flex items-center justify-center">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-[var(--border-default)]" />
                </div>
                <span className="relative px-3 bg-[var(--bg-surface)] text-[13px] text-[var(--text-muted)] font-medium">
                  hoặc
                </span>
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={handleGoogleAuth}
                  disabled={loading}
                  className="ui-ease w-full min-h-[44px] py-2.5 px-3 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-sm font-semibold whitespace-nowrap flex items-center justify-center gap-2.5 transition-[color,background-color,border-color,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] disabled:opacity-60"
                >
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                  className="ui-ease w-full min-h-[44px] py-2.5 px-3 rounded-lg border border-dashed border-[var(--border-interactive)] hover:bg-[var(--bg-surface-active)] bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] text-sm font-medium whitespace-nowrap flex items-center justify-center gap-2 transition-[color,background-color,border-color,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] disabled:opacity-60"
                >
                  <UserIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Chơi với tư cách khách</span>
                </button>

                <p className="pt-1 text-center text-[13px] leading-relaxed text-[var(--text-secondary)]">
                  Bằng việc tiếp tục, bạn xác nhận từ 16 tuổi trở lên (hoặc có sự đồng ý của người
                  giám hộ) và đồng ý với{' '}
                  <Link
                    href="/dieu-khoan"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[var(--text-accent)] underline underline-offset-2 hover:text-[var(--accent-hover)]"
                  >
                    Điều khoản
                  </Link>
                  ,{' '}
                  <Link
                    href="/chinh-sach-bao-mat"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[var(--text-accent)] underline underline-offset-2 hover:text-[var(--accent-hover)]"
                  >
                    Bảo mật
                  </Link>{' '}
                  và{' '}
                  <Link
                    href="/chinh-sach-cookie"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-semibold text-[var(--text-accent)] underline underline-offset-2 hover:text-[var(--accent-hover)]"
                  >
                    Cookie
                  </Link>
                  .
                </p>
              </div>
            </>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

