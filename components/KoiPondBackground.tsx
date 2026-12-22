'use client';

// Pixel-art Koi Pond background visually inspired by Nagomi by Mayank Kadam
// https://github.com/msk1039/nagomi?tab=License-1-ov-file

import React, { useEffect, useRef } from 'react';
import {
  KoiPondEngine,
  type NormalizedOccludeRect,
  type PondColorMode,
} from '@/lib/koi-pond-engine';
import { detectPerfTier } from '@/lib/perf-tier';
import type {
  KoiPondWorkerInMessage,
  KoiPondWorkerOutMessage,
} from './koi-pond.worker';

export interface KoiPondController {
  spawnClickRipple: (clientX: number, clientY: number) => void;
  triggerBoardEvent: (type: 'capture' | 'check', boardRect: DOMRect | null) => void;
}

export interface KoiPondBackgroundProps {
  colorMode: 'dark' | 'light';
  controllerRef: React.MutableRefObject<KoiPondController | null>;
  paused?: boolean;
  boardContainerRef?: React.RefObject<HTMLDivElement | null>;
}

function occludeRectsEqual(
  a: NormalizedOccludeRect | null,
  b: NormalizedOccludeRect | null
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    Math.abs(a.x0 - b.x0) < 0.002 &&
    Math.abs(a.y0 - b.y0) < 0.002 &&
    Math.abs(a.x1 - b.x1) < 0.002 &&
    Math.abs(a.y1 - b.y1) < 0.002
  );
}

function createPondCanvasElement(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.className = 'block h-full w-full';
  canvas.style.imageRendering = 'pixelated';
  return canvas;
}

