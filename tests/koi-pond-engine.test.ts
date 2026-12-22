import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  KoiPondEngine,
  type PondCanvas2DContext,
  type PondCanvasTarget,
} from '../lib/koi-pond-engine';

function createMockCanvas() {
  const frames: Uint8ClampedArray[] = [];
  const canvas = { width: 0, height: 0 } as unknown as PondCanvasTarget;
  const ctx = {
    createImageData(width: number, height: number) {
      return {
        width,
        height,
        data: new Uint8ClampedArray(width * height * 4),
      } as ImageData;
    },
    putImageData(imageData: ImageData) {
      frames.push(new Uint8ClampedArray(imageData.data));
    },
  } as unknown as PondCanvas2DContext;
  return { canvas, ctx, frames };
}

function countChangedPixels(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  assert.equal(a.length, b.length);
  let diff = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) {
      diff++;
    }
  }
  return diff;
}

describe('KoiPondEngine animation', () => {
  it('keeps koi swimming and updates pixels across ticks in normal motion mode', () => {
    const { canvas, ctx, frames } = createMockCanvas();
    const engine = new KoiPondEngine(canvas, ctx, {
      width: 1280,
      height: 800,
      colorMode: 'dark',
      perfTier: 'balanced',
      reducedMotion: false,
    });

    engine.renderCurrentFrame();
    for (let i = 0; i < 15; i++) {
      engine.tick(0.05);
    }

    assert.ok(frames.length >= 2);
    const changed = countChangedPixels(frames[0], frames[frames.length - 1]);
    assert.ok(changed > 100, `Expected fish/water pixels to move, got ${changed} changed pixels`);
    engine.dispose();
  });

  it('keeps koi swimming calmly (0.55x) and allows ripples under prefers-reduced-motion', () => {
    const { canvas, ctx, frames } = createMockCanvas();
    const engine = new KoiPondEngine(canvas, ctx, {
      width: 1280,
      height: 800,
      colorMode: 'dark',
      perfTier: 'low',
      reducedMotion: true,
    });

    engine.renderCurrentFrame();
    for (let i = 0; i < 20; i++) {
      engine.tick(0.05);
    }

    assert.ok(frames.length >= 2, 'Expected tick() to render updated frames in reduced-motion mode');
    const changed = countChangedPixels(frames[0], frames[frames.length - 1]);
    assert.ok(
      changed > 100,
      `Expected koi fish to swim calmly in reduced-motion mode, got ${changed} changed pixels`
    );

    const beforeClickRipple = frames.length;
    engine.spawnClickRippleNormalized(0.5, 0.5);
    assert.equal(engine.hasActiveRipples(), true, 'Expected click ripple to be active under reduced motion');
    engine.tick(0.05);
    assert.ok(frames.length > beforeClickRipple, 'Expected click ripple tick to render a frame');

    const beforeBoardRipple = frames.length;
    engine.triggerBoardEventNormalized('capture', 0.5, 0.5, 0.25);
    assert.equal(engine.hasActiveRipples(), true, 'Expected board capture ripple to be active under reduced motion');
    engine.tick(0.05);
    assert.ok(frames.length > beforeBoardRipple, 'Expected board event ripple tick to render a frame');

    engine.dispose();
  });
});
