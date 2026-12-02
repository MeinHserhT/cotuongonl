'use client';

import React, { useEffect, useRef, useState } from 'react';

const OPEN_DELAY_MS = 500;
const SKIP_DELAY_WINDOW_MS = 300;

// Shared across all tooltips: once one has been shown, moving to a neighbour
// within the window opens it immediately and without the entry animation.
let lastClosedAt = 0;
let openCount = 0;

interface TooltipProps {
  label: string;
  children: React.ReactNode;
  align?: 'center' | 'end';
}

export function Tooltip({ label, children, align = 'center' }: TooltipProps) {
  const [open, setOpen] = useState(false);
  const [instant, setInstant] = useState(false);
  const timerRef = useRef<number | null>(null);
  const isOpenRef = useRef(false);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const show = () => {
    clearTimer();
    if (isOpenRef.current) return;
    const skipDelay = openCount > 0 || Date.now() - lastClosedAt < SKIP_DELAY_WINDOW_MS;
    const reveal = () => {
      isOpenRef.current = true;
      openCount += 1;
      setInstant(skipDelay);
      setOpen(true);
    };
    if (skipDelay) {
      reveal();
    } else {
      timerRef.current = window.setTimeout(reveal, OPEN_DELAY_MS);
    }
  };

  const hide = () => {
    clearTimer();
    if (!isOpenRef.current) return;
    isOpenRef.current = false;
    openCount = Math.max(0, openCount - 1);
    lastClosedAt = Date.now();
    setOpen(false);
  };

  useEffect(() => {
    return () => {
      clearTimer();
      if (isOpenRef.current) {
        openCount = Math.max(0, openCount - 1);
        lastClosedAt = Date.now();
      }
    };
  }, []);

  return (
    <span
      className="relative inline-flex"
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') show();
      }}
      onPointerLeave={hide}
      onPointerDown={hide}
      onFocus={(e) => {
        if ((e.target as HTMLElement).matches(':focus-visible')) show();
      }}
      onBlur={hide}
      onKeyDown={(e) => {
        if (e.key === 'Escape') hide();
      }}
    >
      {children}
      {open && (
        <span
          aria-hidden="true"
          data-instant={instant}
          className={`xq-tooltip pointer-events-none absolute top-full mt-2 z-50 whitespace-nowrap rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-2 py-1 text-[11px] font-semibold text-[var(--text-primary)] shadow-lg ${
            align === 'end' ? 'right-0' : 'left-1/2 -translate-x-1/2'
          }`}
        >
          {label}
        </span>
      )}
    </span>
  );
}
