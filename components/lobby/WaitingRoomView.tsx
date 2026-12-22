'use client';

import React from 'react';
import { Check, Clock, Copy, Loader2, Share2 } from 'lucide-react';
import { PieceColor } from '@/lib/xiangqi-types';

export interface WaitingRoomViewProps {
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
  copiedCode,
  copiedLink,
  onCopyCode,
  onCopyLink,
  onLeaveRoom,
}) => {
  return (
    <div className="p-6 flex-1 flex flex-col items-center justify-center text-center space-y-5 overflow-y-auto overscroll-contain">
      <div className="w-14 h-14 rounded-full border-2 border-dashed border-[var(--border-strong)] flex items-center justify-center text-[var(--text-accent)]">
        <Loader2 className="w-7 h-7 animate-spin" aria-hidden="true" />
      </div>

      <div className="space-y-1" role="status" aria-live="polite">
        <h3 className="text-base sm:text-lg font-heading font-bold text-[var(--text-primary)]">
          Đang chờ đối thủ vào bàn…
        </h3>
        <p className="text-sm max-w-sm text-[var(--text-secondary)]">
          Chia sẻ mã phòng hoặc gửi liên kết mời cho bạn bè để bắt đầu trận đấu.
        </p>
      </div>

      <div className="w-full max-w-sm p-4 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex flex-col items-center gap-2.5">
        <span className="text-[13px] font-semibold text-[var(--text-secondary)]">
          Mã phòng của bạn
        </span>
        <div className="text-3xl sm:text-4xl font-mono font-bold tracking-[0.2em] text-[var(--text-accent)]">
          {roomCode}
        </div>

        <div className="flex items-center gap-2 w-full pt-1">
          <button
            type="button"
            onClick={() => onCopyCode(roomCode)}
            className="ui-ease flex-1 min-h-[44px] py-2 px-3 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-[13px] font-semibold whitespace-nowrap transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center justify-center gap-1.5"
          >
            {copiedCode ? (
              <Check className="xq-pop w-4 h-4 text-[var(--text-success)] shrink-0" aria-hidden="true" />
            ) : (
              <Copy className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{copiedCode ? 'Đã sao chép' : 'Sao chép mã'}</span>
          </button>
          <button
            type="button"
            onClick={() => onCopyLink(roomCode)}
            className="ui-ease flex-1 min-h-[44px] py-2 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] text-[13px] font-bold whitespace-nowrap transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center justify-center gap-1.5"
          >
            {copiedLink ? (
              <Check className="xq-pop w-4 h-4 shrink-0" aria-hidden="true" />
            ) : (
              <Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            )}
            <span>{copiedLink ? 'Đã chép liên kết' : 'Gửi liên kết mời'}</span>
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[13px] text-[var(--text-secondary)] tabular-nums">
        <span className="flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-[var(--text-accent)] shrink-0" aria-hidden="true" />
          Thời gian: <strong className="text-[var(--text-primary)]">15 phút (60s/nước)</strong>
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
        className="ui-ease min-h-[44px] py-2 px-6 rounded-lg border border-[var(--text-danger-strong)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] text-[var(--text-danger)] text-sm font-semibold whitespace-nowrap transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
      >
        Hủy phòng chờ
      </button>
    </div>
  );
};
