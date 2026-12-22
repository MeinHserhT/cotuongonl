'use client';

import React from 'react';
import Link from 'next/link';
import {
  X,
  Volume2,
  VolumeX,
  Swords,
  Sun,
  Moon,
  HelpCircle,
  Check,
  Smartphone,
  BookOpen,
  ChevronRight,
  Fish,
  BarChart3
} from 'lucide-react';
import { BoardTheme } from '@/lib/xiangqi-types';
import { handleRovingKeyDown } from '@/hooks/useRovingFocus';
import { AggressiveToggle } from '@/components/ui/AggressiveToggle';
import { DayNightSwitch } from '@/components/ui/DayNightSwitch';
import { ModalShell } from './ui/ModalShell';

export interface SettingsMenuModalProps {
  isOpen: boolean;
  onClose: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  enablePieceAnimations: boolean;
  onTogglePieceAnimations: () => void;
  enableHaptics?: boolean;
  onToggleHaptics?: () => void;
  enableWakeLock?: boolean;
  onToggleWakeLock?: () => void;
  enableKoiPond?: boolean;
  onToggleKoiPond?: () => void;
  showEvalBar?: boolean;
  onToggleShowEvalBar?: () => void;
  colorMode: 'dark' | 'light';
  onToggleColorMode: (event?: React.MouseEvent<HTMLElement>) => void;
  boardTheme: BoardTheme;
  onSelectBoardTheme: (theme: BoardTheme) => void;
  onOpenRules?: () => void;
  onOpenOpeningBook?: () => void;
}

const BOARD_THEME_OPTIONS: { id: BoardTheme; label: string; swatchClass: string }[] = [
  {
    id: 'imperial',
    label: 'Hoàng Cung',
    swatchClass: 'bg-[#B57632] border-[#6E3B1E]'
  },
  {
    id: 'zen',
    label: 'Thiền Trà',
    swatchClass: 'bg-[#8C7558] border-[#4A3828]'
  },
  {
    id: 'marble',
    label: 'Cẩm Thạch',
    swatchClass: 'bg-[#0F766E] border-[#115E59]'
  },
  {
    id: 'lacquer',
    label: 'Sơn Mài',
    swatchClass: 'bg-[#450A0A] border-[#B45309]'
  }
];

