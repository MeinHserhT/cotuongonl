'use client';

import React, { useEffect, useId, useRef, useState } from 'react';

const OPEN_DELAY_MS = 500;
const SKIP_DELAY_WINDOW_MS = 300;

// Shared across all tooltips so moving to a neighbour opens immediately without entry lag.
let lastClosedAt = 0;
let openCount = 0;

export interface TooltipProps {
  label: string;
  children: React.ReactNode;
  align?: 'center' | 'end';
}

export function Tooltip({ label, children, align = 'center' }: TooltipProps) {
  const tooltipId = useId();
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
    setInstant(false);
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

  const trigger = React.isValidElement<{ 'aria-describedby'?: string }>(children)
    ? React.cloneElement(children, {
        'aria-describedby': open
          ? [children.props['aria-describedby'], tooltipId].filter(Boolean).join(' ')
          : children.props['aria-describedby'],
      })
    : children;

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
      {trigger}
      <span
        id={tooltipId}
        role="tooltip"
        aria-hidden={!open}
        inert={!open}
        data-open={open ? 'true' : 'false'}
        data-instant={instant ? 'true' : 'false'}
        className={`xq-tooltip ui-ease pointer-events-none absolute top-full mt-2 z-50 whitespace-nowrap rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface-elevated)] px-2.5 py-1 text-[13px] leading-snug font-semibold text-[var(--text-primary)] shadow-lg ${
          align === 'end' ? 'right-0 origin-top-right' : 'left-1/2 -translate-x-1/2 origin-top'
        }`}
      >
        {label}
      </span>
    </span>
  );
}
