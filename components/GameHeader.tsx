'use client';

import React from 'react';
import {
  Settings,
  UserCircle2,
  Share2,
  Check,
  User as UserIcon,
  ChevronDown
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
  glassSurface?: boolean;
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
  glassSurface = false
}) => {
  const isDark = colorMode === 'dark';
  const rankTier = getRankTier(userElo, isDark);

  const iconButtonSurface = isDark
    ? 'bg-[#120E0A] hover:bg-[#2A2018] border-[var(--border-interactive)] text-[#EFE6D5]'
    : 'bg-[#EEF2F0] hover:bg-[#E6ECEA] border-[var(--border-interactive)] text-[#132226]';

  return (
    <header
      data-pond-solid="true"
      className={`relative z-10 w-full max-w-5xl mx-auto mb-2.5 sm:mb-3 shrink-0 flex items-center justify-between gap-2 px-2 sm:px-4 py-2 sm:py-2.5 rounded-xl border transition-colors ${
        glassSurface
          ? isDark
            ? 'bg-[#1B1510]/84 border-[#4A3A2B]/80 text-[#EFE6D5] backdrop-blur-md shadow-[0_10px_30px_rgba(0,0,0,0.42),inset_0_1px_0_rgba(255,255,255,0.06)]'
            : 'bg-white/84 border-[#B9D1C9]/85 text-[#132226] backdrop-blur-md shadow-[0_10px_28px_rgba(12,48,38,0.14),inset_0_1px_0_rgba(255,255,255,0.65)]'
          : isDark
          ? 'bg-[#1F1812] border-[#36291E] text-[#EFE6D5]'
          : 'bg-[#FFFFFF] border-[#D5DFDB] text-[#132226] shadow-2xs'
      }`}
    >
      {/* Zone 1: Brand Wordmark + Subtle Interactive Mode Badge */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
        <div className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0">
          <BrandLogo className="w-8 h-8 sm:w-9 sm:h-9 rounded-full shrink-0" />
          <span className="hidden min-[440px]:inline font-heading font-bold text-xs sm:text-base tracking-tight whitespace-nowrap">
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
            className={`group inline-flex items-center gap-1 sm:gap-1.5 min-w-0 max-w-[155px] min-[440px]:max-w-[175px] sm:max-w-[240px] md:max-w-[290px] h-8 sm:h-9 px-2.5 sm:px-3 rounded-full border text-[11px] sm:text-xs font-medium transition-colors touch-manipulation ${
              isDark
                ? 'bg-[#120E0A]/90 hover:bg-[#2A2018] border-[#4A3A2B] hover:border-[var(--border-interactive)] text-[#EFE6D5]'
                : 'bg-[#EEF2F0]/90 hover:bg-[#E6ECEA] border-[#C5D3CE] hover:border-[var(--border-interactive)] text-[#132226]'
            } ${!onOpenModeModal ? 'cursor-default' : ''}`}
          >
            <span className="truncate">{modeBadgeLabel}</span>
            {onOpenModeModal && (
              <ChevronDown
                className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)] group-hover:text-[var(--text-accent)] transition-colors"
                aria-hidden="true"
              />
            )}
          </button>
        )}
      </div>

      {/* Zone 2: Essential Actions (Share when online, Account, Settings) */}
      <nav className="ml-auto flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-medium shrink-0">
        {isOnlineGame && (
          <Tooltip label={copiedShareLink ? 'Đã sao chép link mời phòng' : 'Sao chép link mời phòng'}>
            <button
              type="button"
              onClick={onShareRoom}
              aria-label={copiedShareLink ? 'Đã sao chép link mời phòng' : 'Sao chép link mời phòng'}
              className={`h-9 w-9 flex items-center justify-center rounded-lg border transition-colors shrink-0 touch-manipulation ${iconButtonSurface}`}
            >
              {copiedShareLink ? (
                <Check className="w-4 h-4 text-[var(--text-success)]" aria-hidden="true" />
              ) : (
                <Share2 className="w-4 h-4 text-[var(--text-accent)]" aria-hidden="true" />
              )}
            </button>
          </Tooltip>
        )}

        {user ? (
          <Tooltip label="Hồ sơ và lịch sử ván đấu">
            <button
              type="button"
              onClick={onOpenProfileDrawer}
              aria-label={`Hồ sơ kỳ thủ ${userName || 'Kỳ Thủ'}`}
              className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 h-9 rounded-lg border transition-colors whitespace-nowrap shrink-0 touch-manipulation ${iconButtonSurface}`}
            >
              <div className="w-5 h-5 rounded-full flex items-center justify-center font-semibold text-xs border shrink-0 bg-[var(--bg-surface-active)] text-[var(--text-accent)] border-[var(--border-strong)]">
                {userName?.charAt(0).toUpperCase() || <UserIcon className="w-3 h-3" aria-hidden="true" />}
              </div>
              <span className="hidden md:inline text-xs font-semibold truncate max-w-[110px]">
                {userName || 'Kỳ Thủ'}
              </span>
              <span className="hidden lg:inline text-xs tabular-nums text-[var(--text-secondary)]">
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
              className="flex items-center justify-center gap-1.5 w-9 sm:w-auto sm:px-3 h-9 rounded-lg border border-transparent bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs transition-colors whitespace-nowrap shrink-0 touch-manipulation"
            >
              <UserCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">Đăng nhập</span>
            </button>
          </Tooltip>
        )}

        <Tooltip label="Cài đặt" align="end">
          <button
            type="button"
            onClick={onOpenMenu}
            className={`h-9 w-9 rounded-lg border transition-colors flex items-center justify-center shrink-0 touch-manipulation ${iconButtonSurface}`}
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


