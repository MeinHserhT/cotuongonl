'use client';

import React from 'react';
import { Swords, Layers } from 'lucide-react';
import { GameVariant, getRankTier } from '@/lib/xiangqi-types';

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

  return (
    <div className="grid grid-cols-2 gap-2">
      {cards.map((card) => {
        const Icon = card.icon;
        const isActive = selectedVariant === card.id;

        if (displayMode === 'ranked') {
          return (
            <button
              key={card.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelect(card.id)}
              className={`min-h-[44px] p-3 rounded-xl border text-left transition-colors ${
                isActive
                  ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] ring-1 ring-[var(--border-strong)]'
                  : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)]'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5 gap-1">
                <span className="text-xs font-bold flex items-center gap-1.5 text-[var(--text-accent)]">
                  <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{card.label}</span>
                </span>
                <span className="text-xs font-medium text-[var(--text-secondary)] truncate">
                  {card.rank.tier}
                </span>
              </div>

              <div className="flex items-baseline gap-1 mb-2">
                <span className="text-2xl font-bold tabular-nums leading-none text-[var(--text-primary)]">
                  {card.elo}
                </span>
                <span className="text-xs text-[var(--text-muted)]">Elo</span>
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-xs text-[var(--text-muted)] tabular-nums">
                  <span>Hạng tiếp theo</span>
                  <span>{card.rank.nextThreshold}</span>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden bg-[var(--bg-surface)]">
                  <div
                    className="h-full bg-[var(--accent)] rounded-full transition-all duration-300"
                    style={{ width: `${card.rank.progressPercent}%` }}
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
              aria-pressed={isActive}
              onClick={() => onSelect(card.id)}
              className={`min-h-[44px] p-2.5 rounded-lg border text-left transition-colors flex flex-col gap-1 ${
                isActive
                  ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-primary)]'
                  : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              <div className="w-full flex items-center justify-between gap-1">
                <span className="text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap">
                  <Icon
                    aria-hidden="true"
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isActive ? 'text-[var(--text-accent)]' : 'text-[var(--text-secondary)]'
                    }`}
                  />
                  <span>{card.label}</span>
                </span>
                <span className="text-xs font-medium truncate text-[var(--text-secondary)]">
                  {card.rank.tier}
                </span>
              </div>

              <div className="flex items-baseline gap-1 pt-0.5 tabular-nums">
                <span className="text-lg font-bold leading-none text-[var(--text-primary)]">{card.elo}</span>
                <span className="text-xs text-[var(--text-muted)]">Elo</span>
              </div>

              <div className="text-xs tabular-nums truncate text-[var(--text-muted)]">
                {s.games > 0 ? `${s.games} ván · thắng ${s.winRate}%` : 'Chưa có ván nào'}
              </div>
            </button>
          );
        }

        return (
          <button
            key={card.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onSelect(card.id)}
            className={`min-h-[44px] p-3 rounded-xl border text-left transition-colors ${
              isActive
                ? 'border-[var(--border-strong)] bg-[var(--bg-surface-subtle)]'
                : 'border-[var(--border-interactive)] bg-transparent hover:bg-[var(--bg-surface-active)]'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span
                className={`text-xs font-bold flex items-center gap-1.5 ${
                  isActive ? 'text-[var(--text-accent)]' : 'text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{card.label}</span>
              </span>
            </div>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-bold tabular-nums leading-none text-[var(--text-primary)]">
                {card.elo}
              </span>
              <span className="text-xs text-[var(--text-muted)]">Elo</span>
            </div>
            <span className="text-xs font-medium mt-1 block truncate text-[var(--text-secondary)]">
              {card.rank.tier}
            </span>
          </button>
        );
      })}
    </div>
  );
});

VariantEloTabs.displayName = 'VariantEloTabs';
