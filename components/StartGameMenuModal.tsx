'use client';

import React, { useRef, useState, useCallback } from 'react';
import { SlidersHorizontal, X, Play } from 'lucide-react';
import { BotDifficulty } from '@/lib/xiangqi-types';
import { ModeVariantSelector, VariantEloStats } from './ModeVariantSelector';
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
  eloStandard?: number;
  eloJieqi?: number;
  statsStandard?: VariantEloStats;
  statsJieqi?: VariantEloStats;
  onOpenProfile?: () => void;
  onOpenLeaderboard?: () => void;
  onStartGame: () => void;
  onFlyToConsole?: () => void;
  colorMode?: 'dark' | 'light';
  glassSurface?: boolean;
}

export const StartGameMenuModal: React.FC<StartGameMenuModalProps> = React.memo(({
  isOpen,
  onClose,
  variant = 'standard',
  onChangeVariant,
  gameMode,
  onChangeGameMode,
  difficulty,
  onChangeDifficulty,
  eloStandard = 1200,
  eloJieqi = 1200,
  statsStandard,
  statsJieqi,
  onOpenProfile,
  onOpenLeaderboard,
  onStartGame,
  onFlyToConsole,
  colorMode = 'dark',
  glassSurface = false
}) => {
  const cardRef = useRef<HTMLDivElement>(null);
  const [isFlyingOut, setIsFlyingOut] = useState(false);
  const [flyCoords, setFlyCoords] = useState<{ dx: number; dy: number; scale: number } | null>(null);

  const triggerFlyToConsole = useCallback(
    (onComplete: () => void) => {
      if (isFlyingOut) return;

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      if (prefersReducedMotion) {
        onFlyToConsole?.();
        onComplete();
        return;
      }

      let dx = 0;
      let dy = typeof window !== 'undefined' ? Math.round(window.innerHeight * 0.58) : 420;
      let scale = 0.88;

      if (cardRef.current && typeof window !== 'undefined') {
        const cardRect = cardRef.current.getBoundingClientRect();
        const targetEl = document.getElementById('game-console-dock');
        if (targetEl) {
          const targetRect = targetEl.getBoundingClientRect();
          if (targetRect.width > 0 && targetRect.height > 0) {
            const cardCenterX = cardRect.left + cardRect.width / 2;
            const cardCenterY = cardRect.top + cardRect.height / 2;
            const targetCenterX = targetRect.left + targetRect.width / 2;
            const targetCenterY = targetRect.top + Math.min(targetRect.height, cardRect.height) / 2;

            dx = Math.round(targetCenterX - cardCenterX);
            const rawDy = Math.round(targetCenterY - cardCenterY);

            const maxVisibleDy = Math.round(window.innerHeight - cardRect.top - 20);
            if (targetRect.top > window.innerHeight * 0.85) {
              dy = Math.max(240, Math.min(rawDy, maxVisibleDy));
            } else {
              dy = rawDy;
            }

            scale = Math.max(0.78, Math.min(0.96, Number((targetRect.width / cardRect.width).toFixed(2))));
          }
        }
      }

      setFlyCoords({ dx, dy, scale });
      setIsFlyingOut(true);
      onFlyToConsole?.();

      setTimeout(() => {
        setIsFlyingOut(false);
        setFlyCoords(null);
        onComplete();
      }, 520);
    },
    [isFlyingOut, onFlyToConsole]
  );

  const isDark = colorMode !== 'light';

  const backdropTone = isFlyingOut
    ? '!bg-black/0 pointer-events-none'
    : glassSurface
    ? isDark
      ? '!bg-black/28'
      : '!bg-black/18'
    : '!bg-black/35';

  const panelSurfaceClass = glassSurface
    ? isDark
      ? 'bg-[#1B1510]/86 border-[#4A3A2B]/85 text-[#EFE6D5] backdrop-blur-md shadow-[0_18px_48px_rgba(0,0,0,0.52),inset_0_1px_0_rgba(255,255,255,0.06)]'
      : 'bg-white/86 border-[#B9D1C9]/90 text-[#132226] backdrop-blur-md shadow-[0_18px_44px_rgba(12,48,38,0.18),inset_0_1px_0_rgba(255,255,255,0.7)]'
    : 'bg-[var(--bg-surface)] border-[var(--border-interactive)] text-[var(--text-primary)] shadow-xl';

  return (
    <ModalShell
      isOpen={isOpen || isFlyingOut}
      onClose={() => triggerFlyToConsole(onClose)}
      size="md"
      titleId="start-game-title"
      panelRef={cardRef}
      immediateVisible
      backdropClassName={`select-none transition-opacity duration-300 ease-out ${backdropTone}`}
      panelStyle={
        isFlyingOut && flyCoords
          ? {
              animation: 'none',
              transform: `translate3d(${flyCoords.dx}px, ${flyCoords.dy}px, 0) scale(${flyCoords.scale})`,
              opacity: 0,
              transition:
                'transform 420ms ease-out, opacity 180ms ease-out 240ms',
              pointerEvents: 'none'
            }
          : undefined
      }
      panelClassName={`max-w-[420px] sm:max-w-[440px] rounded-xl border flex flex-col ${panelSurfaceClass} ${
        isFlyingOut ? 'ring-1 ring-[var(--border-strong)]' : ''
      }`}
    >
      <div className="px-4 py-3 border-b border-[var(--border-default)] flex items-center justify-between shrink-0 gap-2">
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <SlidersHorizontal className="w-4 h-4 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <h2
              id="start-game-title"
              className="text-sm font-semibold tracking-tight leading-snug whitespace-nowrap truncate"
            >
              Chọn chế độ chơi
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={() => triggerFlyToConsole(onClose)}
          aria-label="Đóng chọn chế độ chơi"
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-[color,background-color,border-color]"
          title="Đóng"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="p-4 flex flex-col gap-5 max-h-[82dvh] overscroll-contain overflow-y-auto">
        <ModeVariantSelector
          variant={variant}
          onChangeVariant={onChangeVariant}
          gameMode={gameMode}
          onSelectOnline={() => {
            triggerFlyToConsole(() => {
              onClose();
              onChangeGameMode('online');
            });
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
                  triggerFlyToConsole(() => {
                    onClose();
                    onOpenProfile();
                  });
                }
              : undefined
          }
          onOpenLeaderboard={
            onOpenLeaderboard
              ? () => {
                  triggerFlyToConsole(() => {
                    onClose();
                    onOpenLeaderboard();
                  });
                }
              : undefined
          }
          colorMode={isDark ? 'dark' : 'light'}
        />

        <button
          type="button"
          onClick={() => {
            if (!gameMode) {
              onStartGame();
              return;
            }
            triggerFlyToConsole(onStartGame);
          }}
          className="w-full min-h-[48px] mt-1 py-3 px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-base shadow-md transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0"
        >
          {/* Triangle's visual mass sits left of its box; nudge right so it looks centred. */}
          <Play className="w-4 h-4 fill-current shrink-0 translate-x-px" aria-hidden="true" />
          <span>Bắt đầu ván</span>
        </button>
      </div>
    </ModalShell>
  );
});

StartGameMenuModal.displayName = 'StartGameMenuModal';

