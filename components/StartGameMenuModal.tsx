'use client';

import React from 'react';
import { SlidersHorizontal, X, Play, RotateCw } from 'lucide-react';
import { BotDifficulty } from '@/lib/xiangqi-types';
import { ModeVariantSelector, VariantEloStats } from './ModeVariantSelector';
import { AggressiveToggle } from './ui/AggressiveToggle';
import { ModalShell } from './ui/ModalShell';

export interface StartGameMenuModalProps {
  isOpen: boolean;
  onClose: () => void;
  variant: 'standard' | 'jieqi';
  onChangeVariant: (variant: 'standard' | 'jieqi') => void;
  gameMode: 'pve-red' | 'pve-black' | 'pvp' | 'online' | null;
  onChangeGameMode: (mode: 'pve-red' | 'pve-black' | 'pvp' | 'online') => void;
  difficulty: BotDifficulty;
  onChangeDifficulty: (diff: BotDifficulty) => void;
  timeLimit?: number;
  onChangeTimeLimit?: (limit: number) => void;
  autoFlip?: boolean;
  onToggleAutoFlip?: () => void;
  isMatchActive?: boolean;
  eloStandard?: number;
  eloJieqi?: number;
  statsStandard?: VariantEloStats;
  statsJieqi?: VariantEloStats;
  onOpenProfile?: () => void;
  onOpenLeaderboard?: () => void;
  onStartGame: () => void;
  colorMode?: 'dark' | 'light';
  glassSurface?: boolean;
}

const LOCAL_TIME_OPTIONS: { seconds: number; label: string }[] = [
  { seconds: 0, label: 'Không' },
  { seconds: 300, label: '5 phút' },
  { seconds: 600, label: '10 phút' },
  { seconds: 900, label: '15 phút' },
];

export const StartGameMenuModal: React.FC<StartGameMenuModalProps> = React.memo(({
  isOpen,
  onClose,
  variant = 'standard',
  onChangeVariant,
  gameMode,
  onChangeGameMode,
  difficulty,
  onChangeDifficulty,
  timeLimit = 600,
  onChangeTimeLimit,
  autoFlip = false,
  onToggleAutoFlip,
  isMatchActive = false,
  eloStandard = 1200,
  eloJieqi = 1200,
  statsStandard,
  statsJieqi,
  onOpenProfile,
  onOpenLeaderboard,
  onStartGame,
  colorMode = 'dark',
  glassSurface = false,
}) => {
  const isDark = colorMode !== 'light';

  const backdropTone = glassSurface
    ? isDark
      ? '!bg-black/28'
      : '!bg-black/18'
    : '!bg-black/35';

  const panelSurfaceClass = glassSurface
    ? isDark
      ? 'bg-[#1B1510]/86 border-[#4A3A2B]/85 text-[#EFE6D5] backdrop-blur-md shadow-[0_18px_48px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.06)]'
      : 'bg-white/86 border-[#B9D1C9]/90 text-[#132226] backdrop-blur-md shadow-[0_18px_44px_rgba(12,48,38,0.18),inset_0_1px_0_rgba(255,255,255,0.7)]'
    : 'bg-[var(--bg-surface)] border-[var(--border-interactive)] text-[var(--text-primary)] shadow-xl';

  const dividerClass = glassSurface
    ? isDark
      ? 'border-[#4A3A2B]/65'
      : 'border-[#B9D1C9]/75'
    : 'border-[var(--border-default)]';

  const modalTitle = isMatchActive ? 'Đổi chế độ & Ván mới' : 'Chọn chế độ chơi';
  const ctaLabel = isMatchActive ? 'Bắt đầu ván mới' : 'Bắt đầu ván';

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      titleId="start-game-title"
      immediateVisible={!isMatchActive}
      backdropClassName={`select-none ${backdropTone}`}
      panelClassName={`max-w-[420px] sm:max-w-[440px] max-h-[calc(100dvh-2rem)] rounded-xl border flex flex-col ${panelSurfaceClass}`}
    >
      <div className={`px-4 py-3 border-b ${dividerClass} flex items-center justify-between shrink-0 gap-2`}>
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <SlidersHorizontal className="w-4 h-4 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h2
              id="start-game-title"
              className="font-heading text-base font-semibold tracking-tight leading-snug whitespace-nowrap truncate"
            >
              {modalTitle}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={isMatchActive ? 'Đóng đổi chế độ chơi' : 'Đóng chọn chế độ chơi'}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-[color,background-color,border-color]"
          title="Đóng"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 min-h-0 p-4 flex flex-col gap-4 overscroll-contain overflow-y-auto">
        <ModeVariantSelector
          variant={variant}
          onChangeVariant={onChangeVariant}
          gameMode={gameMode}
          onSelectOnline={() => {
            onClose();
            onChangeGameMode('online');
          }}
          onSelectPvP={() => onChangeGameMode('pvp')}
          onSelectPvE={(side) => onChangeGameMode(side)}
          difficulty={difficulty}
          onChangeDifficulty={onChangeDifficulty}
          eloStandard={eloStandard}
          eloJieqi={eloJieqi}
          statsStandard={statsStandard}
          statsJieqi={statsJieqi}
          onOpenProfile={
            onOpenProfile
              ? () => {
                  onClose();
                  onOpenProfile();
                }
              : undefined
          }
          onOpenLeaderboard={
            onOpenLeaderboard
              ? () => {
                  onClose();
                  onOpenLeaderboard();
                }
              : undefined
          }
          colorMode={isDark ? 'dark' : 'light'}
        />

        {gameMode !== 'online' && onChangeTimeLimit && (
          <div className="flex flex-col gap-2 select-none">
            <span className="text-xs font-semibold text-[var(--text-secondary)]">
              Thời gian ván
            </span>
            <div className="grid grid-cols-4 gap-1.5" role="group" aria-label="Thời gian ván">
              {LOCAL_TIME_OPTIONS.map((opt) => {
                const isSelected = timeLimit === opt.seconds;
                return (
                  <button
                    key={opt.seconds}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onChangeTimeLimit(opt.seconds)}
                    className={`min-h-[44px] py-2 px-1 sm:px-2 rounded-lg border text-xs font-semibold tabular-nums transition-colors whitespace-nowrap flex items-center justify-center ${
                      isSelected
                        ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                        : 'border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {gameMode === 'pvp' && onToggleAutoFlip && (
          <div className="min-h-[44px] px-3 py-2 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-3 select-none">
            <div className="flex items-center gap-2 min-w-0">
              <RotateCw className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                Tự xoay bàn khi đổi lượt
              </span>
            </div>
            <AggressiveToggle
              checked={autoFlip}
              onChange={() => onToggleAutoFlip()}
              isDark={isDark}
              ariaLabel="Bật tắt tự xoay bàn khi đổi lượt"
              size="sm"
            />
          </div>
        )}
      </div>

      <div className={`px-4 py-3 border-t ${dividerClass} shrink-0`}>
        <button
          type="button"
          onClick={onStartGame}
          className="w-full min-h-[48px] py-3 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-base shadow-md transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
        >
          {/* Triangle's visual mass sits left of its box; nudge right so it looks centred. */}
          <Play className="w-4 h-4 fill-current shrink-0 translate-x-px" aria-hidden="true" />
          <span>{ctaLabel}</span>
        </button>
      </div>
    </ModalShell>
  );
});

StartGameMenuModal.displayName = 'StartGameMenuModal';
