'use client';

import React from 'react';
import { Eye } from 'lucide-react';

interface RoomCodeTabProps {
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
          className="block text-xs font-semibold text-[var(--text-secondary)]"
        >
          Tên của bạn
        </label>
        <input
          id="lobby-code-player-name"
          type="text"
          value={playerName}
          onChange={(e) => onNameChange(e.target.value)}
          maxLength={24}
          className="w-full min-h-[44px] px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface-elevated)] border border-[var(--border-interactive)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] transition-colors"
          placeholder="Nhập tên..."
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="lobby-room-code"
          className="block text-xs font-semibold text-[var(--text-secondary)]"
        >
          Mã phòng (6 ký tự)
        </label>
        <input
          id="lobby-room-code"
          type="text"
          value={inputCode}
          onChange={(e) => onCodeChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && inputCode.length === 6 && !isJoining) {
              onJoin(false);
            }
          }}
          className="w-full px-4 py-3 rounded-lg font-mono text-2xl font-bold tracking-widest text-center uppercase bg-[var(--bg-surface-elevated)] border-2 border-[var(--border-interactive)] text-[var(--text-accent)] focus:border-[var(--border-focus)] placeholder:text-[var(--text-muted)] transition-colors"
          placeholder="ABC123"
        />
        <p className="text-xs text-center text-[var(--text-muted)]">
          Nhập mã 6 ký tự hoặc dán trực tiếp đường link mời
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={inputCode.length !== 6 || isJoining}
          onClick={() => onJoin(false)}
          className="min-h-[44px] py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs shadow-sm disabled:opacity-40 transition-colors"
        >
          {isJoining ? 'Đang vào...' : 'Vào thi đấu'}
        </button>
        <button
          type="button"
          disabled={inputCode.length !== 6 || isJoining}
          onClick={() => onJoin(true)}
          className="min-h-[44px] py-2.5 rounded-lg font-bold text-xs shadow-sm disabled:opacity-40 flex items-center justify-center gap-1.5 bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] border border-[var(--border-interactive)] transition-colors"
        >
          <Eye className="w-3.5 h-3.5 text-[var(--text-accent)]" aria-hidden="true" />
          <span>Vào xem trận</span>
        </button>
      </div>
    </div>
  );
};
