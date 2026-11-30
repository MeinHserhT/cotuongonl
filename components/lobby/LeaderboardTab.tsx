'use client';

import React from 'react';
import { Layers, Loader2, RefreshCw, Swords, Trophy } from 'lucide-react';
import { LeaderboardEntry } from '@/lib/multiplayer-types';
import { GameVariant, getRankTier } from '@/lib/xiangqi-types';

interface LeaderboardTabProps {
  leaderboard: LeaderboardEntry[];
  isLoadingLeaderboard: boolean;
  leaderboardVariant: GameVariant;
  onSelectLeaderboardVariant: (variant: GameVariant) => void;
  eloStandard: number;
  eloJieqi: number;
  isDark: boolean;
  onRefreshLeaderboard: () => void;
}

export const LeaderboardTab: React.FC<LeaderboardTabProps> = ({
  leaderboard,
  isLoadingLeaderboard,
  leaderboardVariant,
  onSelectLeaderboardVariant,
  eloStandard,
  eloJieqi,
  isDark,
  onRefreshLeaderboard,
}) => {
  const filtered = leaderboard.filter((item) => {
    if (item.variant) return item.variant === leaderboardVariant;
    return leaderboardVariant === 'standard';
  });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 p-1 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
        <button
          type="button"
          aria-pressed={leaderboardVariant === 'standard'}
          onClick={() => onSelectLeaderboardVariant('standard')}
          className={`min-h-[44px] py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-colors ${
            leaderboardVariant === 'standard'
              ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
          }`}
        >
          <Swords className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>BXH Cờ Ngửa ({eloStandard})</span>
        </button>
        <button
          type="button"
          aria-pressed={leaderboardVariant === 'jieqi'}
          onClick={() => onSelectLeaderboardVariant('jieqi')}
          className={`min-h-[44px] py-2 px-3 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 transition-colors ${
            leaderboardVariant === 'jieqi'
              ? 'bg-[var(--accent)] text-[var(--text-inverse)] shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
          }`}
        >
          <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>BXH Cờ Úp ({eloJieqi})</span>
        </button>
      </div>

      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] gap-2">
        <span className="flex items-center gap-1.5 font-bold text-[var(--text-primary)]">
          <Trophy className="w-3.5 h-3.5 text-[var(--text-accent)] shrink-0" aria-hidden="true" />
          <span>
            {leaderboardVariant === 'jieqi'
              ? 'Bảng vàng Cao Thủ Cờ Úp Toàn Server'
              : 'Bảng vàng Cao Thủ Cờ Ngửa Toàn Server'}
          </span>
        </span>
        <button
          type="button"
          onClick={onRefreshLeaderboard}
          disabled={isLoadingLeaderboard}
          className="min-h-[44px] px-2 flex items-center gap-1 font-bold disabled:opacity-50 text-[var(--text-accent)] hover:underline shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLeaderboard ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Làm mới</span>
        </button>
      </div>

      <div className="border border-[var(--border-default)] rounded-xl overflow-hidden bg-[var(--bg-surface-elevated)]">
        <div className="grid grid-cols-[44px_1fr_80px_76px] py-2 px-3 text-[11px] font-bold uppercase tracking-wider border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)]">
          <span className="text-center">Hạng</span>
          <span>Kỳ thủ</span>
          <span className="text-center">Điểm Elo</span>
          <span className="text-right">Thắng/Bại</span>
        </div>

        <div className="max-h-64 overflow-y-auto divide-y divide-[var(--border-subtle)] text-xs">
          {isLoadingLeaderboard ? (
            <div
              className="py-10 flex flex-col items-center justify-center text-center space-y-2 text-[var(--text-muted)]"
              role="status"
              aria-live="polite"
            >
              <Loader2 className="w-6 h-6 animate-spin text-[var(--text-accent)]" aria-hidden="true" />
              <span>Đang tải bảng xếp hạng...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-2 text-[var(--text-secondary)]">
              <Trophy className="w-7 h-7 mx-auto text-[var(--text-muted)]" aria-hidden="true" />
              <p className="font-semibold text-[var(--text-primary)]">
                Chưa có kỳ thủ xếp hạng ({leaderboardVariant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'}).
              </p>
              <p className="text-xs text-[var(--text-muted)]">
                Hãy đấu 1 trận Xếp Hạng để ghi tên lên bảng vàng.
              </p>
            </div>
          ) : (
            filtered.map((item, idx) => {
              const rankInfo = getRankTier(item.elo, isDark);
              return (
                <div
                  key={`${item.name}-${idx}`}
                  className="grid grid-cols-[44px_1fr_80px_76px] py-2.5 px-3 items-center hover:bg-[var(--bg-surface-active)] transition-colors"
                >
                  <span className="text-center font-bold font-mono tabular-nums text-[var(--text-primary)]">
                    #{idx + 1}
                  </span>
                  <div className="truncate pr-2">
                    <span className="font-semibold truncate text-[var(--text-primary)] block">{item.name}</span>
                    <span className="block text-[11px] text-[var(--text-muted)]">
                      {rankInfo.tier} · {item.winRate}% thắng
                    </span>
                  </div>
                  <span className="text-center font-mono tabular-nums font-bold text-[var(--text-accent)]">
                    {item.elo}
                  </span>
                  <span className="text-right font-mono tabular-nums text-xs text-[var(--text-muted)]">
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
