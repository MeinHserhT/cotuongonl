'use client';

import React from 'react';
import { Clock, Eye, Loader2, RefreshCw, Users } from 'lucide-react';
import { PublicRoomSummary } from '@/lib/multiplayer-types';

interface PublicRoomsTabProps {
  publicRooms: PublicRoomSummary[];
  isLoadingRooms: boolean;
  isJoining: boolean;
  onRefreshRooms: () => void;
  onJoinPublicRoom: (roomCode: string, asSpectator: boolean) => void;
  onSwitchToCreate: () => void;
}

export const PublicRoomsTab: React.FC<PublicRoomsTabProps> = ({
  publicRooms,
  isLoadingRooms,
  isJoining,
  onRefreshRooms,
  onJoinPublicRoom,
  onSwitchToCreate,
}) => {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] gap-2">
        <span>Các bàn cờ đang mở tìm đối thủ hoặc đang thi đấu:</span>
        <button
          type="button"
          onClick={onRefreshRooms}
          disabled={isLoadingRooms}
          className="min-h-[44px] px-2 flex items-center gap-1 text-[var(--text-accent)] hover:underline font-semibold disabled:opacity-50 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoadingRooms ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Làm mới</span>
        </button>
      </div>

      {isLoadingRooms ? (
        <div
          className="py-12 flex flex-col items-center justify-center text-center space-y-2 text-[var(--text-muted)] text-xs"
          role="status"
          aria-live="polite"
        >
          <Loader2 className="w-6 h-6 animate-spin text-[var(--text-accent)]" aria-hidden="true" />
          <span>Đang tải danh sách phòng chờ...</span>
        </div>
      ) : publicRooms.length > 0 ? (
        <div className="space-y-2.5">
          {publicRooms.map((room) => {
            const isFull = room.openSide === null;
            return (
              <div
                key={room.roomCode}
                className="p-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-elevated)] hover:border-[var(--border-strong)] transition-colors flex items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span className="font-bold text-sm truncate text-[var(--text-primary)]">
                      {room.hostName}
                    </span>
                    <span className="text-[11px] px-1.5 py-0.5 rounded font-semibold border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]">
                      {room.variant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'}
                    </span>
                    <span className="text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-accent)] font-bold">
                      {room.hostElo} Elo
                    </span>
                    {room.isRanked && (
                      <span className="text-[11px] px-1.5 py-0.5 rounded border border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-semibold">
                        Xếp Hạng
                      </span>
                    )}
                  </div>
                  <div className="flex items-center flex-wrap gap-2 text-xs text-[var(--text-muted)]">
                    <span className="flex items-center gap-1 font-mono tabular-nums text-[var(--text-secondary)] font-semibold">
                      <Clock className="w-3 h-3 text-[var(--text-accent)]" aria-hidden="true" />
                      15 phút · 60s/nước
                    </span>
                    <span>·</span>
                    {isFull ? (
                      <span className="text-[var(--text-success)] font-semibold">
                        Đang thi đấu
                      </span>
                    ) : (
                      <span className="text-[var(--text-secondary)] font-medium">
                        Bốc thăm màu quân (50/50)
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!isFull && (
                    <button
                      type="button"
                      disabled={isJoining}
                      onClick={() => onJoinPublicRoom(room.roomCode, false)}
                      className="min-h-[44px] py-2 px-3 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs transition-colors shadow-sm disabled:opacity-50"
                    >
                      Vào chơi
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={isJoining}
                    onClick={() => onJoinPublicRoom(room.roomCode, true)}
                    aria-label={`Xem trận đấu của ${room.hostName}`}
                    className="min-h-[44px] min-w-[44px] py-2 px-2.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-xs font-semibold flex items-center justify-center gap-1 transition-colors"
                    title="Vào xem trận đấu với tư cách khán giả"
                  >
                    <Eye className="w-3.5 h-3.5 text-[var(--text-accent)]" aria-hidden="true" />
                    <span className="hidden sm:inline">Xem</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="py-10 flex flex-col items-center justify-center text-center space-y-3">
          <div className="w-12 h-12 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] flex items-center justify-center">
            <Users className="w-6 h-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-[var(--text-primary)]">Chưa có phòng công khai nào</p>
            <p className="text-xs max-w-xs text-[var(--text-secondary)]">
              Tạo bàn cờ mới hoặc vào hàng chờ Xếp Hạng để ghép trận ngay.
            </p>
          </div>
          <button
            type="button"
            onClick={onSwitchToCreate}
            className="min-h-[44px] py-2 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)] text-xs font-bold transition-colors hover:bg-[var(--bg-surface-subtle)]"
          >
            Tạo bàn cờ ngay
          </button>
        </div>
      )}
    </div>
  );
};
