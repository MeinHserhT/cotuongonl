'use client';

import React from 'react';
import {
  Globe,
  Users,
  Bot,
  Trophy,
  User,
  Shuffle,
} from 'lucide-react';
import { BotDifficulty } from '@/lib/xiangqi-types';
import { VariantEloTabs, VariantEloSummary } from './VariantEloTabs';

export type VariantEloStats = VariantEloSummary;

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
  colorMode = 'dark',
}) => {
  const isDark = colorMode !== 'light';
  const eloStd = eloStandard || 1200;
  const eloJq = eloJieqi || 1200;
  const isPvE = Boolean(gameMode?.startsWith('pve'));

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
              className={`min-h-[44px] py-2.5 px-3 rounded-lg border text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 ${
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
              className={`min-h-[44px] py-2.5 px-3 rounded-lg border text-xs sm:text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 ${
                gameMode === 'pvp'
                  ? 'bg-[var(--accent)] text-[var(--text-inverse)] border-[var(--border-strong)] font-bold'
                  : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
              }`}
            >
              <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Đấu 2 Người</span>
            </button>
          </div>

          <div className="space-y-1.5 pt-0.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-[var(--text-secondary)] flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-[var(--text-accent)] shrink-0" aria-hidden="true" />
                <span>Đấu Với Máy (Chọn bên cầm quân)</span>
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                aria-pressed={gameMode === 'pve-red'}
                onClick={() => onSelectPvE('pve-red')}
                className={`min-h-[44px] py-2 px-2 rounded-lg border text-xs font-semibold transition-colors text-center ${
                  gameMode === 'pve-red'
                    ? 'bg-[var(--accent)] text-[var(--text-inverse)] border-[var(--border-strong)] font-bold'
                    : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                }`}
              >
                Cầm Đỏ (Tiên)
              </button>
              <button
                type="button"
                onClick={() => {
                  const randomSide = Math.random() < 0.5 ? 'pve-red' : 'pve-black';
                  onSelectPvE(randomSide);
                }}
                className="min-h-[44px] py-2 px-2 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] text-xs font-semibold transition-colors flex items-center justify-center gap-1"
                title="Chọn ngẫu nhiên bên Đỏ hoặc Đen"
              >
                <Shuffle className="w-3.5 h-3.5 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
                <span>Ngẫu nhiên</span>
              </button>
              <button
                type="button"
                aria-pressed={gameMode === 'pve-black'}
                onClick={() => onSelectPvE('pve-black')}
                className={`min-h-[44px] py-2 px-2 rounded-lg border text-xs font-semibold transition-colors text-center ${
                  gameMode === 'pve-black'
                    ? 'bg-[var(--accent)] text-[var(--text-inverse)] border-[var(--border-strong)] font-bold'
                    : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                }`}
              >
                Cầm Đen (Hậu)
              </button>
            </div>
          </div>

          {isPvE && (
            <div className="pt-1 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[var(--text-secondary)]">
                  Cấp độ AI
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
                {[
                  { id: 'easy' as const, label: 'Nhập môn', desc: 'Dành cho người mới tập chơi (Dễ)' },
                  { id: 'medium' as const, label: 'Cơ bản', desc: 'Phong trào cơ bản (Vừa)' },
                  { id: 'hard' as const, label: 'Cao thủ', desc: 'Trình độ cao thủ (Khó)' },
                  { id: 'master' as const, label: 'Kiện Tướng', desc: 'Cực hạn Kiện Tướng (Cao)' },
                ].map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={difficulty === d.id}
                    onClick={() => onChangeDifficulty(d.id)}
                    className={`min-h-[44px] py-2 px-2 rounded-lg text-center transition-colors whitespace-nowrap shrink-0 text-xs font-medium ${
                      difficulty === d.id
                        ? 'bg-[var(--accent)] text-[var(--text-inverse)] font-bold shadow-2xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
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
                className="min-h-[44px] px-2.5 py-1.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] text-xs font-medium transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Hồ sơ</span>
              </button>
            )}
            {onOpenLeaderboard && (
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="min-h-[44px] px-2.5 py-1.5 rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-accent)] hover:bg-[var(--bg-surface-active)] text-xs font-semibold transition-colors flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Bảng xếp hạng</span>
              </button>
            )}
          </div>
        </div>

        <VariantEloTabs
          selectedVariant={variant}
          onSelect={(v) => onChangeVariant?.(v)}
          eloStandard={eloStd}
          eloJieqi={eloJq}
          statsStandard={statsStandard}
          statsJieqi={statsJieqi}
          isDark={isDark}
          displayMode="stats"
        />
      </div>
    </div>
  );
});

ModeVariantSelector.displayName = 'ModeVariantSelector';
