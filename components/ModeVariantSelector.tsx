'use client';

import React from 'react';
import { Globe, Users, Trophy, User } from 'lucide-react';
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

  // One solid accent per screen belongs to the primary CTA; picked options use the quieter selected style.
  const optionClass = (selected: boolean) =>
    `min-h-[44px] py-2 px-1.5 sm:px-2 rounded-lg border text-sm font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap ${
      selected
        ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
        : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
    }`;
  const groupLabelClass = 'text-xs font-semibold text-[var(--text-secondary)]';

  return (
    <div className="@container flex flex-col gap-4 select-none">
      {!hideModeButtons && (
        <>
          <div className="flex flex-col gap-2">
            <span className={groupLabelClass}>Chế độ</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                aria-pressed={gameMode === 'online'}
                onClick={onSelectOnline}
                className={optionClass(gameMode === 'online')}
              >
                <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">Trực tuyến</span>
              </button>
              <button
                type="button"
                aria-pressed={gameMode === 'pvp'}
                onClick={onSelectPvP}
                className={optionClass(gameMode === 'pvp')}
              >
                <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="truncate">2 người</span>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className={groupLabelClass}>Đấu với máy</span>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                aria-pressed={gameMode === 'pve-red'}
                onClick={() => onSelectPvE('pve-red')}
                className={optionClass(gameMode === 'pve-red')}
                title="Cầm quân Đỏ, đi trước"
              >
                Cầm Đỏ
              </button>
              <button
                type="button"
                onClick={() => {
                  const randomSide = Math.random() < 0.5 ? 'pve-red' : 'pve-black';
                  onSelectPvE(randomSide);
                }}
                className={optionClass(false)}
                title="Chọn ngẫu nhiên bên Đỏ hoặc Đen"
              >
                Ngẫu nhiên
              </button>
              <button
                type="button"
                aria-pressed={gameMode === 'pve-black'}
                onClick={() => onSelectPvE('pve-black')}
                className={optionClass(gameMode === 'pve-black')}
                title="Cầm quân Đen, đi sau"
              >
                Cầm Đen
              </button>
            </div>

            {isPvE && (
              <div className="grid grid-cols-2 @sm:grid-cols-4 gap-1 p-1 mt-0.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
                {[
                  { id: 'easy' as const, label: 'Nhập môn', desc: 'Dành cho người mới tập chơi' },
                  { id: 'medium' as const, label: 'Cơ bản', desc: 'Trình độ phong trào' },
                  { id: 'hard' as const, label: 'Cao thủ', desc: 'Trình độ cao thủ' },
                  { id: 'master' as const, label: 'Kiện tướng', desc: 'Mạnh nhất' },
                ].map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    aria-pressed={difficulty === d.id}
                    aria-label={`Độ khó: ${d.label}`}
                    onClick={() => onChangeDifficulty(d.id)}
                    className={`min-h-[44px] py-2 px-1 rounded-md text-center transition-colors whitespace-nowrap text-xs ${
                      difficulty === d.id
                        ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-semibold shadow-2xs'
                        : 'font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                    }`}
                    title={d.desc}
                  >
                    {d.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className={groupLabelClass}>Thể loại cờ</span>

          {(onOpenProfile || onOpenLeaderboard) && (
            <div className="flex items-center gap-1 shrink-0">
              {onOpenProfile && (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  className="min-h-[44px] px-2.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap"
                >
                  <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Hồ sơ</span>
                </button>
              )}
              {onOpenLeaderboard && (
                <button
                  type="button"
                  onClick={onOpenLeaderboard}
                  className="min-h-[44px] px-2.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] text-xs font-medium transition-colors flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Trophy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Xếp hạng</span>
                </button>
              )}
            </div>
          )}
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
