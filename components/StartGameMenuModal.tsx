'use client';

import React from 'react';
import { SlidersHorizontal, X, Play, RotateCw } from 'lucide-react';
import { BotDifficulty } from '@/lib/xiangqi-types';
import { handleRovingKeyDown } from '@/hooks/useRovingFocus';
import { ModeVariantSelector, VariantEloStats } from './ModeVariantSelector';
import { AggressiveToggle } from './ui/AggressiveToggle';
import { ModalShell } from './ui/ModalShell';

export interface StartGameSetupProps {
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

export interface StartGameMenuModalProps extends StartGameSetupProps {
  isOpen: boolean;
  onClose: () => void;
}

const LOCAL_TIME_OPTIONS: { seconds: number; label: string }[] = [
  { seconds: 0, label: 'Không' },
  { seconds: 300, label: '5 phút' },
  { seconds: 600, label: '10 phút' },
  { seconds: 900, label: '15 phút' },
];

interface StartGameSetupBodyProps extends StartGameSetupProps {
  titleId: string;
  onClose?: () => void;
}

const StartGameSetupBody: React.FC<StartGameSetupBodyProps> = ({
  titleId,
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
}) => {
  const isDark = colorMode !== 'light';
  const dividerClass = 'border-[var(--border-default)]';
  const modalTitle = isMatchActive ? 'Đổi chế độ và ván mới' : 'Chọn chế độ chơi';
  const ctaLabel = isMatchActive ? 'Bắt đầu ván mới' : 'Bắt đầu ván';
  const showAutoFlip = gameMode === 'pvp' && Boolean(onToggleAutoFlip);
  const selectedTimeIndex = Math.max(
    0,
    LOCAL_TIME_OPTIONS.findIndex((opt) => opt.seconds === timeLimit)
  );

  return (
    <>
      <div className={`px-4 py-3 border-b ${dividerClass} flex items-center justify-between shrink-0 gap-2`}>
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <SlidersHorizontal className="w-4 h-4 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="font-heading text-base font-semibold tracking-tight leading-snug"
            >
              {modalTitle}
            </h2>
          </div>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label={isMatchActive ? 'Đóng đổi chế độ chơi' : 'Đóng chọn chế độ chơi'}
            className="ui-ease min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
            title="Đóng"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="flex-1 min-h-0 p-4 flex flex-col gap-4 overscroll-contain overflow-y-auto">
        <ModeVariantSelector
          variant={variant}
          onChangeVariant={onChangeVariant}
          gameMode={gameMode}
          onSelectOnline={() => {
            onClose?.();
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
                  onClose?.();
                  onOpenProfile();
                }
              : undefined
          }
          onOpenLeaderboard={
            onOpenLeaderboard
              ? () => {
                  onClose?.();
                  onOpenLeaderboard();
                }
              : undefined
          }
          colorMode={isDark ? 'dark' : 'light'}
        />

        {gameMode !== 'online' && onChangeTimeLimit && (
          <div className="flex flex-col gap-2 select-none">
            <span id={`${titleId}-time-limit-label`} className="text-[13px] font-semibold text-[var(--text-secondary)]">
              Thời gian ván
            </span>
            <div
              className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[var(--bg-surface-subtle)]"
              role="radiogroup"
              aria-labelledby={`${titleId}-time-limit-label`}
            >
              {LOCAL_TIME_OPTIONS.map((opt, idx) => {
                const isSelected = timeLimit === opt.seconds;
                return (
                  <button
                    key={opt.seconds}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    tabIndex={idx === selectedTimeIndex ? 0 : -1}
                    onClick={() => onChangeTimeLimit(opt.seconds)}
                    onKeyDown={(e) =>
                      handleRovingKeyDown(e, {
                        index: idx,
                        count: LOCAL_TIME_OPTIONS.length,
                        onSelect: (nextIdx) => onChangeTimeLimit(LOCAL_TIME_OPTIONS[nextIdx].seconds),
                      })
                    }
                    className={`ui-ease min-h-[44px] py-2 px-1 sm:px-2 rounded-lg border text-[13px] font-semibold tabular-nums transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] whitespace-nowrap flex items-center justify-center ${
                      isSelected
                        ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                        : 'border-transparent bg-transparent text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {onToggleAutoFlip && (
          <div
            className="collapsible ui-ease"
            data-open={showAutoFlip ? 'true' : 'false'}
            inert={!showAutoFlip}
          >
            <div className="collapsible-inner ui-ease">
              <div className="min-h-[44px] px-3 py-1.5 rounded-xl bg-[var(--bg-surface-subtle)] flex items-center justify-between gap-3 select-none">
                <div className="flex items-center gap-2 min-w-0">
                  <RotateCw className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span className="text-[13px] font-semibold text-[var(--text-primary)]">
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
            </div>
          </div>
        )}
      </div>

      <div className={`px-4 py-3 border-t ${dividerClass} shrink-0`}>
        <button
          type="button"
          onClick={onStartGame}
          className="ui-ease w-full min-h-[48px] py-3 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-base transition-[background-color,color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] flex items-center justify-center gap-2 whitespace-nowrap"
        >
          {/* Triangle's visual mass sits left of its box; nudge right so it looks centred. */}
          <Play className="w-4 h-4 fill-current shrink-0 translate-x-px" aria-hidden="true" />
          <span>{ctaLabel}</span>
        </button>
      </div>
    </>
  );
};

export const StartGameSetupPanel: React.FC<StartGameSetupProps> = React.memo((props) => {
  return (
    <section
      aria-labelledby="start-game-inline-title"
      data-pond-solid="true"
      className="pointer-events-auto w-full max-w-[440px] rounded-2xl border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-surface)] flex flex-col overflow-hidden"
    >
      <StartGameSetupBody {...props} titleId="start-game-inline-title" />
    </section>
  );
});

StartGameSetupPanel.displayName = 'StartGameSetupPanel';

export const StartGameMenuModal: React.FC<StartGameMenuModalProps> = React.memo(({
  isOpen,
  onClose,
  ...setupProps
}) => {
  const panelSurfaceClass =
    'bg-[var(--bg-surface)] border-[var(--border-interactive)] text-[var(--text-primary)] shadow-[var(--shadow-surface)]';

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      titleId="start-game-title"
      immediateVisible={!setupProps.isMatchActive}
      backdropClassName="select-none"
      panelClassName={`max-w-[420px] sm:max-w-[440px] max-h-[calc(100svh-2rem)] rounded-2xl border flex flex-col ${panelSurfaceClass}`}
    >
      <StartGameSetupBody {...setupProps} titleId="start-game-title" onClose={onClose} />
    </ModalShell>
  );
});

StartGameMenuModal.displayName = 'StartGameMenuModal';
