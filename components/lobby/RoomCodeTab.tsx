'use client';

import React, { useRef, useState } from 'react';
import { Eye } from 'lucide-react';

export interface RoomCodeTabProps {
  playerName: string;
  onNameChange: (name: string) => void;
  inputCode: string;
  onCodeChange: (raw: string) => void;
  isJoining: boolean;
  onJoin: (asSpectator: boolean) => void;
}

export const RoomCodeTab: React.FC<RoomCodeTabProps> = ({
  playerName,
  onNameChange,
  inputCode,
  onCodeChange,
  isJoining,
  onJoin,
}) => {
  const [codeError, setCodeError] = useState<string | null>(null);
  const codeInputRef = useRef<HTMLInputElement | null>(null);

  const attemptJoin = (asSpectator: boolean) => {
    if (isJoining) return;
    if (inputCode.trim().length !== 6) {
      setCodeError('Vui lòng nhập đủ 6 ký tự mã phòng.');
      codeInputRef.current?.focus();
      return;
    }
    setCodeError(null);
    onJoin(asSpectator);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    attemptJoin(false);
  };

  return (
    <form noValidate onSubmit={handleSubmit} aria-busy={isJoining} className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="lobby-code-player-name"
          className="block text-[13px] font-semibold text-[var(--text-secondary)]"
        >
          Tên hiển thị
        </label>
        <input
          id="lobby-code-player-name"
          type="text"
          autoComplete="nickname"
          value={playerName}
          onChange={(e) => onNameChange(e.target.value)}
          maxLength={24}
          className="w-full min-h-[48px] px-3 py-2 rounded-lg text-base bg-[var(--bg-surface-elevated)] border border-[var(--border-interactive)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] transition-[border-color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
          placeholder="Ví dụ: Kỳ thủ Hà Nội"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="lobby-room-code"
          className="block text-[13px] font-semibold text-[var(--text-secondary)]"
        >
          Mã phòng (6 ký tự)
        </label>
        <input
          ref={codeInputRef}
          id="lobby-room-code"
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          value={inputCode}
          onChange={(e) => {
            onCodeChange(e.target.value);
            if (codeError && e.target.value.trim().length >= 6) {
              setCodeError(null);
            }
          }}
          aria-invalid={Boolean(codeError)}
          aria-describedby={codeError ? 'lobby-room-code-error' : 'lobby-room-code-hint'}
          className={`w-full min-h-[52px] px-4 py-3 rounded-lg font-mono text-2xl font-bold tracking-[0.2em] text-center bg-[var(--bg-surface-elevated)] border-2 text-[var(--text-accent)] placeholder:text-[var(--text-muted)] transition-[border-color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${
            codeError
              ? 'border-[var(--text-danger-strong)] focus:border-[var(--text-danger-strong)]'
              : 'border-[var(--border-interactive)] focus:border-[var(--border-focus)]'
          }`}
          placeholder="ABC123"
        />
        {codeError ? (
          <p id="lobby-room-code-error" role="alert" className="text-[13px] text-center text-[var(--text-danger)]">
            {codeError}
          </p>
        ) : (
          <p id="lobby-room-code-hint" className="text-[13px] text-center text-[var(--text-muted)]">
            Nhập đủ 6 ký tự mã phòng hoặc dán trực tiếp liên kết mời.
          </p>
        )}
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="submit"
          disabled={isJoining}
          className="ui-ease min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm whitespace-nowrap disabled:opacity-50 transition-[background-color,color,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          {isJoining ? 'Đang vào…' : 'Vào thi đấu'}
        </button>
        <button
          type="button"
          disabled={isJoining}
          onClick={() => attemptJoin(true)}
          className="ui-ease min-h-[44px] py-2.5 px-3 rounded-lg font-semibold text-sm whitespace-nowrap disabled:opacity-50 flex items-center justify-center gap-1.5 bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] border border-[var(--border-interactive)] transition-[color,background-color,border-color,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          <Eye className="w-4 h-4 text-[var(--text-accent)] shrink-0" aria-hidden="true" />
          <span>Vào xem trận</span>
        </button>
      </div>
    </form>
  );
};
