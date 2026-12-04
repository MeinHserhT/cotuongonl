'use client';

import React from 'react';
import { Eye, RefreshCw, Users } from 'lucide-react';
import type { PublicRoomSummary } from '@/lib/multiplayer-types';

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
        <span>Phòng đang mở</span>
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
        <div className="space-y-2.5" role="status" aria-live="polite">
          <span className="sr-only">Đang tải danh sách phòng…</span>
          {Array.from({ length: 3 }, (_, i) => (
            <div
              key={i}
              aria-hidden="true"
              className="p-3 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-elevated)] flex items-center justify-between gap-3"
            >
              <div className="space-y-2">
                <span className="xq-skeleton block h-3.5 w-32" />
                <span className="xq-skeleton block h-3 w-44" />
              </div>
              <span className="xq-skeleton block h-11 w-20 rounded-lg" />
            </div>
          ))}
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
                    <span className="text-xs tabular-nums text-[var(--text-secondary)]">
                      {room.hostElo} Elo
                    </span>
                    {room.isRanked && (
                      <span className="text-[11px] px-1.5 py-0.5 rounded border border-[var(--border-strong)] text-[var(--text-accent)] font-semibold">
                        Xếp hạng
                      </span>
                    )}
                  </div>
                  <div className="flex items-center flex-wrap gap-2 text-xs text-[var(--text-muted)]">
                    <span className="tabular-nums">
                      {room.variant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'} · 15 phút · 60s/nước
                    </span>
                    <span>·</span>
                    {isFull ? (
                      <span className="text-[var(--text-success)] font-semibold">
                        Đang thi đấu
                      </span>
                    ) : (
                      <span className="text-[var(--text-secondary)] font-medium">
                        Còn 1 chỗ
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
                    <Eye className="w-3.5 h-3.5" aria-hidden="true" />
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
            <p className="text-sm font-bold text-[var(--text-primary)]">Chưa có phòng nào đang mở</p>
            <p className="text-xs max-w-xs text-[var(--text-secondary)]">
              Tạo phòng mới hoặc vào hàng chờ xếp hạng.
            </p>
          </div>
          <button
            type="button"
            onClick={onSwitchToCreate}
            className="min-h-[44px] py-2 px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)] text-xs font-bold transition-colors hover:bg-[var(--bg-surface-subtle)]"
          >
            Tạo phòng
          </button>
        </div>
      )}
    </div>
  );
};
