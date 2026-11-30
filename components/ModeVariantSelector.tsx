'use client';

import React from 'react';
import {
  Globe,
  Users,
  Bot,
  Swords,
  Layers,
  Trophy,
  User
} from 'lucide-react';
import { BotDifficulty, getRankTier } from '@/lib/xiangqi-types';

export interface VariantEloStats {
  elo: number;
  games: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
}

export interface ModeVariantSelectorProps {
  variant: 'standard' | 'jieqi';
  onChangeVariant?: (variant: 'standard' | 'jieqi') => void;
  gameMode: 'pve-red' | 'pve-black' | 'pvp' | 'online' | null;
  onSelectOnline: () => void;
  onSelectPvP: () => void;
  onSelectPvE: (side: 'pve-red' | 'pve-black') => void;
  difficulty: BotDifficulty;
  onChangeDifficulty: (diff: BotDifficulty) => void;
  eloStandard?: number;
  eloJieqi?: number;
  statsStandard?: VariantEloStats;
  statsJieqi?: VariantEloStats;
  onOpenProfile?: () => void;
  onOpenLeaderboard?: () => void;
  hideModeButtons?: boolean;
  colorMode?: 'dark' | 'light';
}

export const ModeVariantSelector: React.FC<ModeVariantSelectorProps> = React.memo(({
  variant = 'standard',
  onChangeVariant,
  gameMode,
  onSelectOnline,
  onSelectPvP,
  onSelectPvE,
  difficulty,
  onChangeDifficulty,
  eloStandard = 1200,
  eloJieqi = 1200,
  statsStandard,
  statsJieqi,
  onOpenProfile,
  onOpenLeaderboard,
  hideModeButtons = false,
  colorMode = 'dark'
}) => {
  const isDark = colorMode !== 'light';
  const eloStd = eloStandard || 1200;
  const eloJq = eloJieqi || 1200;
  const tierStd = getRankTier(eloStd, isDark);
  const tierJq = getRankTier(eloJq, isDark);

  const statsStd = statsStandard || {
    elo: eloStd,
    games: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    winRate: 0
  };

  const statsJq = statsJieqi || {
    elo: eloJq,
    games: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    winRate: 0
  };

  return (
    <div className="flex flex-col gap-3 select-none">
      {!hideModeButtons && (
        <div className="space-y-2 shrink-0">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-tight text-[var(--text-secondary)]">
              Chế độ thi đấu
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              aria-pressed={gameMode === 'online'}
              onClick={onSelectOnline}
              className={`py-2.5 px-3 rounded-lg border text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 ${
                gameMode === 'online'
                  ? 'bg-[var(--accent)] text-[var(--text-inverse)] border-[var(--border-strong)] font-bold'
                  : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
              }`}
            >
              <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Đấu Trực Tuyến</span>
            </button>

            <button
              type="button"
              aria-pressed={gameMode === 'pvp'}
              onClick={onSelectPvP}
              className={`py-2.5 px-3 rounded-lg border text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 ${
                gameMode === 'pvp'
                  ? 'bg-[var(--accent)] text-[var(--text-inverse)] border-[var(--border-strong)] font-bold'
                  : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Đấu 2 Người</span>
            </button>

            <button
              type="button"
              aria-pressed={Boolean(gameMode?.startsWith('pve'))}
              onClick={() => {
                const randomSide = Math.random() < 0.5 ? 'pve-red' : 'pve-black';
                onSelectPvE(randomSide);
              }}
              className={`col-span-2 py-2.5 px-3 rounded-lg border text-xs sm:text-sm font-semibold transition-colors flex items-center justify-between gap-2 whitespace-nowrap ${
                gameMode?.startsWith('pve')
                  ? 'bg-[var(--accent)] text-[var(--text-inverse)] border-[var(--border-strong)] font-bold'
                  : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <Bot className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Đấu Với Máy (AI)</span>
              </div>
              <span
                className={`text-xs font-medium shrink-0 ${
                  gameMode?.startsWith('pve')
                    ? 'text-[var(--text-inverse)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {gameMode === 'pve-red'
                  ? 'Cầm Đỏ · Đi trước'
                  : gameMode === 'pve-black'
                  ? 'Cầm Đen · Đi sau'
                  : 'Ngẫu nhiên Đỏ / Đen'}
              </span>
            </button>
          </div>

          {gameMode?.startsWith('pve') && (
            <div className="pt-1 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--text-secondary)]">
                  Cấp độ AI
                </span>
              </div>

              <div className="grid grid-cols-4 gap-1 p-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
                {[
                  { id: 'easy' as const, label: 'Nhập môn', desc: 'Dành cho người mới tập chơi (Dễ)' },
                  { id: 'medium' as const, label: 'Cơ bản', desc: 'Phong trào cơ bản (Vừa)' },
                  { id: 'hard' as const, label: 'Cao thủ', desc: 'Trình độ cao thủ (Khó)' },
                  { id: 'master' as const, label: 'Kiện Tướng', desc: 'Cực hạn Kiện Tướng (Cao)' }
                ].map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={difficulty === d.id}
                    onClick={() => onChangeDifficulty(d.id)}
                    className={`py-1.5 px-2 rounded-lg text-center transition-colors whitespace-nowrap shrink-0 text-xs font-medium ${
                      difficulty === d.id
                        ? 'bg-[var(--accent)] text-[var(--text-inverse)] font-bold shadow-2xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                    title={d.desc}
                  >
                    <span className="truncate block">{d.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="pt-2.5 border-t border-[var(--border-default)] flex flex-col gap-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold tracking-tight text-[var(--text-secondary)]">
            Thể loại cờ &amp; Hệ số Elo
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            {onOpenProfile && (
              <button
                type="button"
                onClick={onOpenProfile}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] text-xs font-medium transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Hồ sơ</span>
              </button>
            )}
            {onOpenLeaderboard && (
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="px-2.5 py-1.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-accent)] hover:bg-[var(--bg-surface-active)] text-xs font-semibold transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Bảng xếp hạng</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            aria-pressed={variant === 'standard'}
            onClick={() => onChangeVariant?.('standard')}
            className={`p-2.5 rounded-lg border text-left transition-colors flex flex-col gap-1 ${
              variant === 'standard'
                ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-primary)]'
                : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap">
                <Swords
                  aria-hidden="true"
                  className={`w-3.5 h-3.5 shrink-0 ${
                    variant === 'standard' ? 'text-[var(--text-accent)]' : 'text-[var(--text-secondary)]'
                  }`}
                />
                <span>Cờ Ngửa</span>
              </span>
              <span
                className={`text-[11px] font-semibold whitespace-nowrap ${
                  variant === 'standard' ? 'text-[var(--text-accent)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {variant === 'standard' ? 'Đang chọn' : 'Chọn'}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-1 pt-0.5 font-mono tabular-nums">
              <span className="text-base font-bold leading-none text-[var(--text-primary)]">
                {eloStd} <span className="text-[11px] font-sans font-normal text-[var(--text-muted)]">Elo</span>
              </span>
              <span className="text-[11px] font-sans font-medium truncate text-[var(--text-secondary)]">
                {tierStd.tier}
              </span>
            </div>

            <div className="text-[11px] font-mono tabular-nums truncate text-[var(--text-secondary)]">
              <span>{statsStd.games} ván</span>
              <span aria-hidden="true"> · </span>
              <span>
                {statsStd.wins}T-{statsStd.draws}H-{statsStd.losses}B
              </span>
              <span aria-hidden="true"> · </span>
              <span>{statsStd.winRate}%</span>
            </div>
          </button>

          <button
            type="button"
            aria-pressed={variant === 'jieqi'}
            onClick={() => onChangeVariant?.('jieqi')}
            className={`p-2.5 rounded-lg border text-left transition-colors flex flex-col gap-1 ${
              variant === 'jieqi'
                ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-primary)]'
                : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap">
                <Layers
                  aria-hidden="true"
                  className={`w-3.5 h-3.5 shrink-0 ${
                    variant === 'jieqi' ? 'text-[var(--text-accent)]' : 'text-[var(--text-secondary)]'
                  }`}
                />
                <span>Cờ Úp</span>
              </span>
              <span
                className={`text-[11px] font-semibold whitespace-nowrap ${
                  variant === 'jieqi' ? 'text-[var(--text-accent)]' : 'text-[var(--text-muted)]'
                }`}
              >
                {variant === 'jieqi' ? 'Đang chọn' : 'Chọn'}
              </span>
            </div>

            <div className="flex items-baseline justify-between gap-1 pt-0.5 font-mono tabular-nums">
              <span className="text-base font-bold leading-none text-[var(--text-primary)]">
                {eloJq} <span className="text-[11px] font-sans font-normal text-[var(--text-muted)]">Elo</span>
              </span>
              <span className="text-[11px] font-sans font-medium truncate text-[var(--text-secondary)]">
                {tierJq.tier}
              </span>
            </div>

            <div className="text-[11px] font-mono tabular-nums truncate text-[var(--text-secondary)]">
              <span>{statsJq.games} ván</span>
              <span aria-hidden="true"> · </span>
              <span>
                {statsJq.wins}T-{statsJq.draws}H-{statsJq.losses}B
              </span>
              <span aria-hidden="true"> · </span>
              <span>{statsJq.winRate}%</span>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
});

ModeVariantSelector.displayName = 'ModeVariantSelector';

