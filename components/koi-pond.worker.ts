import {
  KoiPondEngine,
  type NormalizedOccludeRect,
  type PondColorMode,
} from '@/lib/koi-pond-engine';
import type { PerfTier } from '@/lib/perf-tier';

export type KoiPondWorkerInMessage =
  | {
      type: 'init';
      canvas: OffscreenCanvas;
      width: number;
      height: number;
      colorMode: PondColorMode;
      perfTier: PerfTier;
      reducedMotion: boolean;
      paused?: boolean;
      occludeRect?: NormalizedOccludeRect | null;
    }
  | { type: 'resize'; width: number; height: number }
  | { type: 'colorMode'; colorMode: PondColorMode }
  | { type: 'occludeRect'; rect: NormalizedOccludeRect | null }
  | { type: 'paused'; paused: boolean }
  | { type: 'reducedMotion'; reducedMotion: boolean }
  | { type: 'clickRipple'; nx: number; ny: number }
  | {
      type: 'boardEvent';
      eventType: 'capture' | 'check';
      ncx: number;
      ncy: number;
      boardHalfWFraction: number | null;
    }
  | { type: 'dispose' };

export type KoiPondWorkerOutMessage = { type: 'fallback' } | { type: 'ready' };

interface PondWorkerScope {
  onmessage: ((event: MessageEvent<KoiPondWorkerInMessage>) => void) | null;
  postMessage: (message: KoiPondWorkerOutMessage) => void;
  requestAnimationFrame?: (cb: (timestamp: number) => void) => number;
  cancelAnimationFrame?: (handle: number) => void;
  setTimeout: typeof setTimeout;
  clearTimeout: typeof clearTimeout;
  setInterval: typeof setInterval;
  clearInterval: typeof clearInterval;
}

const scope = self as unknown as PondWorkerScope;

let engine: KoiPondEngine | null = null;
let paused = false;
let rafId: number | null = null;
let timerId: ReturnType<typeof setTimeout> | null = null;
let timeOfDayInterval: ReturnType<typeof setInterval> | null = null;
let lastFrameTime = 0;

const supportsRAF =
  typeof scope.requestAnimationFrame === 'function' &&
  typeof scope.cancelAnimationFrame === 'function';

function stopLoop(): void {
  if (rafId !== null && scope.cancelAnimationFrame) {
    scope.cancelAnimationFrame(rafId);
    rafId = null;
  }
  if (timerId !== null) {
    scope.clearTimeout(timerId);
    timerId = null;
  }
}

function shouldRunLoop(): boolean {
  return Boolean(engine) && !paused && !engine!.isReducedMotion();
}

function scheduleNextFrame(): void {
  if (!shouldRunLoop()) {
    stopLoop();
    return;
  }
  if (supportsRAF && scope.requestAnimationFrame) {
    rafId = scope.requestAnimationFrame(stepFrame);
  } else {
    const interval = engine ? engine.getFrameIntervalMs() : 38;
    timerId = scope.setTimeout(() => {
      timerId = null;
      stepFrame(performance.now());
    }, interval);
  }
}

function stepFrame(now: number): void {
  rafId = null;
  timerId = null;
  if (!engine || !shouldRunLoop()) return;

  const frameIntervalMs = engine.getFrameIntervalMs();
  if (lastFrameTime === 0) {
    lastFrameTime = now - frameIntervalMs;
  }
  if (now < lastFrameTime) {
    lastFrameTime = now;
  }

  const elapsedMs = now - lastFrameTime;
  if (elapsedMs >= frameIntervalMs) {
    const dt = Math.min(0.05, Math.max(0.008, elapsedMs / 1000));
    lastFrameTime = now;
    engine.tick(dt);
  }

  scheduleNextFrame();
}

function syncLoop(): void {
  if (shouldRunLoop()) {
    if (rafId === null && timerId === null) {
      lastFrameTime = 0;
      scheduleNextFrame();
    }
  } else {
    stopLoop();
  }
}

function disposeWorkerState(): void {
  stopLoop();
  if (timeOfDayInterval !== null) {
    scope.clearInterval(timeOfDayInterval);
    timeOfDayInterval = null;
  }
  if (engine) {
    engine.dispose();
    engine = null;
  }
}

scope.onmessage = (event: MessageEvent<KoiPondWorkerInMessage>) => {
  const msg = event.data;
  if (!msg) return;

  switch (msg.type) {
    case 'init': {
      disposeWorkerState();
      try {
        const ctx = msg.canvas.getContext('2d', { alpha: false });
        if (!ctx) {
          scope.postMessage({ type: 'fallback' });
          return;
        }
        paused = Boolean(msg.paused);
        engine = new KoiPondEngine(msg.canvas, ctx, {
          width: msg.width,
          height: msg.height,
          colorMode: msg.colorMode,
          perfTier: msg.perfTier,
          reducedMotion: msg.reducedMotion,
        });
        if (msg.occludeRect !== undefined) {
          engine.setNormalizedOccludeRect(msg.occludeRect);
        }
        // Render first frame immediately so there is no blank flash
        engine.renderCurrentFrame();

        timeOfDayInterval = scope.setInterval(() => {
          if (!engine || paused) return;
          if (engine.syncTimeOfDay() && !shouldRunLoop()) {
            engine.renderCurrentFrame();
          }
        }, 60_000);

        syncLoop();
        scope.postMessage({ type: 'ready' });
      } catch {
        disposeWorkerState();
        scope.postMessage({ type: 'fallback' });
      }
      break;
    }

    case 'resize': {
      if (!engine) return;
      engine.resize(msg.width, msg.height, false);
      engine.renderCurrentFrame();
      break;
    }

    case 'colorMode': {
      if (!engine) return;
      if (engine.setColorMode(msg.colorMode)) {
        if (!shouldRunLoop()) {
          engine.renderCurrentFrame();
        }
      }
      break;
    }

    case 'occludeRect': {
      if (!engine) return;
      engine.setNormalizedOccludeRect(msg.rect);
      if (engine.isReducedMotion() && !paused) {
        engine.renderCurrentFrame();
      }
      break;
    }

    case 'paused': {
      paused = msg.paused;
      if (!engine) return;
      if (!paused) {
        if (engine.syncTimeOfDay() && engine.isReducedMotion()) {
          engine.renderCurrentFrame();
        }
      }
      syncLoop();
      break;
    }

    case 'reducedMotion': {
      if (!engine) return;
      engine.setReducedMotion(msg.reducedMotion);
      syncLoop();
      break;
    }

    case 'clickRipple': {
      if (!engine) return;
      engine.spawnClickRippleNormalized(msg.nx, msg.ny);
      syncLoop();
      break;
    }

    case 'boardEvent': {
      if (!engine) return;
      engine.triggerBoardEventNormalized(
        msg.eventType,
        msg.ncx,
        msg.ncy,
        msg.boardHalfWFraction
      );
      syncLoop();
      break;
    }

    case 'dispose': {
      disposeWorkerState();
      break;
    }
  }
};
