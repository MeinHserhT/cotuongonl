'use client';

import React from 'react';
import { Check, Copy, Flame, Loader2 } from 'lucide-react';
import { GameVariant } from '@/lib/xiangqi-types';
import { VariantEloTabs } from '../VariantEloTabs';

interface RankedMatchTabProps {
  rankedVariant: GameVariant;
  onSelectRankedVariant: (variant: GameVariant) => void;
  eloStandard: number;
  eloJieqi: number;
  isDark: boolean;
  playerName: string;
  onNameChange: (name: string) => void;
  isRankedSearching: boolean;
  searchTimerLabel: string;
  waitingRoomCode?: string;
  copiedCode: boolean;
  onCopyCode: (code: string) => void;
  onToggleRankedSearch: () => void;
}

export const RankedMatchTab: React.FC<RankedMatchTabProps> = ({
  rankedVariant,
  onSelectRankedVariant,
  eloStandard,
  eloJieqi,
  isDark,
  playerName,
  onNameChange,
  isRankedSearching,
  searchTimerLabel,
  waitingRoomCode,
  copiedCode,
  onCopyCode,
  onToggleRankedSearch,
}) => {
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-accent)]">
          <Flame className="w-4 h-4" aria-hidden="true" />
          <span>Chọn Thể Loại Đấu Xếp Hạng &amp; Điểm Elo Riêng</span>
        </div>

        <VariantEloTabs
          selectedVariant={rankedVariant}
          onSelect={onSelectRankedVariant}
          eloStandard={eloStandard}
          eloJieqi={eloJieqi}
          isDark={isDark}
          displayMode="ranked"
        />
      </div>

      <div className="space-y-1.5">
        <label
          htmlFor="lobby-ranked-player-name"
          className="block text-xs font-semibold text-[var(--text-secondary)]"
        >
          Tên hiển thị thi đấu
        </label>
        <input
          id="lobby-ranked-player-name"
          type="text"
          value={playerName}
          onChange={(e) => onNameChange(e.target.value)}
          maxLength={24}
          className="w-full min-h-[44px] px-3 py-2 rounded-lg text-sm bg-[var(--bg-surface-elevated)] border border-[var(--border-interactive)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] transition-colors"
          placeholder="Nhập tên..."
        />
      </div>

      <button
        type="button"
        onClick={onToggleRankedSearch}
        className="w-full min-h-[48px] py-3 px-4 rounded-lg font-bold text-sm transition-colors flex flex-col items-center justify-center gap-1 shadow-md bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)]"
      >
        {isRankedSearching ? (
          <>
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>
                {`Đang Tìm Đối Thủ ${rankedVariant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'}... (${searchTimerLabel})`}
              </span>
            </span>
            <span className="text-xs font-medium opacity-90">
              {waitingRoomCode
                ? `Bàn chờ #${waitingRoomCode} · Đang ghép đối thủ trên máy chủ (Nhấn để Hủy)`
                : 'Đang phát tín hiệu lên máy chủ ghép trận... (Nhấn để Hủy)'}
            </span>
          </>
        ) : (
          <span className="flex items-center justify-center gap-2">
            <Flame className="w-4 h-4" aria-hidden="true" />
            <span>
              {rankedVariant === 'jieqi'
                ? `Tìm Trận Đấu Xếp Hạng Cờ Úp (${eloJieqi} Elo)`
                : `Tìm Trận Đấu Xếp Hạng Cờ Ngửa (${eloStandard} Elo)`}
            </span>
          </span>
        )}
      </button>

      {isRankedSearching && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] text-xs space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-[var(--text-success)]">
              <span>
                {waitingRoomCode
                  ? `Hàng chờ máy chủ hoạt động · Mã bàn: #${waitingRoomCode}`
                  : 'Đang đồng bộ hàng chờ máy chủ...'}
              </span>
            </div>
            {waitingRoomCode && (
              <button
                type="button"
                onClick={() => onCopyCode(waitingRoomCode)}
                className="min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] text-xs font-bold flex items-center gap-1 shrink-0"
              >
                {copiedCode ? (
                  <Check className="w-3.5 h-3.5 text-[var(--text-success)]" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedCode ? 'Đã chép mã' : `Chép mã #${waitingRoomCode}`}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
