'use client';

import React from 'react';
import {
  X,
  Volume2,
  VolumeX,
  Zap,
  Sun,
  Moon,
  HelpCircle,
  Check,
  Smartphone,
  BookOpen,
  Swords,
  Layers,
  ChevronRight,
  RotateCw,
  Fish
} from 'lucide-react';
import { BoardTheme } from '@/lib/xiangqi-types';
import { AggressiveToggle } from '@/components/ui/AggressiveToggle';
import { DayNightSwitch } from '@/components/ui/DayNightSwitch';
import { ModalShell } from './ui/ModalShell';

interface SettingsMenuModalProps {
  isOpen: boolean;
  onClose: () => void;
  variant?: 'standard' | 'jieqi';
  onToggleVariant?: () => void;
  gameMode?: 'pve-red' | 'pve-black' | 'pvp' | 'online';
  timeLimit?: number;
  onChangeTimeLimit?: (t: number) => void;
  autoFlip?: boolean;
  onToggleAutoFlip?: () => void;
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
  colorMode: 'dark' | 'light';
  onToggleColorMode: () => void;
  boardTheme: BoardTheme;
  onSelectBoardTheme: (theme: BoardTheme) => void;
  onOpenRules?: () => void;
  onOpenOpeningBook?: () => void;
}

const LOCAL_TIME_OPTIONS: { seconds: number; label: string }[] = [
  { seconds: 0, label: 'Không' },
  { seconds: 300, label: '5 phút' },
  { seconds: 600, label: '10 phút' },
  { seconds: 900, label: '15 phút' },
];

