'use client';

import React from 'react';
import { Check, Copy, Loader2 } from 'lucide-react';
import { GameVariant } from '@/lib/xiangqi-types';
import { VariantEloTabs } from '../VariantEloTabs';

export interface RankedMatchTabProps {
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
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        onToggleRankedSearch();
      }}
      className="space-y-4"
    >
      <div className="space-y-2">
        <span className="block text-[13px] font-semibold text-[var(--text-secondary)]">
          Thể loại cờ
        </span>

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
          className="block text-[13px] font-semibold text-[var(--text-secondary)]"
        >
          Tên hiển thị
        </label>
        <input
          id="lobby-ranked-player-name"
          type="text"
          autoComplete="nickname"
          value={playerName}
          onChange={(e) => onNameChange(e.target.value)}
          maxLength={24}
          className="w-full min-h-[48px] px-3 py-2 rounded-lg text-base bg-[var(--bg-surface-elevated)] border border-[var(--border-interactive)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--border-focus)] transition-[border-color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
          placeholder="Ví dụ: Kỳ thủ Hà Nội"
        />
      </div>

      <button
        type="submit"
        className="ui-ease w-full min-h-[48px] py-3 px-4 rounded-lg font-bold text-sm whitespace-nowrap transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex flex-col items-center justify-center gap-1 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)]"
      >
        {isRankedSearching ? (
          <>
            <span className="flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Đang tìm đối thủ…</span>
              <span className="tabular-nums">{searchTimerLabel}</span>
            </span>
            <span className="text-[13px] font-medium opacity-90">Nhấn để hủy</span>
          </>
        ) : (
          <span className="flex items-center justify-center gap-2">
            <span>Tìm trận {rankedVariant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa'}</span>
          </span>
        )}
      </button>

      {isRankedSearching && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-[var(--radius-md)] border-l-2 border-l-[var(--border-strong)] bg-[var(--bg-surface-subtle)] text-[13px] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-success)] tabular-nums">
              {waitingRoomCode ? (
                <span>
                  Đang chờ ở bàn <span className="font-mono">#{waitingRoomCode}</span>
                </span>
              ) : (
                <span>Đang vào hàng chờ…</span>
              )}
            </div>
            {waitingRoomCode && (
              <button
                type="button"
                onClick={() => onCopyCode(waitingRoomCode)}
                className="ui-ease min-h-[44px] px-3 py-1.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] text-[13px] font-semibold whitespace-nowrap flex items-center gap-1.5 shrink-0 transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                {copiedCode ? (
                  <Check className="xq-pop w-4 h-4 text-[var(--text-success)]" aria-hidden="true" />
                ) : (
                  <Copy className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{copiedCode ? 'Đã sao chép' : 'Sao chép mã'}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </form>
  );
};