export const SettingsMenuModal: React.FC<SettingsMenuModalProps> = React.memo(({
  isOpen,
  onClose,
  isMuted,
  onToggleMute,
  enablePieceAnimations,
  onTogglePieceAnimations,
  enableHaptics = true,
  onToggleHaptics,
  enableWakeLock = true,
  onToggleWakeLock,
  enableKoiPond = true,
  onToggleKoiPond,
  showEvalBar = false,
  onToggleShowEvalBar,
  colorMode,
  onToggleColorMode,
  boardTheme,
  onSelectBoardTheme,
  onOpenRules,
  onOpenOpeningBook
}) => {
  const isDark = colorMode === 'dark';
  const selectedThemeIndex = Math.max(
    0,
    BOARD_THEME_OPTIONS.findIndex((opt) => opt.id === boardTheme)
  );

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      align="top"
      titleId="settings-menu-title"
      panelClassName="max-w-[356px] sm:max-w-[384px] rounded-xl shadow-[var(--shadow-surface)] border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] flex flex-col"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
        <h2 id="settings-menu-title" className="font-heading font-semibold text-base tracking-tight">
          Cài đặt
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="ui-ease min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
          aria-label="Đóng cài đặt"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="px-4 py-1 divide-y divide-[var(--border-default)] max-h-[80svh] overflow-y-auto overscroll-contain">
        <section className="py-3.5 space-y-3" aria-labelledby="settings-section-display">
          <h3
            id="settings-section-display"
            className="text-[13px] font-semibold text-[var(--text-secondary)]"
          >
            Hiển thị &amp; bàn cờ
          </h3>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 min-h-[44px]">
              <div className="flex items-center gap-2.5 min-w-0">
                {isDark ? (
                  <Moon className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                ) : (
                  <Sun className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                )}
                <span className="text-sm font-medium text-[var(--text-primary)]">Giao diện tối</span>
              </div>
              <DayNightSwitch
                isDark={isDark}
                onToggle={onToggleColorMode}
                size="sm"
              />
            </div>

            {onToggleKoiPond && (
              <div className="flex items-center justify-between gap-3 min-h-[44px]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Fish className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span className="text-sm font-medium text-[var(--text-primary)]">Nền hồ cá Koi</span>
                </div>
                <AggressiveToggle
                  checked={enableKoiPond}
                  onChange={onToggleKoiPond}
                  isDark={isDark}
                  ariaLabel="Bật tắt nền hồ cá Koi"
                  size="sm"
                />
              </div>
            )}

            {onToggleShowEvalBar && (
              <div className="py-1 space-y-1">
                <div className="flex items-center justify-between gap-3 min-h-[44px]">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BarChart3 className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                    <span className="text-sm font-medium text-[var(--text-primary)]">
                      Thanh đánh giá thế cờ (Eval Bar)
                    </span>
                  </div>
                  <AggressiveToggle
                    checked={showEvalBar}
                    onChange={onToggleShowEvalBar}
                    isDark={isDark}
                    ariaLabel="Bật tắt thanh đánh giá thế cờ (Eval Bar)"
                    size="sm"
                  />
                </div>
                <p className="pl-6.5 text-[13px] leading-relaxed text-[var(--text-muted)]">
                  Chỉ bật khi chơi với Máy / 2 người; luôn khóa trong lúc đang đấu trực tuyến.
                </p>
              </div>
            )}
          </div>

          <div className="pt-1 space-y-2">
            <span
              id="settings-board-theme-label"
              className="block text-[13px] font-medium text-[var(--text-secondary)]"
            >
              Mặt bàn cờ
            </span>

            <div
              role="radiogroup"
              aria-labelledby="settings-board-theme-label"
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--bg-surface-subtle)]"
            >
              {BOARD_THEME_OPTIONS.map((opt, idx) => {
                const isSelected = boardTheme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    tabIndex={idx === selectedThemeIndex ? 0 : -1}
                    onClick={() => onSelectBoardTheme(opt.id)}
                    onKeyDown={(e) =>
                      handleRovingKeyDown(e, {
                        index: idx,
                        count: BOARD_THEME_OPTIONS.length,
                        orientation: 'both',
                        onSelect: (nextIdx) => onSelectBoardTheme(BOARD_THEME_OPTIONS[nextIdx].id),
                      })
                    }
                    className={`ui-ease min-h-[44px] py-2 px-2.5 rounded-lg border flex items-center justify-between gap-1.5 text-[13px] transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] whitespace-nowrap ${
                      isSelected
                        ? 'bg-[var(--bg-surface-active)] border-[var(--border-strong)] text-[var(--text-primary)] font-semibold'
                        : 'bg-transparent border-transparent text-[var(--text-secondary)] font-medium hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className={`w-3.5 h-3.5 rounded-full border shrink-0 ${opt.swatchClass}`}
                      />
                      <span className="truncate">{opt.label}</span>
                    </span>
                    {isSelected && (
                      <Check className="w-4 h-4 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        <section className="py-3.5 space-y-2" aria-labelledby="settings-section-experience">
          <h3
            id="settings-section-experience"
            className="text-[13px] font-semibold text-[var(--text-secondary)]"
          >
            Âm thanh &amp; phản hồi
          </h3>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-3 min-h-[44px]">
              <div className="flex items-center gap-2.5 min-w-0">
                {isMuted ? (
                  <VolumeX className="w-4 h-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
                ) : (
                  <Volume2 className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                )}
                <span className="text-sm font-medium text-[var(--text-primary)]">Âm thanh</span>
              </div>
              <AggressiveToggle
                checked={!isMuted}
                onChange={onToggleMute}
                isDark={isDark}
                ariaLabel="Bật tắt âm thanh"
                size="sm"
              />
            </div>

            <div className="flex items-center justify-between gap-3 min-h-[44px]">
              <div className="flex items-center gap-2.5 min-w-0">
                <Swords className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                <span className="text-sm font-medium text-[var(--text-primary)]">Hiệu ứng ăn cờ</span>
              </div>
              <AggressiveToggle
                checked={enablePieceAnimations}
                onChange={onTogglePieceAnimations}
                isDark={isDark}
                ariaLabel="Bật tắt hiệu ứng ăn cờ"
                size="sm"
              />
            </div>

            {onToggleHaptics && (
              <div className="flex items-center justify-between gap-3 min-h-[44px]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Smartphone className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span className="text-sm font-medium text-[var(--text-primary)]">Rung phản hồi</span>
                </div>
                <AggressiveToggle
                  checked={enableHaptics}
                  onChange={onToggleHaptics}
                  isDark={isDark}
                  ariaLabel="Bật tắt rung phản hồi"
                  size="sm"
                />
              </div>
            )}

            {onToggleWakeLock && (
              <div className="flex items-center justify-between gap-3 min-h-[44px]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <Sun className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span className="text-sm font-medium text-[var(--text-primary)]">Giữ sáng màn hình</span>
                </div>
                <AggressiveToggle
                  checked={enableWakeLock}
                  onChange={onToggleWakeLock}
                  isDark={isDark}
                  ariaLabel="Bật tắt giữ sáng màn hình"
                  size="sm"
                />
              </div>
            )}
          </div>
        </section>

        <section className="py-3.5 space-y-1.5" aria-labelledby="settings-section-docs">
          <h3
            id="settings-section-docs"
            className="text-[13px] font-semibold text-[var(--text-secondary)] mb-1"
          >
            Tài liệu &amp; pháp lý
          </h3>

          <div className="space-y-1">
            {onOpenOpeningBook && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOpeningBook();
                }}
                className="ui-ease w-[calc(100%+1.25rem)] -mx-2.5 min-h-[44px] px-2.5 py-2.5 rounded-lg flex items-center justify-between text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-[color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                <span className="flex items-center gap-2.5">
                  <BookOpen className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span>Cẩm nang khai cuộc</span>
                </span>
                <ChevronRight className="w-4 h-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              </button>
            )}

            {onOpenRules && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRules();
                }}
                className="ui-ease w-[calc(100%+1.25rem)] -mx-2.5 min-h-[44px] px-2.5 py-2.5 rounded-lg flex items-center justify-between text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-[color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                <span className="flex items-center gap-2.5">
                  <HelpCircle className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span>Luật chơi</span>
                </span>
                <ChevronRight className="w-4 h-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              </button>
            )}

            <div className="pt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-medium text-[var(--text-secondary)]">
              <Link
                href="/chinh-sach-bao-mat"
                onClick={onClose}
                className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] underline underline-offset-4"
              >
                Bảo mật
              </Link>
              <Link
                href="/dieu-khoan"
                onClick={onClose}
                className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] underline underline-offset-4"
              >
                Điều khoản
              </Link>
              <Link
                href="/chinh-sach-cookie"
                onClick={onClose}
                className="min-h-[44px] inline-flex items-center hover:text-[var(--text-accent)] underline underline-offset-4"
              >
                Cookie
              </Link>
            </div>
          </div>
        </section>
      </div>
    </ModalShell>
  );
});

SettingsMenuModal.displayName = 'SettingsMenuModal';


