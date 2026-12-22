'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { Volume2, VolumeX, X } from 'lucide-react';
import {
  BEG_REACTIONS,
  TAUNT_REACTIONS,
  type ReactionCategory
} from '@/lib/game-reactions';
import { useSlideDirection } from '@/hooks/useSlideDirection';

export interface ReactionPickerPopoverProps {
  id: string;
  isOpen: boolean;
  onClose: (restoreFocus?: boolean) => void;
  onSelectReaction: (reactionId: string) => void;
  isOnCooldown: boolean;
  muteOpponentReactions: boolean;
  onToggleMuteOpponentReactions: () => void;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
}

const CATEGORIES: readonly ReactionCategory[] = ['taunt', 'beg'];

// shortcut: custom popover retained over HTML `popover` attribute because browserslist supports Safari >= 15.4 (native popover requires Safari 17+ / iOS 18.3+ for reliable mobile dismiss).
export function ReactionPickerPopover({
  id,
  isOpen,
  onClose,
  onSelectReaction,
  isOnCooldown,
  muteOpponentReactions,
  onToggleMuteOpponentReactions,
  triggerRef
}: ReactionPickerPopoverProps) {
  const [activeCategory, setActiveCategory] = useState<ReactionCategory>('taunt');
  const slideClass = useSlideDirection(CATEGORIES.indexOf(activeCategory));
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const tauntTabRef = useRef<HTMLButtonElement | null>(null);
  const begTabRef = useRef<HTMLButtonElement | null>(null);
  const onCloseRef = useRef(onClose);
  const tablistId = useId();
  const tauntTabId = `${tablistId}-tab-taunt`;
  const begTabId = `${tablistId}-tab-beg`;
  const tauntPanelId = `${tablistId}-panel-taunt`;
  const begPanelId = `${tablistId}-panel-beg`;

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    const focusFrame = window.requestAnimationFrame(() => {
      const targetTab =
        activeCategory === 'taunt' ? tauntTabRef.current : begTabRef.current;
      targetTab?.focus({ preventScroll: true });
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current(true);
      }
    };

    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (!target) return;
      if (popoverRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      onCloseRef.current(false);
    };

    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('pointerdown', handlePointerDown);

    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
    // Focus active tab only when opening, not on every category click.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, triggerRef]);

  if (!isOpen) return null;

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      e.stopPropagation();
      const next: ReactionCategory = activeCategory === 'taunt' ? 'beg' : 'taunt';
      setActiveCategory(next);
      if (next === 'taunt') {
        tauntTabRef.current?.focus({ preventScroll: true });
      } else {
        begTabRef.current?.focus({ preventScroll: true });
      }
    } else if (e.key === 'Home') {
      e.preventDefault();
      e.stopPropagation();
      setActiveCategory('taunt');
      tauntTabRef.current?.focus({ preventScroll: true });
    } else if (e.key === 'End') {
      e.preventDefault();
      e.stopPropagation();
      setActiveCategory('beg');
      begTabRef.current?.focus({ preventScroll: true });
    }
  };

  const handlePickReaction = (reactionId: string) => {
    if (isOnCooldown) return;
    onSelectReaction(reactionId);
    onClose(true);
  };

  const controlTransition =
    'ui-ease transition-[color,background-color,border-color,transform] duration-150 ease-[var(--ease-out-smooth)]';

  const handlePopoverBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    const nextTarget = e.relatedTarget as Node | null;
    if (!nextTarget) return;
    if (popoverRef.current?.contains(nextTarget)) return;
    if (triggerRef.current?.contains(nextTarget)) return;
    onCloseRef.current(false);
  };

  return (
    <div
      ref={popoverRef}
      id={id}
      role="dialog"
      aria-modal="false"
      aria-label="Gửi biểu cảm trong ván"
      data-pond-solid="true"
      onBlur={handlePopoverBlur}
      className="xq-reaction-popover ui-ease z-[48] rounded-xl border border-[var(--border-interactive)] bg-[var(--bg-surface-elevated)] text-[var(--text-primary)] shadow-[var(--shadow-surface)] flex flex-col overflow-hidden select-none"
    >
      <div className="px-2.5 pt-2.5 pb-2 border-b border-[var(--border-default)] flex items-center gap-2 shrink-0">
        <div
          role="tablist"
          aria-label="Nhóm biểu cảm"
          className="flex-1 min-w-0 grid grid-cols-2 p-1 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] gap-1"
        >
          <button
            ref={tauntTabRef}
            id={tauntTabId}
            type="button"
            role="tab"
            tabIndex={activeCategory === 'taunt' ? 0 : -1}
            aria-selected={activeCategory === 'taunt'}
            aria-controls={tauntPanelId}
            onKeyDown={handleTabKeyDown}
            onClick={() => setActiveCategory('taunt')}
            className={`min-h-[44px] px-2 py-1.5 rounded-md border text-[13px] whitespace-nowrap ${controlTransition} ${
              activeCategory === 'taunt'
                ? 'bg-[var(--bg-surface-active)] border-[var(--border-strong)] text-[var(--text-accent)] font-bold'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold'
            }`}
          >
            Khiêu khích
          </button>

          <button
            ref={begTabRef}
            id={begTabId}
            type="button"
            role="tab"
            tabIndex={activeCategory === 'beg' ? 0 : -1}
            aria-selected={activeCategory === 'beg'}
            aria-controls={begPanelId}
            onKeyDown={handleTabKeyDown}
            onClick={() => setActiveCategory('beg')}
            className={`min-h-[44px] px-2 py-1.5 rounded-md border text-[13px] whitespace-nowrap ${controlTransition} ${
              activeCategory === 'beg'
                ? 'bg-[var(--bg-surface-active)] border-[var(--border-strong)] text-[var(--text-accent)] font-bold'
                : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] font-semibold'
            }`}
          >
            Cầu xin
          </button>
        </div>

        <button
          type="button"
          onClick={() => onClose(true)}
          aria-label="Đóng bảng biểu cảm"
          title="Đóng (Esc)"
          className={`min-h-[44px] min-w-[44px] rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] flex items-center justify-center shrink-0 ${controlTransition}`}
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      <div className="p-2.5 overflow-y-auto overflow-x-hidden overscroll-contain flex-1 min-h-0">
        {([
          { key: 'taunt' as const, panelId: tauntPanelId, tabId: tauntTabId, list: TAUNT_REACTIONS },
          { key: 'beg' as const, panelId: begPanelId, tabId: begTabId, list: BEG_REACTIONS }
        ]).map((group) => {
          const isPanelActive = activeCategory === group.key;
          return (
            <div
              key={group.key}
              id={group.panelId}
              role="tabpanel"
              aria-labelledby={group.tabId}
              hidden={!isPanelActive}
              className={`grid grid-cols-2 gap-2 ${isPanelActive ? slideClass : ''}`}
            >
              {group.list.map((reaction) => (
                <button
                  key={reaction.id}
                  type="button"
                  disabled={isOnCooldown}
                  onClick={() => handlePickReaction(reaction.id)}
                  title={reaction.shortText}
                  data-reaction-option={reaction.id}
                  className={`min-h-[44px] px-2.5 py-2 rounded-lg border text-left flex items-center gap-2 ${controlTransition} ${
                    isOnCooldown
                      ? 'border-dashed border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] text-[var(--text-muted)] opacity-60'
                      : 'border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="xq-emoji text-[18px] leading-none shrink-0"
                  >
                    {reaction.emoji}
                  </span>
                  <span className="text-[13px] font-semibold leading-snug break-words">
                    {reaction.label}
                  </span>
                </button>
              ))}
            </div>
          );
        })}

        {isOnCooldown && (
          <div
            role="status"
            aria-live="polite"
            className="mt-2 px-1 text-[13px] font-medium text-[var(--text-muted)] text-center"
          >
            Đợi giây lát…
          </div>
        )}
      </div>

      <div className="px-2.5 py-2 border-t border-[var(--border-default)] bg-[var(--bg-surface-subtle)] shrink-0">
        <button
          type="button"
          role="switch"
          aria-checked={muteOpponentReactions}
          onClick={onToggleMuteOpponentReactions}
          className={`w-full min-h-[44px] px-2.5 py-1.5 rounded-lg border flex items-center justify-between gap-2 text-left ${controlTransition} ${
            muteOpponentReactions
              ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-primary)]'
              : 'border-[var(--border-interactive)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)] hover:border-[var(--border-strong)]'
          }`}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            {muteOpponentReactions ? (
              <VolumeX
                className="w-4 h-4 shrink-0 text-[var(--text-accent)]"
                aria-hidden="true"
              />
            ) : (
              <Volume2
                className="w-4 h-4 shrink-0 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
            )}
            <span className="text-[13px] font-semibold leading-snug truncate">
              Ẩn biểu cảm đối thủ
            </span>
          </span>

          <span className="inline-flex items-center gap-2 shrink-0">
            <span
              className={`text-[13px] font-semibold ${
                muteOpponentReactions
                  ? 'text-[var(--text-accent)]'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              {muteOpponentReactions ? 'Bật' : 'Tắt'}
            </span>
            <span
              aria-hidden="true"
              className={`ui-ease relative inline-flex h-6 w-10 items-center rounded-full border p-0.5 transition-[background-color,border-color] duration-200 ease-[var(--ease-out-smooth)] ${
                muteOpponentReactions
                  ? 'border-transparent bg-[var(--accent)]'
                  : 'border-[var(--border-interactive)] bg-[var(--bg-surface-active)]'
              }`}
            >
              <span
                className={`ui-ease block h-4 w-4 rounded-full transition-[transform,background-color] duration-200 ease-[var(--ease-out-smooth)] ${
                  muteOpponentReactions
                    ? 'translate-x-4 bg-[var(--text-inverse)]'
                    : 'translate-x-0 bg-[var(--text-secondary)]'
                }`}
              />
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
