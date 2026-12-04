'use client';

import React from 'react';
import {
  Menu,
  UserCircle2,
  Share2,
  Check,
  User as UserIcon,
  Swords
} from 'lucide-react';
import { getRankTier } from '@/lib/xiangqi-types';
import type { User } from 'firebase/auth';
import { DayNightSwitch } from '@/components/ui/DayNightSwitch';
import { BrandLogo } from '@/components/BrandLogo';
import { Tooltip } from '@/components/ui/Tooltip';

interface GameHeaderProps {
  colorMode?: 'dark' | 'light';
  onToggleColorMode?: (event?: React.MouseEvent<HTMLButtonElement>) => void;
  onShareRoom: () => void;
  copiedShareLink: boolean;
  onOpenAuthModal: () => void;
  onOpenProfileDrawer: () => void;
  onOpenOnlineLobby: () => void;
  onOpenMenu: () => void;
  user: User | null;
  userElo?: number;
  userName?: string;
  isOnlineGame?: boolean;
  glassSurface?: boolean;
}

export const GameHeader: React.FC<GameHeaderProps> = React.memo(({
  colorMode = 'dark',
  onToggleColorMode,
  onShareRoom,
  copiedShareLink,
  onOpenAuthModal,
  onOpenProfileDrawer,
  onOpenOnlineLobby,
  onOpenMenu,
  user,
  userElo = 1200,
  userName,
  isOnlineGame,
  glassSurface = false
}) => {
  const isDark = colorMode === 'dark';
  const rankTier = getRankTier(userElo, isDark);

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
      {/* Zone 1: Single-line Brand Wordmark */}
      <div className="flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0 min-w-0">
        <BrandLogo className="w-8 h-8 sm:w-9 sm:h-9 rounded-full shrink-0" />
        <span className="hidden min-[420px]:inline font-heading font-bold text-xs sm:text-base tracking-tight whitespace-nowrap truncate">
          Cờ Tướng<span className="hidden sm:inline"> Master</span>
        </span>
      </div>

      <nav className="ml-auto flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-medium shrink-0">
        <Tooltip label={isDark ? 'Chuyển sang chế độ Sáng' : 'Chuyển sang chế độ Tối'}>
          <div className="flex items-center justify-center shrink-0 scale-[0.85] -mx-1.5 sm:scale-100 sm:mx-0">
            <DayNightSwitch
              isDark={isDark}
              onToggle={onToggleColorMode || (() => {})}
              size="md"
              showNativeTitle={false}
            />
          </div>
        </Tooltip>

        <Tooltip label="Đấu trực tuyến và ghép trận">
          <button
            type="button"
            onClick={onOpenOnlineLobby}
            aria-label="Phòng đấu"
            className={`flex items-center justify-center gap-1.5 w-9 sm:w-auto sm:px-3 h-9 rounded-lg border font-semibold text-xs transition-colors whitespace-nowrap shrink-0 touch-manipulation ${
              isDark
                ? 'bg-[#120E0A] hover:bg-[#2A2018] border-[var(--border-interactive)] text-[#EFE6D5]'
                : 'bg-[#EEF2F0] hover:bg-[#E6ECEA] border-[var(--border-interactive)] text-[#132226]'
            }`}
          >
            <Swords className="w-3.5 h-3.5 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
            <span className="hidden sm:inline">Phòng đấu</span>
          </button>
        </Tooltip>

        {isOnlineGame && (
          <Tooltip label={copiedShareLink ? 'Đã sao chép link mời phòng' : 'Sao chép link mời phòng'}>
            <button
              type="button"
              onClick={onShareRoom}
              aria-label={copiedShareLink ? 'Đã sao chép link mời phòng' : 'Sao chép link mời phòng'}
              className={`h-9 w-9 flex items-center justify-center rounded-lg border transition-colors shrink-0 touch-manipulation ${
                isDark
                  ? 'bg-[#120E0A] hover:bg-[#2A2018] border-[var(--border-interactive)] text-[#EFE6D5]'
                  : 'bg-[#EEF2F0] hover:bg-[#E6ECEA] border-[var(--border-interactive)] text-[#132226]'
              }`}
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
              className={`flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 h-9 rounded-lg border transition-colors whitespace-nowrap shrink-0 touch-manipulation ${
                isDark
                  ? 'bg-[#120E0A] hover:bg-[#2A2018] border-[var(--border-interactive)] text-[#EFE6D5]'
                  : 'bg-[#EEF2F0] hover:bg-[#E6ECEA] border-[var(--border-interactive)] text-[#132226]'
              }`}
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

        <Tooltip label="Menu cài đặt" align="end">
          <button
            type="button"
            onClick={onOpenMenu}
            className={`h-9 w-9 rounded-lg border transition-colors flex items-center justify-center shrink-0 touch-manipulation ${
              isDark
                ? 'bg-[#120E0A] hover:bg-[#2A2018] border-[var(--border-interactive)] text-[#EFE6D5]'
                : 'bg-[#EEF2F0] hover:bg-[#E6ECEA] border-[var(--border-interactive)] text-[#132226]'
            }`}
            aria-label="Menu cài đặt"
          >
            <Menu className="w-4 h-4 shrink-0" aria-hidden="true" />
          </button>
        </Tooltip>
      </nav>
    </header>
  );
});

GameHeader.displayName = 'GameHeader';

