'use client';

let activeCancel: (() => void) | null = null;

export function easeInOutCubic(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c < 0.5 ? 4 * c * c * c : 1 - (-2 * c + 2) ** 3 / 2;
}

export function computeScrollDuration(distancePx: number): number {
  const abs = Math.abs(distancePx);
  if (abs < 2) return 0;
  return Math.min(550, Math.max(240, Math.round(240 + abs * 0.14)));
}

export interface ScrollToHashOptions {
  offsetPx?: number;
  updateHistory?: boolean;
  focusTarget?: boolean;
}

function resolveHeaderOffset(target: HTMLElement, explicitOffset?: number): number {
  if (typeof explicitOffset === 'number' && Number.isFinite(explicitOffset)) {
    return explicitOffset;
  }
  const computedMarginTop = parseFloat(window.getComputedStyle(target).scrollMarginTop);
  if (Number.isFinite(computedMarginTop) && computedMarginTop > 0) {
    return computedMarginTop;
  }
  const header = document.querySelector<HTMLElement>('header');
  if (header) {
    const pos = window.getComputedStyle(header).position;
    if (pos === 'sticky' || pos === 'fixed') {
      return Math.ceil(header.getBoundingClientRect().height) + 16;
    }
  }
  return 0;
}

function getClampedTargetY(target: HTMLElement | null, cachedOffset: number): number {
  const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  if (!target) return 0;
  const rawY = window.scrollY + target.getBoundingClientRect().top - cachedOffset;
  return Math.min(maxY, Math.max(0, rawY));
}

function focusArrivedTarget(target: HTMLElement): void {
  const isNaturallyFocusable = target.matches(
    'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]'
  );
  if (!isNaturallyFocusable && !target.hasAttribute('tabindex')) {
    target.setAttribute('tabindex', '-1');
  }
  target.focus({ preventScroll: true });
}

function resolveTargetElement(hash: string): HTMLElement | null {
  const rawId = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!rawId) return null;
  try {
    return document.getElementById(decodeURIComponent(rawId));
  } catch {
    return document.getElementById(rawId);
  }
}

export function cancelSmoothScroll(): void {
  activeCancel?.();
  activeCancel = null;
}

function animateScrollTo(
  getDestY: () => number,
  onArrive?: () => void
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  cancelSmoothScroll();

  const startY = window.scrollY;
  const destY = getDestY();
  const prefersReducedMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const duration = prefersReducedMotion ? 0 : computeScrollDuration(destY - startY);

  if (duration === 0) {
    window.scrollTo(0, destY);
    onArrive?.();
    return;
  }

  // Isolate from CSS scroll-behavior: smooth so each rAF frame moves directly.
  const root = document.documentElement;
  root.style.scrollBehavior = 'auto';

  let rafId = 0;
  let startTime: number | null = null;
  let finished = false;

  const cleanup = () => {
    if (finished) return;
    finished = true;
    if (rafId) window.cancelAnimationFrame(rafId);
    window.removeEventListener('wheel', handleInterrupt);
    window.removeEventListener('touchstart', handleInterrupt);
    window.removeEventListener('keydown', handleInterrupt);
    root.style.removeProperty('scroll-behavior');
    if (activeCancel === cleanup) {
      activeCancel = null;
    }
  };

  const handleInterrupt = () => {
    cleanup();
  };

  activeCancel = cleanup;
  window.addEventListener('wheel', handleInterrupt, { passive: true });
  window.addEventListener('touchstart', handleInterrupt, { passive: true });
  window.addEventListener('keydown', handleInterrupt);

  const step = (now: number) => {
    if (finished) return;
    if (startTime === null) {
      startTime = now;
    }
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / duration);
    const eased = easeInOutCubic(progress);
    const nextY = startY + (destY - startY) * eased;

    window.scrollTo(0, nextY);

    if (progress >= 1) {
      window.scrollTo(0, getDestY());
      cleanup();
      onArrive?.();
      return;
    }

    rafId = window.requestAnimationFrame(step);
  };

  rafId = window.requestAnimationFrame(step);
}

/**
 * Smoothly scrolls to an in-page hash target using rAF and easeInOutCubic,
 * jumping immediately when prefers-reduced-motion: reduce is active.
 */
export function scrollToHash(hash: string, options: ScrollToHashOptions = {}): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;

  const { offsetPx, updateHistory = true, focusTarget = true } = options;
  const normalizedHash = hash.startsWith('#') ? hash : `#${hash}`;

  if (normalizedHash === '#' || normalizedHash === '#top') {
    scrollToTop({ updateHistory });
    return true;
  }

  const target = resolveTargetElement(normalizedHash);
  if (!target) return false;

  const cachedHeaderOffset = resolveHeaderOffset(target, offsetPx);

  animateScrollTo(
    () => getClampedTargetY(target, cachedHeaderOffset),
    () => {
      if (updateHistory && window.location.hash !== normalizedHash) {
        window.history.pushState(null, '', normalizedHash);
      }
      if (focusTarget) {
        focusArrivedTarget(target);
      }
    }
  );

  return true;
}

export function scrollToTop(options: { updateHistory?: boolean } = {}): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const { updateHistory = false } = options;

  animateScrollTo(
    () => 0,
    () => {
      if (updateHistory && window.location.hash) {
        window.history.pushState(null, '', `${window.location.pathname}${window.location.search}`);
      }
    }
  );
}
