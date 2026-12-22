'use client';

import React from 'react';
import { Swords, Layers } from 'lucide-react';
import { GameVariant, getRankTier } from '@/lib/xiangqi-types';
import { handleRovingKeyDown } from '@/hooks/useRovingFocus';

export interface VariantEloSummary {
  elo: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
}

export interface VariantEloTabsProps {
  selectedVariant: GameVariant;
  onSelect: (variant: GameVariant) => void;
  eloStandard: number;
  eloJieqi: number;
  statsStandard?: VariantEloSummary;
  statsJieqi?: VariantEloSummary;
  isDark?: boolean;
  displayMode?: 'compact' | 'stats' | 'ranked';
}

export const VariantEloTabs: React.FC<VariantEloTabsProps> = React.memo(({
  selectedVariant,
  onSelect,
  eloStandard,
  eloJieqi,
  statsStandard,
  statsJieqi,
  isDark = true,
  displayMode = 'compact',
}) => {
  const rankStd = getRankTier(eloStandard || 1200, isDark);
  const rankJq = getRankTier(eloJieqi || 1200, isDark);

  const cards: Array<{
    id: GameVariant;
    label: string;
    icon: typeof Swords;
    elo: number;
    rank: ReturnType<typeof getRankTier>;
    stats?: VariantEloSummary;
  }> = [
    {
      id: 'standard',
      label: 'Cờ Ngửa',
      icon: Swords,
      elo: eloStandard || 1200,
      rank: rankStd,
      stats: statsStandard,
    },
    {
      id: 'jieqi',
      label: 'Cờ Úp',
      icon: Layers,
      elo: eloJieqi || 1200,
      rank: rankJq,
      stats: statsJieqi,
    },
  ];

  const selectedIndex = Math.max(0, cards.findIndex((c) => c.id === selectedVariant));

  return (
    <div
      role="radiogroup"
      aria-label="Chọn thể loại cờ"
      className="grid grid-cols-2 gap-2"
    >
      {cards.map((card, idx) => {
        const Icon = card.icon;
        const isActive = selectedVariant === card.id;
        const progress = Math.min(100, Math.max(0, card.rank.progressPercent));
        const rovingProps = {
          tabIndex: idx === selectedIndex ? 0 : -1,
          onKeyDown: (e: React.KeyboardEvent<HTMLButtonElement>) =>
            handleRovingKeyDown(e, {
              index: idx,
              count: cards.length,
              onSelect: (nextIdx) => onSelect(cards[nextIdx].id),
            }),
        };

        if (displayMode === 'ranked') {
          return (
            <button
              key={card.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              onClick={() => onSelect(card.id)}
              {...rovingProps}
              className={`ui-ease min-h-[44px] p-3 rounded-xl border text-left transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${
                isActive
                  ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] ring-1 ring-[var(--border-strong)]'
                  : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)]'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5 gap-1.5">
                <span className="text-[13px] font-bold flex items-center gap-1.5 text-[var(--text-accent)] whitespace-nowrap">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{card.label}</span>
                </span>
                <span className="text-[13px] font-medium text-[var(--text-secondary)] truncate">
                  {card.rank.tier}
                </span>
              </div>

              <div className="flex items-baseline gap-1.5 mb-2">
                <span className="text-2xl font-bold tabular-nums leading-none text-[var(--text-primary)]">
                  {card.elo}
                </span>
                <span className="text-[13px] text-[var(--text-muted)]">Elo</span>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[13px] text-[var(--text-muted)] tabular-nums gap-1">
                  <span className="truncate">Mốc tiếp</span>
                  <span>{card.rank.nextThreshold}</span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Tiến độ lên hạng ${card.label}`}
                  className="h-1.5 rounded-full overflow-hidden bg-[var(--bg-surface)]"
                >
                  <div
                    className="h-full w-full origin-left bg-[var(--accent)] rounded-full ui-ease transition-[transform] duration-[var(--dur-slow)] ease-[var(--ease-out-smooth)]"
                    style={{ transform: `scaleX(${progress / 100})` }}
                  />
                </div>
              </div>
            </button>
          );
        }

        if (displayMode === 'stats') {
          const s = card.stats || {
            elo: card.elo,
            games: 0,
            wins: 0,
            losses: 0,
            draws: 0,
            winRate: 0,
          };

          return (
            <button
              key={card.id}
              type="button"
              role="radio"
              aria-checked={isActive}
              onClick={() => onSelect(card.id)}
              {...rovingProps}
              className={`ui-ease min-h-[44px] p-2.5 rounded-lg border text-left transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex flex-col gap-1 ${
                isActive
                  ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-primary)]'
                  : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              <div className="w-full flex items-center justify-between gap-1">
                <span className="text-[13px] font-semibold flex items-center gap-1.5 whitespace-nowrap">
                  <Icon
                    aria-hidden="true"
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? 'text-[var(--text-accent)]' : 'text-[var(--text-secondary)]'
                    }`}
                  />
                  <span>{card.label}</span>
                </span>
                <span className="text-[13px] font-medium truncate text-[var(--text-secondary)]">
                  {card.rank.tier}
                </span>
              </div>

              <div className="flex items-baseline gap-1 pt-0.5 tabular-nums">
                <span className="text-lg font-bold leading-none text-[var(--text-primary)]">{card.elo}</span>
                <span className="text-[13px] text-[var(--text-muted)]">Elo</span>
              </div>

              <div className="text-[13px] tabular-nums truncate text-[var(--text-muted)]">
                {s.games > 0 ? `${s.games} ván · thắng ${s.winRate}%` : 'Chưa có ván nào'}
              </div>
            </button>
          );
        }

        return (
          <button
            key={card.id}
            type="button"
            role="radio"
            aria-checked={isActive}
            onClick={() => onSelect(card.id)}
            {...rovingProps}
            className={`ui-ease min-h-[44px] p-3 rounded-xl border text-left transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${
              isActive
                ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)]'
                : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)]'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span
                className={`text-[13px] font-bold flex items-center gap-1.5 ${
                  isActive ? 'text-[var(--text-accent)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{card.label}</span>
              </span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-bold tabular-nums leading-none text-[var(--text-primary)]">
                {card.elo}
              </span>
              <span className="text-[13px] text-[var(--text-muted)]">Elo</span>
            </div>
            <span className="text-[13px] font-medium mt-1 block truncate text-[var(--text-secondary)]">
              {card.rank.tier}
            </span>
          </button>
        );
      })}
    </div>
  );
});

VariantEloTabs.displayName = 'VariantEloTabs';
