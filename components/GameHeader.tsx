'use client';

import React from 'react';
import {
  Settings,
  UserCircle2,
  Share2,
  Check,
  User as UserIcon,
  ChevronDown,
  Pause,
  Play
} from 'lucide-react';
import { getRankTier } from '@/lib/xiangqi-types';
import type { User } from 'firebase/auth';
import { BrandLogo } from '@/components/BrandLogo';
import { Tooltip } from '@/components/ui/Tooltip';

interface GameHeaderProps {
  colorMode?: 'dark' | 'light';
  onShareRoom: () => void;
  copiedShareLink: boolean;
  onOpenAuthModal: () => void;
  onOpenProfileDrawer: () => void;
  onOpenMenu: () => void;
  modeBadgeLabel?: string;
  onOpenModeModal?: () => void;
  user: User | null;
  userElo?: number;
  userName?: string;
  isOnlineGame?: boolean;
  showPondPauseToggle?: boolean;
  isPondPaused?: boolean;
  onTogglePondPause?: () => void;
}

export const GameHeader: React.FC<GameHeaderProps> = React.memo(({
  colorMode = 'dark',
  onShareRoom,
  copiedShareLink,
  onOpenAuthModal,
  onOpenProfileDrawer,
  onOpenMenu,
  modeBadgeLabel,
  onOpenModeModal,
  user,
  userElo = 1200,
  userName,
  isOnlineGame,
  showPondPauseToggle = false,
  isPondPaused = false,
  onTogglePondPause
}) => {
  const isDark = colorMode === 'dark';
  const rankTier = getRankTier(userElo, isDark);

  const controlSurface =
    'bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] border-[var(--border-interactive)] text-[var(--text-primary)]';
  const controlTransition =
    'ui-ease transition-[color,background-color,border-color,transform] duration-150 ease-[var(--ease-out-smooth)]';

  return (
    <header
      data-pond-solid="true"
      className="relative z-10 w-full max-w-5xl mx-auto mb-2.5 sm:mb-3 shrink-0 flex items-center justify-between gap-2 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-[background-color,border-color,color] duration-150 ease-[var(--ease-out-smooth)]"
    >
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
          <BrandLogo className="w-8 h-8 sm:w-9 sm:h-9 rounded-full shrink-0" />
          <span
            className={`${
              modeBadgeLabel ? 'hidden min-[460px]:inline' : 'inline'
            } font-heading font-bold text-base sm:text-lg tracking-tight whitespace-nowrap text-[var(--text-primary)]`}
          >
            Cờ Tướng<span className="hidden sm:inline"> Master</span>
          </span>
        </div>

        {modeBadgeLabel && (
          <button
            type="button"
            onClick={onOpenModeModal}
            disabled={!onOpenModeModal}
            title="Đổi chế độ chơi"
            aria-label={`Đổi chế độ chơi: ${modeBadgeLabel}`}
            className={`group inline-flex items-center gap-1.5 min-w-0 max-w-[205px] min-[460px]:max-w-[190px] sm:max-w-[250px] md:max-w-[300px] min-h-[44px] px-2.5 sm:px-3 rounded-lg border border-[var(--border-interactive)] hover:border-[var(--border-strong)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] text-[13px] sm:text-sm font-medium tabular-nums touch-manipulation ${controlTransition}`}
          >
            <span className="truncate">{modeBadgeLabel}</span>
            {onOpenModeModal && (
              <ChevronDown
                className="w-4 h-4 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-accent)] transition-colors duration-150"
                aria-hidden="true"
              />
            )}
          </button>
        )}
      </div>

      <nav
        aria-label="Tác vụ tài khoản và cài đặt"
        className="ml-auto flex items-center gap-1.5 sm:gap-2 text-[13px] sm:text-sm font-medium shrink-0"
      >
        {isOnlineGame && (
          <Tooltip label={copiedShareLink ? 'Đã sao chép liên kết mời phòng' : 'Sao chép liên kết mời phòng'}>
            <button
              type="button"
              onClick={onShareRoom}
              aria-label={copiedShareLink ? 'Đã sao chép liên kết mời phòng' : 'Sao chép liên kết mời phòng'}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border shrink-0 touch-manipulation ${controlSurface} ${controlTransition}`}
            >
              {copiedShareLink ? (
                <Check className="w-4 h-4 text-[var(--text-success)]" aria-hidden="true" />
              ) : (
                <Share2 className="w-4 h-4 text-[var(--text-accent)]" aria-hidden="true" />
              )}
            </button>
          </Tooltip>
        )}

        {showPondPauseToggle && onTogglePondPause && (
          <Tooltip label={isPondPaused ? 'Tiếp tục hiệu ứng hồ cá' : 'Tạm dừng hiệu ứng hồ cá'}>
            <button
              type="button"
              onClick={onTogglePondPause}
              aria-pressed={isPondPaused}
              aria-label={isPondPaused ? 'Tiếp tục hiệu ứng hồ cá' : 'Tạm dừng hiệu ứng hồ cá'}
              className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border shrink-0 touch-manipulation ${
                isPondPaused
                  ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                  : controlSurface
              } ${controlTransition}`}
            >
              {isPondPaused ? (
                <Play className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <Pause className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
            </button>
          </Tooltip>
        )}

        {user ? (
          <Tooltip label="Hồ sơ và lịch sử ván đấu">
            <button
              type="button"
              onClick={onOpenProfileDrawer}
              aria-label={`Hồ sơ kỳ thủ ${userName || 'Kỳ thủ'}`}
              className={`flex items-center justify-center gap-2 min-h-[44px] min-w-[44px] px-2.5 sm:px-3 rounded-lg border whitespace-nowrap shrink-0 touch-manipulation ${controlSurface} ${controlTransition}`}
            >
              <span
                aria-hidden="true"
                className="w-6 h-6 rounded-full flex items-center justify-center font-semibold text-[13px] border shrink-0 bg-[var(--bg-surface-active)] text-[var(--text-accent)] border-[var(--border-strong)]"
              >
                {userName?.charAt(0).toUpperCase() || <UserIcon className="w-3.5 h-3.5" aria-hidden="true" />}
              </span>
              <span className="hidden md:inline text-[13px] sm:text-sm font-semibold truncate max-w-[116px]">
                {userName || 'Kỳ thủ'}
              </span>
              <span className="hidden lg:inline text-[13px] tabular-nums text-[var(--text-secondary)]">
                · {userElo} · {rankTier.tier}
              </span>
            </button>
          </Tooltip>
        ) : (
          <Tooltip label="Lưu Elo và lịch sử ván đấu" align="end">
            <button
              type="button"
              onClick={onOpenAuthModal}
              aria-label="Đăng nhập"
              className={`flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] sm:w-auto sm:px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface-active)] hover:bg-[var(--accent)] text-[var(--text-accent)] hover:text-[var(--text-inverse)] font-bold text-[13px] sm:text-sm whitespace-nowrap shrink-0 touch-manipulation ${controlTransition}`}
            >
              <UserCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Đăng nhập</span>
            </button>
          </Tooltip>
        )}

        <Tooltip label="Cài đặt" align="end">
          <button
            type="button"
            onClick={onOpenMenu}
            className={`min-h-[44px] min-w-[44px] rounded-lg border flex items-center justify-center shrink-0 touch-manipulation ${controlSurface} ${controlTransition}`}
            aria-label="Cài đặt"
          >
            <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </Tooltip>
      </nav>
    </header>
  );
});

GameHeader.displayName = 'GameHeader';