export const KoiPondBackground: React.FC<KoiPondBackgroundProps> = React.memo(
  ({ colorMode, controllerRef, paused = false, boardContainerRef }) => {
    const outerRef = useRef<HTMLDivElement | null>(null);
    const hostRef = useRef<HTMLDivElement | null>(null);

    const colorModeRef = useRef<PondColorMode>(colorMode);
    const pausedPropRef = useRef<boolean>(paused);
    const boardRefPropRef = useRef<React.RefObject<HTMLDivElement | null> | undefined>(
      boardContainerRef
    );

    const applyColorModeRef = useRef<((mode: PondColorMode) => void) | null>(null);
    const syncPausedRef = useRef<(() => void) | null>(null);
    const syncBoardObserverRef = useRef<(() => void) | null>(null);

    useEffect(() => {
      colorModeRef.current = colorMode;
      applyColorModeRef.current?.(colorMode);
    }, [colorMode]);

    useEffect(() => {
      pausedPropRef.current = paused;
      syncPausedRef.current?.();
    }, [paused]);

    useEffect(() => {
      boardRefPropRef.current = boardContainerRef;
      syncBoardObserverRef.current?.();
    }, [boardContainerRef]);

    useEffect(() => {
      const host = hostRef.current;
      const outer = outerRef.current;
      if (!host || !outer) return;

      let disposed = false;
      let worker: Worker | null = null;
      let engine: KoiPondEngine | null = null;
      let activeCanvas: HTMLCanvasElement | null = null;

      let mainRafId: number | null = null;
      let rebakeRafId: number | null = null;
      let occludeRafId: number | null = null;
      let mainLastFrameTime = 0;
      let mainTimeOfDayInterval: number | null = null;

      const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
      let isReducedMotion = reducedMotionQuery.matches;
      let isPageHidden = document.hidden;
      let isVisible = true;
      let lastSentPaused: boolean | null = null;
      let lastSentOcclude: NormalizedOccludeRect | null = null;
      let lastWidth = 0;
      let lastHeight = 0;

      const perfTier = detectPerfTier();

      const getHostDimensions = (): { width: number; height: number } => {
        const rect = host.getBoundingClientRect();
        return {
          width: Math.max(1, Math.round(rect.width || window.innerWidth)),
          height: Math.max(1, Math.round(rect.height || window.innerHeight)),
        };
      };

      const computeEffectivePaused = (): boolean =>
        pausedPropRef.current || isPageHidden || !isVisible;

      const computeNormalizedOccludeRect = (): NormalizedOccludeRect | null => {
        const boardEl = boardRefPropRef.current?.current;
        if (!boardEl) return null;
        const canvasRect = host.getBoundingClientRect();
        const boardRect = boardEl.getBoundingClientRect();
        if (
          canvasRect.width <= 0 ||
          canvasRect.height <= 0 ||
          boardRect.width <= 0 ||
          boardRect.height <= 0
        ) {
          return null;
        }
        const x0 = Math.max(
          0,
          Math.min(1, (boardRect.left - canvasRect.left) / canvasRect.width)
        );
        const y0 = Math.max(
          0,
          Math.min(1, (boardRect.top - canvasRect.top) / canvasRect.height)
        );
        const x1 = Math.max(
          0,
          Math.min(1, (boardRect.right - canvasRect.left) / canvasRect.width)
        );
        const y1 = Math.max(
          0,
          Math.min(1, (boardRect.bottom - canvasRect.top) / canvasRect.height)
        );
        if (x1 <= x0 || y1 <= y0) return null;
        return { x0, y0, x1, y1 };
      };

      const postToWorker = (msg: KoiPondWorkerInMessage): void => {
        if (!worker || disposed) return;
        try {
          worker.postMessage(msg);
        } catch {
          fallbackToMainThread();
        }
      };

      const stopMainLoop = (): void => {
        if (mainRafId !== null) {
          cancelAnimationFrame(mainRafId);
          mainRafId = null;
        }
      };

      const shouldRunMainLoop = (): boolean =>
        Boolean(engine) && !computeEffectivePaused() && !engine!.isReducedMotion();

      const mainTick = (now: number): void => {
        mainRafId = null;
        if (disposed || !engine || !shouldRunMainLoop()) return;

        const frameIntervalMs = engine.getFrameIntervalMs();
        if (mainLastFrameTime === 0) {
          mainLastFrameTime = now - frameIntervalMs;
        }
        if (now < mainLastFrameTime) {
          mainLastFrameTime = now;
        }

        const elapsedMs = now - mainLastFrameTime;
        if (elapsedMs >= frameIntervalMs) {
          const dt = Math.min(0.05, Math.max(0.008, elapsedMs / 1000));
          mainLastFrameTime = now;
          engine.tick(dt);
        }

        if (shouldRunMainLoop()) {
          mainRafId = requestAnimationFrame(mainTick);
        }
      };

      const syncMainLoop = (): void => {
        if (shouldRunMainLoop()) {
          if (mainRafId === null) {
            mainLastFrameTime = 0;
            mainRafId = requestAnimationFrame(mainTick);
          }
        } else {
          stopMainLoop();
        }
      };

      const clearCanvasMount = (): void => {
        if (activeCanvas && activeCanvas.parentNode === host) {
          host.removeChild(activeCanvas);
        }
        activeCanvas = null;
      };

      const startMainThreadEngine = (): void => {
        if (disposed || engine) return;
        clearCanvasMount();

        const canvas = createPondCanvasElement();
        host.appendChild(canvas);
        activeCanvas = canvas;

        const ctx = canvas.getContext('2d', { alpha: false });
        if (!ctx) return;

        const { width, height } = getHostDimensions();
        lastWidth = width;
        lastHeight = height;

        engine = new KoiPondEngine(canvas, ctx, {
          width,
          height,
          colorMode: colorModeRef.current,
          perfTier,
          reducedMotion: isReducedMotion,
        });

        const occ = computeNormalizedOccludeRect();
        lastSentOcclude = occ;
        engine.setNormalizedOccludeRect(occ);
        engine.renderCurrentFrame();

        if (mainTimeOfDayInterval !== null) {
          window.clearInterval(mainTimeOfDayInterval);
        }
        mainTimeOfDayInterval = window.setInterval(() => {
          if (!engine || computeEffectivePaused()) return;
          if (engine.syncTimeOfDay() && !shouldRunMainLoop()) {
            engine.renderCurrentFrame();
          }
        }, 60_000);

        syncMainLoop();
      };

      let workerReadyTimeout: number | null = null;
      const clearWorkerReadyTimeout = (): void => {
        if (workerReadyTimeout !== null) {
          window.clearTimeout(workerReadyTimeout);
          workerReadyTimeout = null;
        }
      };

      const fallbackToMainThread = (): void => {
        if (disposed) return;
        clearWorkerReadyTimeout();
        if (worker) {
          try {
            worker.terminate();
          } catch {}
          worker = null;
        }
        startMainThreadEngine();
      };

      const startWorkerOrFallback = (): void => {
        const supportsOffscreenWorker =
          typeof OffscreenCanvas !== 'undefined' &&
          typeof Worker !== 'undefined' &&
          typeof HTMLCanvasElement !== 'undefined' &&
          typeof HTMLCanvasElement.prototype.transferControlToOffscreen === 'function';

        if (!supportsOffscreenWorker) {
          startMainThreadEngine();
          return;
        }

        let createdWorker: Worker | null = null;
        try {
          // Construct Worker BEFORE calling transferControlToOffscreen so synchronous
          // Worker failures never leave an already-transferred canvas behind.
          createdWorker = new Worker(
            new URL('./koi-pond.worker.ts', import.meta.url)
          );
        } catch {
          startMainThreadEngine();
          return;
        }

        try {
          const canvas = createPondCanvasElement();
          host.appendChild(canvas);
          activeCanvas = canvas;

          const offscreen = canvas.transferControlToOffscreen();
          const { width, height } = getHostDimensions();
          lastWidth = width;
          lastHeight = height;

          const initialPaused = computeEffectivePaused();
          lastSentPaused = initialPaused;
          const initialOcclude = computeNormalizedOccludeRect();
          lastSentOcclude = initialOcclude;

          worker = createdWorker;
          worker.onmessage = (ev: MessageEvent<KoiPondWorkerOutMessage>) => {
            if (ev.data?.type === 'ready') {
              clearWorkerReadyTimeout();
            } else if (ev.data?.type === 'fallback') {
              fallbackToMainThread();
            }
          };
          worker.onerror = () => {
            fallbackToMainThread();
          };
          worker.onmessageerror = () => {
            fallbackToMainThread();
          };
          workerReadyTimeout = window.setTimeout(() => {
            workerReadyTimeout = null;
            if (!disposed && worker && !engine) {
              fallbackToMainThread();
            }
          }, 2000);

          const initMsg: KoiPondWorkerInMessage = {
            type: 'init',
            canvas: offscreen,
            width,
            height,
            colorMode: colorModeRef.current,
            perfTier,
            reducedMotion: isReducedMotion,
            paused: initialPaused,
            occludeRect: initialOcclude,
          };
          worker.postMessage(initMsg, [offscreen]);
        } catch {
          clearWorkerReadyTimeout();
          if (createdWorker) {
            try {
              createdWorker.terminate();
            } catch {}
          }
          worker = null;
          startMainThreadEngine();
        }
      };

      const sendOccludeRect = (force = false): void => {
        if (disposed) return;
        const nextRect = computeNormalizedOccludeRect();
        if (!force && occludeRectsEqual(lastSentOcclude, nextRect)) return;
        lastSentOcclude = nextRect;
        if (worker) {
          postToWorker({ type: 'occludeRect', rect: nextRect });
        } else if (engine) {
          engine.setNormalizedOccludeRect(nextRect);
          if (engine.isReducedMotion() && !computeEffectivePaused()) {
            engine.renderCurrentFrame();
          }
        }
      };

      const scheduleOccludeUpdate = (): void => {
        if (disposed || occludeRafId !== null) return;
        occludeRafId = requestAnimationFrame(() => {
          occludeRafId = null;
          sendOccludeRect(false);
        });
      };

      const syncPaused = (): void => {
        if (disposed) return;
        const effectivePaused = computeEffectivePaused();
        if (worker) {
          if (lastSentPaused === effectivePaused) return;
          lastSentPaused = effectivePaused;
          postToWorker({ type: 'paused', paused: effectivePaused });
        } else if (engine) {
          if (!effectivePaused) {
            if (engine.syncTimeOfDay() && engine.isReducedMotion()) {
              engine.renderCurrentFrame();
            }
          }
          syncMainLoop();
        }
      };

      const applyColorMode = (mode: PondColorMode): void => {
        if (disposed) return;
        if (worker) {
          // Worker rebakes off-main-thread; posting never blocks startViewTransition.
          postToWorker({ type: 'colorMode', colorMode: mode });
        } else if (engine) {
          // Defer synchronous floor/sprite rebake off the React commit / ViewTransition frame.
          if (rebakeRafId !== null) {
            cancelAnimationFrame(rebakeRafId);
          }
          rebakeRafId = requestAnimationFrame(() => {
            rebakeRafId = null;
            if (disposed || !engine) return;
            if (engine.setColorMode(colorModeRef.current)) {
              if (!shouldRunMainLoop()) {
                engine.renderCurrentFrame();
              }
            }
          });
        }
      };

      // Observe board container dynamically (XiangqiBoard mounts/unmounts as menu opens/closes)
      let observedBoardEl: HTMLDivElement | null = null;
      const boardRo = new ResizeObserver(() => {
        scheduleOccludeUpdate();
      });

      const syncBoardObserver = (): void => {
        const nextEl = boardRefPropRef.current?.current ?? null;
        if (nextEl === observedBoardEl) return;
        if (observedBoardEl) {
          boardRo.unobserve(observedBoardEl);
        }
        observedBoardEl = nextEl;
        if (observedBoardEl) {
          boardRo.observe(observedBoardEl);
        }
        sendOccludeRect(false);
      };

      applyColorModeRef.current = applyColorMode;
      syncPausedRef.current = syncPaused;
      syncBoardObserverRef.current = syncBoardObserver;

      controllerRef.current = {
        spawnClickRipple: (clientX, clientY) => {
          const rect = host.getBoundingClientRect();
          if (rect.width <= 0 || rect.height <= 0) return;
          const nx = (clientX - rect.left) / rect.width;
          const ny = (clientY - rect.top) / rect.height;

          if (worker) {
            postToWorker({ type: 'clickRipple', nx, ny });
          } else if (engine) {
            engine.spawnClickRippleNormalized(nx, ny);
            syncMainLoop();
          }
        },
        triggerBoardEvent: (type, boardRect) => {
          syncBoardObserver();
          const canvasRect = host.getBoundingClientRect();
          if (canvasRect.width <= 0 || canvasRect.height <= 0) return;

          const ncx = boardRect
            ? (boardRect.left + boardRect.width * 0.5 - canvasRect.left) /
              canvasRect.width
            : 0.5;
          const ncy = boardRect
            ? (boardRect.top + boardRect.height * 0.5 - canvasRect.top) /
              canvasRect.height
            : 0.5;
          const boardHalfWFraction = boardRect
            ? (Math.min(boardRect.width, boardRect.height) * 0.44) /
              canvasRect.width
            : null;

          if (worker) {
            postToWorker({
              type: 'boardEvent',
              eventType: type,
              ncx,
              ncy,
              boardHalfWFraction,
            });
          } else if (engine) {
            engine.triggerBoardEventNormalized(
              type,
              ncx,
              ncy,
              boardHalfWFraction
            );
            syncMainLoop();
          }
        },
      };

      startWorkerOrFallback();
      syncBoardObserver();

      const hostRo = new ResizeObserver(() => {
        if (disposed) return;
        const { width, height } = getHostDimensions();
        if (width !== lastWidth || height !== lastHeight) {
          lastWidth = width;
          lastHeight = height;
          if (worker) {
            postToWorker({ type: 'resize', width, height });
          } else if (engine) {
            engine.resize(width, height, false);
            engine.renderCurrentFrame();
          }
        }
        scheduleOccludeUpdate();
      });
      hostRo.observe(host);

      let intersectionObserver: IntersectionObserver | null = null;
      if (typeof IntersectionObserver !== 'undefined') {
        intersectionObserver = new IntersectionObserver(
          (entries) => {
            const entry = entries[0];
            if (!entry) return;
            const nextVisible = entry.isIntersecting;
            if (nextVisible !== isVisible) {
              isVisible = nextVisible;
              syncPaused();
            }
          },
          { threshold: 0 }
        );
        intersectionObserver.observe(outer);
      }

      const handleVisibility = () => {
        isPageHidden = document.hidden;
        syncPaused();
      };

      const handleReducedMotion = (e: MediaQueryListEvent) => {
        isReducedMotion = e.matches;
        if (worker) {
          postToWorker({ type: 'reducedMotion', reducedMotion: isReducedMotion });
        } else if (engine) {
          engine.setReducedMotion(isReducedMotion);
          syncMainLoop();
        }
      };

      const handleViewportMove = () => {
        syncBoardObserver();
        scheduleOccludeUpdate();
      };

      // Lightweight 500ms check to detect boardContainerRef mounting/unmounting
      // or flex-sibling shifts (e.g. EvalBar/drawer toggle) without heavy MutationObservers.
      const boardAttachInterval = window.setInterval(() => {
        syncBoardObserver();
        if (observedBoardEl && !computeEffectivePaused()) {
          sendOccludeRect(false);
        }
      }, 500);

      document.addEventListener('visibilitychange', handleVisibility);
      reducedMotionQuery.addEventListener?.('change', handleReducedMotion);
      window.addEventListener('scroll', handleViewportMove, { passive: true });
      window.addEventListener('resize', handleViewportMove, { passive: true });

      return () => {
        disposed = true;
        clearWorkerReadyTimeout();
        stopMainLoop();
        if (rebakeRafId !== null) {
          cancelAnimationFrame(rebakeRafId);
          rebakeRafId = null;
        }
        if (occludeRafId !== null) {
          cancelAnimationFrame(occludeRafId);
          occludeRafId = null;
        }
        if (mainTimeOfDayInterval !== null) {
          window.clearInterval(mainTimeOfDayInterval);
          mainTimeOfDayInterval = null;
        }
        window.clearInterval(boardAttachInterval);
        hostRo.disconnect();
        boardRo.disconnect();
        intersectionObserver?.disconnect();
        document.removeEventListener('visibilitychange', handleVisibility);
        reducedMotionQuery.removeEventListener?.('change', handleReducedMotion);
        window.removeEventListener('scroll', handleViewportMove);
        window.removeEventListener('resize', handleViewportMove);

        if (worker) {
          try {
            worker.postMessage({ type: 'dispose' } satisfies KoiPondWorkerInMessage);
            worker.terminate();
          } catch {}
          worker = null;
        }
        if (engine) {
          engine.dispose();
          engine = null;
        }
        clearCanvasMount();

        controllerRef.current = null;
        applyColorModeRef.current = null;
        syncPausedRef.current = null;
        syncBoardObserverRef.current = null;
      };
    }, [controllerRef]);

    return (
      <div
        ref={outerRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-0 overflow-clip"
      >
        <div ref={hostRef} className="sticky top-0 h-[100svh] w-full" />
      </div>
    );
  }
);

KoiPondBackground.displayName = 'KoiPondBackground';
