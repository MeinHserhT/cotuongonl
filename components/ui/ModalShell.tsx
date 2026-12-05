'use client';

import React, { useEffect, useRef } from 'react';

export interface ModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  titleId?: string;
  ariaLabel?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  variant?: 'modal' | 'drawer';
  align?: 'center' | 'top';
  disableClose?: boolean;
  backdropClassName?: string;
  panelClassName?: string;
  panelRef?: React.Ref<HTMLDivElement>;
  panelStyle?: React.CSSProperties;
  immediateVisible?: boolean;
  children: React.ReactNode;
}

const SIZE_CLASSES: Record<NonNullable<ModalShellProps['size']>, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
};

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hasAttribute('inert') && el.getClientRects().length > 0
  );
}

function assignRef<T>(ref: React.Ref<T> | undefined, value: T | null): void {
  if (!ref) return;
  if (typeof ref === 'function') {
    ref(value);
  } else {
    (ref as React.MutableRefObject<T | null>).current = value;
  }
}

/** Resistance past an edge: movement keeps responding but asymptotically approaches `dimension`. */
function rubberBand(distance: number, dimension: number, constant = 0.55): number {
  return (1 - 1 / ((distance * constant) / dimension + 1)) * dimension;
}

/**
 * Damped spring that starts with the gesture's release velocity (px/s), so a fast
 * flick carries its momentum into the settle instead of restarting from rest.
 * Returns a cancel function.
 */
function runSpring(
  from: number,
  to: number,
  velocity: number,
  onUpdate: (x: number) => void,
  onDone: () => void,
  stopWhen?: (x: number) => boolean
): () => void {
  const stiffness = 380;
  const damping = 36;
  let x = from;
  let v = velocity;
  let last = performance.now();
  let frame = 0;

  const step = (now: number) => {
    const dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    const substeps = 4;
    const h = dt / substeps;
    for (let i = 0; i < substeps; i++) {
      const a = -stiffness * (x - to) - damping * v;
      v += a * h;
      x += v * h;
    }
    if (stopWhen?.(x) || (Math.abs(x - to) < 0.5 && Math.abs(v) < 10)) {
      onUpdate(stopWhen?.(x) ? x : to);
      onDone();
      return;
    }
    onUpdate(x);
    frame = requestAnimationFrame(step);
  };

  frame = requestAnimationFrame(step);
  return () => cancelAnimationFrame(frame);
}

interface DrawerDrag {
  pointerId: number;
  startX: number;
  startY: number;
  lastX: number;
  lastT: number;
  velocity: number;
  offset: number;
  axis: 'pending' | 'x';
  width: number;
}

