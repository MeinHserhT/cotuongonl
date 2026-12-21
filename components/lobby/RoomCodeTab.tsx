'use client';

import React from 'react';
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
  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label
          htmlFor="lobby-code-player-name"
          className="block text-[13px] font-semibold text-[var(--text-secondary)]"
        >
          Tên của bạn
        </label>
        <input
          id="lobby-code-player-name"
          type="text"
          value={playerName}
          onChange={(e) => onNameChange(e.target.value)}
          maxLength={24}
          className="w-full min-h-[44px] px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface-elevated)] border border-[var(--border-interactive)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] transition-[border-color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
          placeholder="Nhập tên hiển thị"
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
          id="lobby-room-code"
          type="text"
          value={inputCode}
          onChange={(e) => onCodeChange(e.target.value)}
          aria-describedby="lobby-room-code-hint"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && inputCode.length === 6 && !isJoining) {
              onJoin(false);
            }
          }}
          className="w-full min-h-[52px] px-4 py-3 rounded-lg font-mono text-2xl font-bold tracking-[0.2em] text-center bg-[var(--bg-surface-elevated)] border-2 border-[var(--border-interactive)] text-[var(--text-accent)] focus:border-[var(--border-focus)] placeholder:text-[var(--text-muted)] transition-[border-color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
          placeholder="ABC123"
        />
        <p id="lobby-room-code-hint" className="text-[13px] text-center text-[var(--text-muted)]">
          Nhập đủ 6 ký tự mã phòng hoặc dán trực tiếp đường dẫn mời
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={inputCode.length !== 6 || isJoining}
          onClick={() => onJoin(false)}
          className="ui-ease min-h-[44px] py-2.5 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-sm whitespace-nowrap disabled:opacity-40 transition-[background-color,color,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          {isJoining ? 'Đang vào…' : 'Vào thi đấu'}
        </button>
        <button
          type="button"
          disabled={inputCode.length !== 6 || isJoining}
          onClick={() => onJoin(true)}
          className="ui-ease min-h-[44px] py-2.5 px-3 rounded-lg font-semibold text-sm whitespace-nowrap disabled:opacity-40 flex items-center justify-center gap-1.5 bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] border border-[var(--border-interactive)] transition-[color,background-color,border-color,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
        >
          <Eye className="w-4 h-4 text-[var(--text-accent)] shrink-0" aria-hidden="true" />
          <span>Vào xem trận</span>
        </button>
      </div>
    </div>
  );
};
