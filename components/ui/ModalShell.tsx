'use client';

import React, { useEffect, useLayoutEffect, useRef } from 'react';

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
  panelRef?: React.Ref<HTMLDialogElement>;
  panelStyle?: React.CSSProperties;
  immediateVisible?: boolean;
  children: React.ReactNode;
}

const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const SIZE_CLASSES: Record<NonNullable<ModalShellProps['size']>, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-lg',
  xl: 'max-w-xl',
  '2xl': 'max-w-2xl',
};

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
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);
  const closingFromPropRef = useRef(false);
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

  const baseBackdropAlpha = /\bbg-black\/50\b/.test(backdropClassName) ? 0.5 : 0.65;

  const setDrawerOffset = (offset: number, width: number) => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.style.transform = `translate3d(${offset}px, 0, 0)`;
    const visible = 1 - Math.min(1, Math.max(0, offset) / width);
    dialog.style.setProperty('--xq-backdrop-alpha', (baseBackdropAlpha * visible).toFixed(3));
  };

  const handleDrawerPointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    if (e.pointerType === 'mouse' || disableClose) return;
    if ((e.target as HTMLElement).closest('input, textarea, select, [data-no-swipe]')) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      e.clientX < rect.left ||
      e.clientX > rect.right ||
      e.clientY < rect.top ||
      e.clientY > rect.bottom
    ) {
      return;
    }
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
      width: dialog.offsetWidth || 1,
    };
  };

  const handleDrawerPointerMove = (e: React.PointerEvent<HTMLDialogElement>) => {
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
      const dialog = dialogRef.current;
      if (dialog) {
        dialog.setPointerCapture(e.pointerId);
        dialog.style.animation = 'none';
        dialog.dataset.dragging = 'true';
      }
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

  const handleDrawerPointerEnd = (e: React.PointerEvent<HTMLDialogElement>) => {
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
      const dialog = dialogRef.current;
      if (dialog) {
        dialog.style.transform = '';
        dialog.style.removeProperty('--xq-backdrop-alpha');
        delete dialog.dataset.dragging;
      }
    };
    if (reduceMotion) {
      reset();
      return;
    }
    cancelSpringRef.current = runSpring(drag.offset, 0, velocity, (x) => setDrawerOffset(x, width), reset);
  };

  useIsomorphicLayoutEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    if (!dialog) return;

    dialog.setAttribute('closedby', disableCloseRef.current ? 'none' : 'any');

    if (!dialog.open) {
      if (typeof dialog.showModal === 'function') {
        dialog.showModal();
      } else {
        dialog.setAttribute('open', '');
      }
    }

    const handleCancel = (e: Event) => {
      if (disableCloseRef.current) {
        e.preventDefault();
      }
    };

    const handleClose = () => {
      if (closingFromPropRef.current) return;
      onCloseRef.current();
    };

    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);

    // Fallback for browsers without native `closedby="any"` (e.g. Safari):
    // require both pointerdown and pointerup outside the dialog bounding rect.
    const supportsClosedBy =
      typeof HTMLDialogElement !== 'undefined' && 'closedBy' in HTMLDialogElement.prototype;

    let downOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const handleOutsideDown = (e: PointerEvent) => {
      if (disableCloseRef.current) return;
      downOutside = e.target === dialog && isOutside(e);
    };
    const handleOutsideUp = (e: PointerEvent) => {
      if (disableCloseRef.current) return;
      if (downOutside && e.target === dialog && isOutside(e)) {
        dialog.close();
      }
      downOutside = false;
    };
    const handleOutsideCancel = () => {
      downOutside = false;
    };

    if (!supportsClosedBy) {
      dialog.addEventListener('pointerdown', handleOutsideDown);
      dialog.addEventListener('pointerup', handleOutsideUp);
      dialog.addEventListener('pointercancel', handleOutsideCancel);
    }

    return () => {
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener('pointerdown', handleOutsideDown);
        dialog.removeEventListener('pointerup', handleOutsideUp);
        dialog.removeEventListener('pointercancel', handleOutsideCancel);
      }
      if (dialog.open) {
        closingFromPropRef.current = true;
        dialog.close();
        closingFromPropRef.current = false;
      }
    };
  }, [isOpen]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen) return;
    dialog.setAttribute('closedby', disableClose ? 'none' : 'any');
  }, [isOpen, disableClose]);

  useEffect(() => {
    if (!isOpen || variant !== 'drawer') return;
    const handleWindowBlur = () => {
      if (!dragRef.current) return;
      dragRef.current = null;
      cancelSpringRef.current?.();
      cancelSpringRef.current = null;
      const dialog = dialogRef.current;
      if (dialog) {
        dialog.style.transform = '';
        dialog.style.removeProperty('--xq-backdrop-alpha');
        delete dialog.dataset.dragging;
      }
    };
    window.addEventListener('blur', handleWindowBlur);
    return () => window.removeEventListener('blur', handleWindowBlur);
  }, [isOpen, variant]);

  if (!isOpen) return null;

  const isDrawer = variant === 'drawer';
  const dialogPlacementClass = isDrawer
    ? 'xq-dialog-drawer'
    : align === 'top'
    ? 'xq-dialog-modal-top'
    : 'xq-dialog-modal';

  const panelAnimClass = isDrawer
    ? 'xq-drawer-panel'
    : immediateVisible
    ? 'xq-modal-panel-ssr'
    : 'xq-modal-panel';

  const hasCustomMaxWidth = /\bmax-w-/.test(panelClassName);
  const widthClass = isDrawer
    ? `w-full ${hasCustomMaxWidth ? '' : SIZE_CLASSES[size]}`
    : `w-[calc(100dvw-2rem)] ${hasCustomMaxWidth ? '' : SIZE_CLASSES[size]}`;

  const extraDialogClasses = backdropClassName
    .split(/\s+/)
    .filter((token) => token && !token.startsWith('bg-') && !token.startsWith('!bg-'))
    .join(' ');

  const mergedStyle: React.CSSProperties | undefined =
    baseBackdropAlpha !== 0.65
      ? ({ '--xq-backdrop-alpha': String(baseBackdropAlpha), ...panelStyle } as React.CSSProperties)
      : panelStyle;

  return (
    <dialog
      ref={(node) => {
        dialogRef.current = node;
        assignRef(panelRef, node);
      }}
      aria-labelledby={titleId}
      aria-label={titleId ? undefined : ariaLabel}
      data-immediate={immediateVisible ? 'true' : undefined}
      style={mergedStyle}
      className={`xq-dialog ${dialogPlacementClass} ${panelAnimClass} ui-ease ${widthClass} focus-visible:outline-2 focus-visible:outline-[var(--border-focus)] focus-visible:outline-offset-[-2px] ${isDrawer ? 'touch-pan-y' : ''} ${extraDialogClasses} ${panelClassName}`}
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
    </dialog>
  );
}
