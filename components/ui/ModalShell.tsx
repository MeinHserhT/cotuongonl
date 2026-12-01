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
  const openerRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const disableCloseRef = useRef(disableClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    disableCloseRef.current = disableClose;
  }, [disableClose]);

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
    ? `${panelAnimClass} relative h-full w-full ${SIZE_CLASSES[size]} z-10 overflow-hidden`
    : `${panelAnimClass} relative w-full ${SIZE_CLASSES[size]} z-10 overflow-hidden`;

  return (
    <div
      className={`${immediateVisible ? '' : 'xq-modal-backdrop '}fixed inset-0 z-50 flex ${containerLayout} bg-black/65 ${backdropClassName}`}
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
        className={`${defaultPanelShape} outline-none ${panelClassName}`}
      >
        {children}
      </div>
    </div>
  );
}
