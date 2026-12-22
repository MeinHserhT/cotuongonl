'use client';

import React from 'react';
import { Layers, RefreshCw, Swords, Trophy } from 'lucide-react';
import type { LeaderboardEntry } from '@/lib/multiplayer-types';
import { GameVariant, getRankTier } from '@/lib/xiangqi-types';
import { handleRovingKeyDown } from '@/hooks/useRovingFocus';

export interface LeaderboardTabProps {
  leaderboard: LeaderboardEntry[];
  isLoadingLeaderboard: boolean;
  leaderboardVariant: GameVariant;
  onSelectLeaderboardVariant: (variant: GameVariant) => void;
  eloStandard: number;
  eloJieqi: number;
  isDark: boolean;
  isConnected?: boolean;
  onReconnect?: () => void;
  onRefreshLeaderboard: () => void;
}

export const LeaderboardTab: React.FC<LeaderboardTabProps> = ({
  leaderboard,
  isLoadingLeaderboard,
  leaderboardVariant,
  onSelectLeaderboardVariant,
  isDark,
  isConnected = true,
  onReconnect,
  onRefreshLeaderboard,
}) => {
  const filtered = leaderboard.filter((item) => {
    if (item.variant) return item.variant === leaderboardVariant;
    return leaderboardVariant === 'standard';
  });

  const gridColsClass = 'grid grid-cols-[40px_minmax(0,1fr)_56px_minmax(82px,auto)] gap-1.5';

  return (
    <div className="space-y-3">
      <div
        role="tablist"
        aria-label="Chọn bảng xếp hạng theo thể loại cờ"
        className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-surface-subtle)]"
      >
        <button
          id="leaderboard-tab-standard"
          type="button"
          role="tab"
          aria-selected={leaderboardVariant === 'standard'}
          aria-controls="leaderboard-tabpanel"
          tabIndex={leaderboardVariant === 'standard' ? 0 : -1}
          onClick={() => onSelectLeaderboardVariant('standard')}
          onKeyDown={(e) =>
            handleRovingKeyDown(e, {
              index: 0,
              count: 2,
              onSelect: (nextIdx) => onSelectLeaderboardVariant(nextIdx === 0 ? 'standard' : 'jieqi'),
            })
          }
          className={`ui-ease min-h-[44px] py-2 px-3 rounded-lg border font-semibold text-sm flex items-center justify-center gap-1.5 transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${
            leaderboardVariant === 'standard'
              ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
          }`}
        >
          <Swords className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Cờ Ngửa</span>
        </button>
        <button
          id="leaderboard-tab-jieqi"
          type="button"
          role="tab"
          aria-selected={leaderboardVariant === 'jieqi'}
          aria-controls="leaderboard-tabpanel"
          tabIndex={leaderboardVariant === 'jieqi' ? 0 : -1}
          onClick={() => onSelectLeaderboardVariant('jieqi')}
          onKeyDown={(e) =>
            handleRovingKeyDown(e, {
              index: 1,
              count: 2,
              onSelect: (nextIdx) => onSelectLeaderboardVariant(nextIdx === 0 ? 'standard' : 'jieqi'),
            })
          }
          className={`ui-ease min-h-[44px] py-2 px-3 rounded-lg border font-semibold text-sm flex items-center justify-center gap-1.5 transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${
            leaderboardVariant === 'jieqi'
              ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
              : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
          }`}
        >
          <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Cờ Úp</span>
        </button>
      </div>

      <div className="flex items-center justify-between text-[13px] text-[var(--text-secondary)] gap-2">
        <span className="font-semibold text-[var(--text-primary)]">
          Top kỳ thủ {leaderboardVariant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'}
        </span>
        <button
          type="button"
          onClick={onRefreshLeaderboard}
          disabled={isLoadingLeaderboard}
          className="ui-ease min-h-[44px] px-2 flex items-center gap-1.5 font-semibold disabled:opacity-50 text-[var(--text-accent)] hover:underline shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${isLoadingLeaderboard ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Làm mới</span>
        </button>
      </div>

      <div
        id="leaderboard-tabpanel"
        role="tabpanel"
        aria-labelledby={leaderboardVariant === 'standard' ? 'leaderboard-tab-standard' : 'leaderboard-tab-jieqi'}
        className="border border-[var(--border-default)] rounded-xl overflow-hidden bg-[var(--bg-surface-elevated)]"
      >
        <div className={`${gridColsClass} py-2.5 px-3 text-[13px] font-semibold border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)]`}>
          <span className="text-center">Hạng</span>
          <span>Kỳ thủ</span>
          <span className="text-center">Elo</span>
          <span className="text-right whitespace-nowrap">Thắng/Bại</span>
        </div>

        <div className="max-h-64 overflow-y-auto overscroll-contain divide-y divide-[var(--border-subtle)] text-[13px]">
          {isLoadingLeaderboard ? (
            <div aria-busy="true">
              <p role="status" aria-live="polite" className="px-3 pt-2.5 pb-1 text-[13px] text-[var(--text-muted)]">
                Đang tải bảng xếp hạng…
              </p>
              {Array.from({ length: 5 }, (_, i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className={`${gridColsClass} py-2.5 px-3 items-center`}
                >
                  <span className="xq-skeleton h-3.5 w-6 mx-auto" />
                  <div className="space-y-1.5 pr-2">
                    <span className="xq-skeleton block h-3.5 w-28" />
                    <span className="xq-skeleton block h-3 w-20" />
                  </div>
                  <span className="xq-skeleton h-3.5 w-10 mx-auto" />
                  <span className="xq-skeleton h-3.5 w-10 ml-auto" />
                </div>
              ))}
            </div>
          ) : !isConnected && filtered.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-3 text-[var(--text-secondary)]">
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                Không thể tải bảng xếp hạng
              </p>
              <p className="text-[13px] text-[var(--text-muted)]">
                Kết nối tới máy chủ trực tuyến đang gián đoạn. Thử kết nối lại để cập nhật bảng xếp hạng.
              </p>
              <button
                type="button"
                onClick={onReconnect || onRefreshLeaderboard}
                className="ui-ease min-h-[44px] px-4 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-accent)] text-[13px] font-semibold transition-[color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                Thử kết nối lại
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-3 text-[var(--text-secondary)]">
              <Trophy className="w-7 h-7 mx-auto text-[var(--text-muted)]" aria-hidden="true" />
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[var(--text-primary)]">
                  Chưa có kỳ thủ nào trên bảng xếp hạng
                </p>
                <p className="text-[13px] text-[var(--text-muted)]">
                  Hoàn thành một trận xếp hạng hoặc bấm làm mới để cập nhật danh sách.
                </p>
              </div>
              <button
                type="button"
                onClick={onRefreshLeaderboard}
                className="ui-ease min-h-[44px] px-4 py-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-accent)] text-[13px] font-semibold transition-[color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                Làm mới bảng xếp hạng
              </button>
            </div>
          ) : (
            filtered.map((item, idx) => {
              const rankInfo = getRankTier(item.elo, isDark);
              return (
                <div
                  key={`${item.name}-${idx}`}
                  className={`${gridColsClass} py-2.5 px-3 items-center hover:bg-[var(--bg-surface-active)] transition-[background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]`}
                >
                  <span className="text-center font-bold tabular-nums text-[var(--text-primary)]">
                    #{idx + 1}
                  </span>
                  <div className="min-w-0 pr-2">
                    <span className="font-semibold text-sm truncate text-[var(--text-primary)] block">
                      {item.name}
                    </span>
                    <span className="block text-[13px] text-[var(--text-muted)] truncate tabular-nums">
                      {rankInfo.tier} · {item.winRate}% thắng
                    </span>
                  </div>
                  <span className="text-center tabular-nums font-bold text-sm text-[var(--text-primary)]">
                    {item.elo}
                  </span>
                  <span className="text-right tabular-nums text-[13px] text-[var(--text-muted)] whitespace-nowrap">
                    <span className="text-[var(--text-success)] font-semibold">{item.wins}</span>/
                    <span className="text-[var(--text-danger)] font-semibold">{item.losses}</span>
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
