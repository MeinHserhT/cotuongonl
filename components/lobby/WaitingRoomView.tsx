'use client';

import React from 'react';
import { Check, Clock, Copy, Loader2, Share2 } from 'lucide-react';
import { PieceColor } from '@/lib/xiangqi-types';

interface WaitingRoomViewProps {
  roomCode: string;
  myColor: PieceColor | null;
  isDark: boolean;
  copiedCode: boolean;
  copiedLink: boolean;
  onCopyCode: (code: string) => void;
  onCopyLink: (code: string) => void;
  onLeaveRoom: () => void;
}

export const WaitingRoomView: React.FC<WaitingRoomViewProps> = ({
  roomCode,
  myColor,
  isDark,
  copiedCode,
  copiedLink,
  onCopyCode,
  onCopyLink,
  onLeaveRoom,
}) => {
  return (
    <div className="p-6 flex-1 flex flex-col items-center justify-center text-center space-y-5">
      <div className="w-14 h-14 rounded-full border-2 border-dashed border-[var(--border-strong)] flex items-center justify-center text-[var(--text-accent)]">
        <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" />
      </div>

      <div className="space-y-1">
        <h3 className="text-base sm:text-lg font-heading font-bold text-[var(--text-primary)]">
          Đang chờ đối thủ vào bàn...
        </h3>
        <p className="text-xs max-w-sm text-[var(--text-secondary)]">
          Hãy chia sẻ mã phòng hoặc gửi link mời cho bạn bè để bắt đầu trận đấu.
        </p>
      </div>

      <div className="w-full max-w-sm p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex flex-col items-center gap-2.5">
        <span className="text-xs font-bold uppercase tracking-widest text-[var(--text-muted)]">
          Mã phòng của bạn
        </span>
        <div className="text-3xl sm:text-4xl font-mono font-bold tracking-widest text-[var(--text-accent)]">
          {roomCode}
        </div>

        <div className="flex items-center gap-2 w-full pt-1">
          <button
            type="button"
            onClick={() => onCopyCode(roomCode)}
            className="flex-1 min-h-[44px] py-2 px-3 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
          >
            {copiedCode ? (
              <Check className="w-3.5 h-3.5 text-[var(--text-success)]" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copiedCode ? 'Đã sao chép' : 'Sao chép mã'}</span>
          </button>
          <button
            type="button"
            onClick={() => onCopyLink(roomCode)}
            className="flex-1 min-h-[44px] py-2 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] text-xs font-bold transition-colors flex items-center justify-center gap-1.5"
          >
            {copiedLink ? (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{copiedLink ? 'Đã chép link' : 'Gửi link mời'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3 text-xs text-[var(--text-secondary)]">
        <span className="flex items-center gap-1">
          <Clock className="w-3.5 h-3.5 text-[var(--text-accent)]" aria-hidden="true" />
          Thời gian: <strong className="text-[var(--text-primary)]">15 phút cố định (60s/nước)</strong>
        </span>
        <span>·</span>
        <span>
          Cầm quân:{' '}
          <strong className={myColor === 'r' ? 'text-[var(--text-danger)]' : 'text-[var(--text-primary)]'}>
            {myColor === 'r' ? 'Quân Đỏ' : 'Quân Đen'}
          </strong>
        </span>
      </div>

      <button
        type="button"
        onClick={onLeaveRoom}
        className={`min-h-[44px] py-2 px-6 rounded-lg border text-xs font-semibold transition-colors ${
          isDark
            ? 'border-red-500/60 bg-red-950/50 hover:bg-red-900/60 text-red-200'
            : 'border-red-300 bg-red-50 hover:bg-red-100 text-[#991B1B]'
        }`}
      >
        Hủy phòng chờ
      </button>
    </div>
  );
};