export const SettingsMenuModal: React.FC<SettingsMenuModalProps> = React.memo(({
  isOpen,
  onClose,
  variant = 'standard',
  onToggleVariant,
  gameMode = 'pve-red',
  timeLimit = 600,
  onChangeTimeLimit,
  autoFlip = false,
  onToggleAutoFlip,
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
  colorMode,
  onToggleColorMode,
  boardTheme,
  onSelectBoardTheme,
  onOpenRules,
  onOpenOpeningBook
}) => {
  const isDark = colorMode === 'dark';

  const themeOptions: { id: BoardTheme; label: string; swatchClass: string }[] = [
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

  return (
    <ModalShell
      isOpen={isOpen}
      onClose={onClose}
      size="sm"
      align="top"
      titleId="settings-menu-title"
      panelClassName="max-w-[340px] sm:max-w-[360px] rounded-xl shadow-2xl border border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] flex flex-col"
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
        <div className="flex items-center gap-2">
          <h2 id="settings-menu-title" className="font-heading font-semibold text-base tracking-tight">
            Cài đặt
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          aria-label="Đóng menu cài đặt"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="px-4 py-2 divide-y divide-[var(--border-default)] max-h-[80dvh] overflow-y-auto overscroll-contain">
        <div className="py-2.5 space-y-2">
          <span className="block text-xs font-medium text-[var(--text-secondary)]">
            Thể loại cờ
          </span>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
            <button
              type="button"
              aria-pressed={variant === 'standard'}
              onClick={() => {
                if (variant !== 'standard') onToggleVariant?.();
              }}
              className={`min-h-[44px] py-2 px-2.5 rounded-sm flex items-center justify-center gap-1.5 font-semibold text-xs transition-colors whitespace-nowrap ${
                variant === 'standard'
                  ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] shadow-2xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Swords className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Cờ Ngửa</span>
            </button>

            <button
              type="button"
              aria-pressed={variant === 'jieqi'}
              onClick={() => {
                if (variant !== 'jieqi') onToggleVariant?.();
              }}
              className={`min-h-[44px] py-2 px-2.5 rounded-sm flex items-center justify-center gap-1.5 font-semibold text-xs transition-colors whitespace-nowrap ${
                variant === 'jieqi'
                  ? 'bg-[var(--bg-surface-active)] text-[var(--text-accent)] shadow-2xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Layers className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Cờ Úp</span>
            </button>
          </div>
        </div>

        {gameMode !== 'online' && onChangeTimeLimit && (
          <div className="py-2.5 space-y-2">
            <span className="block text-xs font-medium text-[var(--text-secondary)]">
              Thời gian ván
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {LOCAL_TIME_OPTIONS.map((opt) => {
                const isSelected = timeLimit === opt.seconds;
                return (
                  <button
                    key={opt.seconds}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onChangeTimeLimit(opt.seconds)}
                    className={`min-h-[44px] py-1.5 px-2 rounded-lg border text-xs font-semibold tabular-nums transition-colors ${
                      isSelected
                        ? 'bg-[var(--bg-surface-active)] border-[var(--border-strong)] text-[var(--text-accent)]'
                        : 'bg-[var(--bg-surface-subtle)] border-[var(--border-interactive)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="py-2.5 space-y-2.5">
          {gameMode === 'pvp' && onToggleAutoFlip && (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <RotateCw className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                <span className="text-xs font-medium">Tự xoay bàn khi đổi lượt</span>
              </div>
              <AggressiveToggle
                checked={autoFlip}
                onChange={onToggleAutoFlip}
                isDark={isDark}
                ariaLabel="Bật tắt tự xoay bàn cho chế độ 2 người"
                size="sm"
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {isMuted ? (
                <VolumeX className="w-4 h-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
              ) : (
                <Volume2 className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              )}
              <span className="text-xs font-medium">Âm thanh</span>
            </div>
            <AggressiveToggle
              checked={!isMuted}
              onChange={onToggleMute}
              isDark={isDark}
              ariaLabel="Bật tắt âm thanh"
              size="sm"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Zap className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              <span className="text-xs font-medium">Hiệu ứng ăn cờ</span>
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
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Smartphone className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                <span className="text-xs font-medium">Rung phản hồi</span>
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
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Sun className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                <span className="text-xs font-medium">Giữ sáng màn hình</span>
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

          {onToggleKoiPond && (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Fish className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
                <span className="text-xs font-medium">Nền hồ cá Koi</span>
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

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {isDark ? (
                <Moon className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              ) : (
                <Sun className="w-4 h-4 shrink-0 text-[var(--text-secondary)]" aria-hidden="true" />
              )}
              <span className="text-xs font-medium">Giao diện tối</span>
            </div>
            <DayNightSwitch
              isDark={isDark}
              onToggle={onToggleColorMode}
              size="sm"
            />
          </div>
        </div>

        <div className="py-2.5 space-y-2">
          <span className="block text-xs font-medium text-[var(--text-secondary)]">
            Mặt bàn cờ
          </span>

          <div className="grid grid-cols-2 gap-1.5">
            {themeOptions.map((opt) => {
              const isSelected = boardTheme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelectBoardTheme(opt.id)}
                  className={`py-2 px-2.5 rounded-lg border flex items-center justify-between gap-1.5 font-medium text-xs transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-[var(--bg-surface-active)] border-[var(--border-strong)] text-[var(--text-primary)] font-semibold'
                      : 'bg-[var(--bg-surface-subtle)] border-[var(--border-interactive)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                  }`}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <span className={`w-2.5 h-2.5 rounded-full border shrink-0 ${opt.swatchClass}`} />
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {isSelected && (
                    <Check className="w-3.5 h-3.5 shrink-0 text-[var(--text-accent)]" aria-hidden="true" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {(onOpenOpeningBook || onOpenRules) && (
          <div className="py-2 space-y-1">
            {onOpenOpeningBook && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenOpeningBook();
                }}
                className="w-[calc(100%+1.25rem)] -mx-2.5 min-h-[44px] px-2.5 py-2.5 rounded-lg flex items-center justify-between text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-colors"
              >
                <span className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span>Cẩm nang khai cuộc</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              </button>
            )}

            {onOpenRules && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRules();
                }}
                className="w-[calc(100%+1.25rem)] -mx-2.5 min-h-[44px] px-2.5 py-2.5 rounded-lg flex items-center justify-between text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] transition-colors"
              >
                <span className="flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-[var(--text-secondary)]" aria-hidden="true" />
                  <span>Luật chơi</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[var(--text-muted)]" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
});

SettingsMenuModal.displayName = 'SettingsMenuModal';

