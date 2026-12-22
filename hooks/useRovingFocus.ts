'use client';

import type React from 'react';

export interface RovingFocusKeyDownOptions {
  index: number;
  count: number;
  orientation?: 'horizontal' | 'vertical' | 'both';
  onSelect: (nextIndex: number) => void;
  focusSelector?: string;
}

/**
 * Shared roving-tabindex keyboard handler for ARIA tablists and radiogroups.
 * Moves focus and selection on Arrow / Home / End keys and stops propagation so
 * global board move-history arrow shortcuts never hijack widget navigation.
 */
export function handleRovingKeyDown(
  e: React.KeyboardEvent<HTMLElement>,
  {
    index,
    count,
    orientation = 'horizontal',
    onSelect,
    focusSelector = '[role="tab"]:not([disabled]), [role="radio"]:not([disabled])'
  }: RovingFocusKeyDownOptions
): void {
  if (count <= 1) return;

  const allowHorizontal = orientation === 'horizontal' || orientation === 'both';
  const allowVertical = orientation === 'vertical' || orientation === 'both';

  let nextIndex: number | null = null;
  if ((allowHorizontal && e.key === 'ArrowRight') || (allowVertical && e.key === 'ArrowDown')) {
    nextIndex = (index + 1) % count;
  } else if ((allowHorizontal && e.key === 'ArrowLeft') || (allowVertical && e.key === 'ArrowUp')) {
    nextIndex = (index - 1 + count) % count;
  } else if (e.key === 'Home') {
    nextIndex = 0;
  } else if (e.key === 'End') {
    nextIndex = count - 1;
  }

  if (nextIndex === null) return;

  e.preventDefault();
  e.stopPropagation();

  const container = e.currentTarget.parentElement;
  onSelect(nextIndex);

  if (container) {
    const items = Array.from(container.querySelectorAll<HTMLElement>(focusSelector));
    const target = items[nextIndex];
    if (target) {
      target.focus();
    }
  }
}