export function ModalShell({
  isOpen,
  onClose,
  titleId,
  ariaLabel,
  size = 'md',
  variant = 'modal',
  align = 'center',
  disableClose = false,
  backdropClassName = '',
  panelClassName = '',
  panelRef,
  panelStyle,
  immediateVisible = false,
  children,
}: ModalShellProps) {
  const internalPanelRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const openerRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);
  const dragRef = useRef<DrawerDrag | null>(null);
  const cancelSpringRef = useRef<(() => void) | null>(null);
  const suppressClickRef = useRef(false);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    disableCloseRef.current = disableClose;
  }, [disableClose]);

  useEffect(() => {
    return () => cancelSpringRef.current?.();
  }, []);

  const setDrawerOffset = (offset: number, width: number) => {
    const panel = internalPanelRef.current;
    if (panel) panel.style.transform = `translate3d(${offset}px, 0, 0)`;
    // The backdrop wraps the panel, so fade its scrim color rather than its opacity.
    const backdrop = backdropRef.current;
    if (backdrop) {
      const visible = 1 - Math.min(1, Math.max(0, offset) / width);
      backdrop.style.backgroundColor = `rgba(0, 0, 0, ${(0.65 * visible).toFixed(3)})`;
    }
  };

  const handleDrawerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' || disableClose) return;
    if ((e.target as HTMLElement).closest('input, textarea, select, [data-no-swipe]')) return;
    const panel = internalPanelRef.current;
    if (!panel) return;
    cancelSpringRef.current?.();
    cancelSpringRef.current = null;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastT: e.timeStamp,
      velocity: 0,
      offset: 0,
      axis: 'pending',
      width: panel.offsetWidth || 1,
    };
  };

  const handleDrawerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;

    if (drag.axis === 'pending') {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        dragRef.current = null;
        return;
      }
      drag.axis = 'x';
      const panel = internalPanelRef.current;
      if (panel) {
        panel.setPointerCapture(e.pointerId);
        panel.style.animation = 'none';
      }
      if (backdropRef.current) backdropRef.current.style.animation = 'none';
    }

    drag.offset = dx >= 0 ? dx : -rubberBand(-dx, drag.width);
    const dt = e.timeStamp - drag.lastT;
    if (dt > 0) {
      const instant = ((e.clientX - drag.lastX) / dt) * 1000;
      drag.velocity = 0.8 * instant + 0.2 * drag.velocity;
    }
    drag.lastX = e.clientX;
    drag.lastT = e.timeStamp;
    setDrawerOffset(drag.offset, drag.width);
  };

  const handleDrawerPointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || e.pointerId !== drag.pointerId) return;
    dragRef.current = null;
    if (drag.axis !== 'x') return;

    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);

    // A finger that paused before lifting has no momentum left.
    const velocity = e.timeStamp - drag.lastT > 80 || e.type === 'pointercancel' ? 0 : drag.velocity;
    const shouldClose =
      e.type !== 'pointercancel' && drag.offset > 0 && (drag.offset > drag.width * 0.35 || velocity > 500);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { width } = drag;

    if (shouldClose) {
      if (reduceMotion) {
        onCloseRef.current();
        return;
      }
      cancelSpringRef.current = runSpring(
        drag.offset,
        width * 1.05,
        Math.max(velocity, 600),
        (x) => setDrawerOffset(x, width),
        () => {
          cancelSpringRef.current = null;
          onCloseRef.current();
        },
        (x) => x >= width
      );
      return;
    }

    const reset = () => {
      cancelSpringRef.current = null;
      const panel = internalPanelRef.current;
      if (panel) panel.style.transform = '';
      if (backdropRef.current) backdropRef.current.style.backgroundColor = '';
    };
    if (reduceMotion) {
      reset();
      return;
    }
    cancelSpringRef.current = runSpring(drag.offset, 0, velocity, (x) => setDrawerOffset(x, width), reset);
  };

  useEffect(() => {
    if (!isOpen) return;

    openerRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusTimer = window.requestAnimationFrame(() => {
      const panel = internalPanelRef.current;
      if (!panel) return;
      if (panel.contains(document.activeElement)) return;
      panel.focus({ preventScroll: true });
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      const panel = internalPanelRef.current;
      if (!panel) return;

      if (e.key === 'Escape') {
        if (!disableCloseRef.current) {
          e.preventDefault();
          e.stopPropagation();
          onCloseRef.current();
        }
        return;
      }

      if (e.key === 'Tab') {
        const focusables = getFocusableElements(panel);
        if (focusables.length === 0) {
          e.preventDefault();
          panel.focus({ preventScroll: true });
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!active || active === first || !panel.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (!active || active === last || !panel.contains(active)) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      const opener = openerRef.current;
      if (opener && document.contains(opener)) {
        opener.focus({ preventScroll: true });
      }
      openerRef.current = null;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isDrawer = variant === 'drawer';
  const containerLayout = isDrawer
    ? 'justify-end items-stretch p-0'
    : align === 'top'
    ? 'justify-center items-start pt-14 px-4 pb-4'
    : 'justify-center items-center p-4';

  const panelAnimClass = isDrawer
    ? 'xq-drawer-panel'
    : immediateVisible
    ? 'xq-modal-panel-ssr'
    : 'xq-modal-panel';

  const defaultPanelShape = isDrawer
    ? `${panelAnimClass} ui-ease relative h-full w-full ${SIZE_CLASSES[size]} z-10 overflow-hidden`
    : `${panelAnimClass} ui-ease relative w-full ${SIZE_CLASSES[size]} z-10 overflow-hidden`;

  return (
    <div
      ref={backdropRef}
      className={`${immediateVisible ? '' : 'xq-modal-backdrop '}ui-ease fixed inset-0 z-50 flex ${containerLayout} bg-black/65 ${backdropClassName}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !disableClose) {
          onClose();
        }
      }}
    >
      <div
        ref={(node) => {
          internalPanelRef.current = node;
          assignRef(panelRef, node);
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-label={titleId ? undefined : ariaLabel}
        tabIndex={-1}
        style={panelStyle}
        className={`${defaultPanelShape} focus-visible:outline-2 focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-[-2px] ${isDrawer ? 'touch-pan-y' : ''} ${panelClassName}`}
        onPointerDown={isDrawer ? handleDrawerPointerDown : undefined}
        onPointerMove={isDrawer ? handleDrawerPointerMove : undefined}
        onPointerUp={isDrawer ? handleDrawerPointerEnd : undefined}
        onPointerCancel={isDrawer ? handleDrawerPointerEnd : undefined}
        onClickCapture={
          isDrawer
            ? (e) => {
                if (suppressClickRef.current) {
                  e.preventDefault();
                  e.stopPropagation();
                }
              }
            : undefined
        }
      >
        {children}
      </div>
    </div>
  );
}
