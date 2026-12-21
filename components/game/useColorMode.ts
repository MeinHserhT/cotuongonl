'use client';

import type React from 'react';
import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';

export type ColorMode = 'dark' | 'light';

export function useColorMode() {
  const [colorMode, setColorMode] = useState<ColorMode>('dark');

  // Read the pre-hydrated theme from <html> without overwriting it before localStorage sync finishes.
  useEffect(() => {
    const syncInitialTheme = () => {
      try {
        const attrTheme = document.documentElement.getAttribute('data-theme');
        if (attrTheme === 'light' || attrTheme === 'dark') {
          setColorMode(attrTheme);
          return;
        }
        const saved = localStorage.getItem('xiangqi_color_mode');
        if (saved === 'light' || saved === 'dark') {
          setColorMode(saved);
          document.documentElement.setAttribute('data-theme', saved);
          document.documentElement.classList.remove('dark', 'light');
          document.documentElement.classList.add(saved);
        }
      } catch {}
    };

    queueMicrotask(syncInitialTheme);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'xiangqi_color_mode') {
        const next: ColorMode = event.newValue === 'light' ? 'light' : 'dark';
        const root = document.documentElement;
        root.classList.add('theme-switching');
        setColorMode(next);
        root.setAttribute('data-theme', next);
        root.classList.remove('dark', 'light');
        root.classList.add(next);
        void root.offsetHeight;
        requestAnimationFrame(() => root.classList.remove('theme-switching'));
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const handleToggleColorMode = useCallback(
    (event?: React.MouseEvent<HTMLElement>) => {
      const nextMode: ColorMode = colorMode === 'dark' ? 'light' : 'dark';
      const applyTheme = () => {
        setColorMode(nextMode);
        try {
          localStorage.setItem('xiangqi_color_mode', nextMode);
        } catch {}
      };

      if (typeof document === 'undefined' || typeof window === 'undefined') {
        applyTheme();
        return;
      }

      const root = document.documentElement;
      const commitTheme = () => {
        flushSync(applyTheme);
        root.setAttribute('data-theme', nextMode);
        root.classList.remove('dark', 'light');
        root.classList.add(nextMode);
      };

      // Freeze surface color transitions for one frame so every theme token swaps atomically.
      const commitThemeInstantly = () => {
        root.classList.add('theme-switching');
        commitTheme();
        void root.offsetHeight;
        requestAnimationFrame(() => root.classList.remove('theme-switching'));
      };

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const target = event?.currentTarget;

      if (reducedMotion || !target) {
        commitThemeInstantly();
        return;
      }

      const rect = target.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      const endRadius = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );

      const docWithVT = document as Document & {
        startViewTransition?: (callback: () => void) => {
          ready: Promise<void>;
          finished: Promise<void>;
        };
      };

      if (typeof docWithVT.startViewTransition === 'function') {
        root.classList.add('theme-switching');
        const transition = docWithVT.startViewTransition(commitTheme);

        transition.ready
          .then(() => {
            root.classList.remove('theme-switching');
            root.animate(
              {
                clipPath: [
                  `circle(0px at ${x}px ${y}px)`,
                  `circle(${endRadius}px at ${x}px ${y}px)`
                ]
              },
              {
                duration: 360,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                pseudoElement: '::view-transition-new(root)'
              }
            );
          })
          .catch(() => {
            root.classList.remove('theme-switching');
          });
        return;
      }

      const overlay = document.createElement('div');
      overlay.setAttribute('aria-hidden', 'true');
      overlay.style.position = 'fixed';
      overlay.style.inset = '0';
      overlay.style.zIndex = '9999';
      overlay.style.pointerEvents = 'none';
      overlay.style.backgroundColor = nextMode === 'light' ? '#EEF2F0' : '#120E0A';
      document.body.appendChild(overlay);

      commitThemeInstantly();

      const anim = overlay.animate(
        [
          { clipPath: `circle(0px at ${x}px ${y}px)`, opacity: 0.92 },
          { clipPath: `circle(${endRadius}px at ${x}px ${y}px)`, opacity: 0.85, offset: 0.75 },
          { clipPath: `circle(${endRadius}px at ${x}px ${y}px)`, opacity: 0 }
        ],
        {
          duration: 360,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)'
        }
      );
      anim.onfinish = () => overlay.remove();
      anim.oncancel = () => overlay.remove();
    },
    [colorMode]
  );

  return {
    colorMode,
    setColorMode,
    handleToggleColorMode
  };
}
