import test from 'node:test';
import assert from 'node:assert/strict';
import type { RefObject } from 'react';
import { computeStraightTrajectory } from '@/lib/trajectory';
import type { AnimatingPieceData } from '@/components/XiangqiBoard';
import {
  buildMoveTrajectory,
  easeOutCubic,
  startTrajectoryAnimationLoop
} from './move-animation';

test('M1: buildMoveTrajectory produces distance-scaled durations without +50 stall offset', () => {
  // Short 1-square pawn step (dist = 50)
  const shortMove = buildMoveTrajectory(
    { fromR: 6, fromC: 0, toR: 5, toC: 0 },
    'r_p',
    false,
    false,
    true
  );
  assert.equal(shortMove.duration, 185, 'short normal move clamps smoothly at 185ms');

  // Long cross-board chariot slide (dist = 450)
  const longMove = buildMoveTrajectory(
    { fromR: 9, fromC: 0, toR: 0, toC: 0 },
    'r_r',
    false,
    false,
    true
  );
  assert.equal(longMove.duration, 265, 'long normal move clamps smoothly at 265ms');

  // Medium 3-square cannon slide (dist = 150 -> 165 + 36 = 201)
  const midMove = buildMoveTrajectory(
    { fromR: 7, fromC: 1, toR: 7, toC: 4 },
    'r_c',
    false,
    false,
    true
  );
  assert.equal(midMove.duration, 201);

  // Short capture (dist = 50 -> 185 + 14 = 199 -> clamped to 210)
  const shortCapture = buildMoveTrajectory(
    { fromR: 6, fromC: 0, toR: 5, toC: 0 },
    'r_p',
    true,
    false,
    true
  );
  assert.equal(shortCapture.duration, 210);

  // Long cannon capture (dist = 350 -> 185 + 98 = 283) uses curve trajectory
  const cannonCapture = buildMoveTrajectory(
    { fromR: 7, fromC: 1, toR: 0, toC: 1 },
    'r_c',
    true,
    false,
    true
  );
  assert.equal(cannonCapture.duration, 283);
  assert.ok(cannonCapture.trajectory.hPeak >= 52, 'cannon capture should use arched curve trajectory');
});

test('M2: computeStraightTrajectory applies subtle natural lift and exact start/end positions', () => {
  const traj = computeStraightTrajectory(7, 1, 7, 4, false);
  const p0 = traj.getPoint(0);
  const pMid = traj.getPoint(0.5);
  const p1 = traj.getPoint(1);

  assert.equal(p0.lift, 0);
  assert.equal(p0.scale, 1);
  assert.equal(p0.pctY, p0.groundPctY);

  assert.equal(pMid.lift, 1);
  assert.ok(Math.abs(pMid.scale - 1.08) < 1e-9, `expected apex scale 1.08, got ${pMid.scale}`);
  // -10px in 500px SVG height = -2.0% pctY lift above ground
  assert.ok(
    Math.abs(pMid.groundPctY - pMid.pctY - 2.0) < 1e-9,
    `expected 2.0% SVG lift, got ${pMid.groundPctY - pMid.pctY}`
  );

  assert.equal(p1.lift, 0);
  assert.equal(p1.scale, 1);
  assert.equal(p1.pctX, (traj.endX / 450) * 100);
  assert.equal(p1.pctY, (traj.endY / 500) * 100);
});

test('M3: easeOutCubic accelerates cleanly from 0 and cushions into 1', () => {
  assert.equal(easeOutCubic(-0.5), 0);
  assert.equal(easeOutCubic(0), 0);
  assert.ok(Math.abs(easeOutCubic(0.25) - (1 - 0.75 ** 3)) < 1e-9);
  assert.ok(easeOutCubic(0.5) > 0.85, 'easeOutCubic should cover >85% distance by midpoint');
  assert.equal(easeOutCubic(1), 1);
  assert.equal(easeOutCubic(1.5), 1);
});

test('M4: startTrajectoryAnimationLoop syncs to first rAF frame, re-measures parent, eases monotonically, and calls onComplete once', () => {
  const origRaf = globalThis.requestAnimationFrame;
  const origCancel = globalThis.cancelAnimationFrame;

  const queue = new Map<number, FrameRequestCallback>();
  let nextId = 1;
  globalThis.requestAnimationFrame = (cb: FrameRequestCallback) => {
    const id = nextId++;
    queue.set(id, cb);
    return id;
  };
  globalThis.cancelAnimationFrame = (id: number) => {
    queue.delete(id);
  };

  try {
    const move = { fromR: 7, fromC: 1, toR: 7, toC: 4 };
    const { trajectory, duration } = buildMoveTrajectory(move, 'r_c', false, false, true);

    const parent = { clientWidth: 0, clientHeight: 0 };
    const node = {
      offsetParent: parent,
      parentElement: parent,
      style: { transform: '' }
    };
    const ref = { current: node as unknown as HTMLDivElement } as RefObject<HTMLDivElement | null>;

    const animatingPiece: AnimatingPieceData = {
      move,
      pieceCode: 'r_c',
      targetPiece: null,
      trajectory,
      // Deliberately stale startTime before first rAF to verify Frame 1 syncs to rAF timestamp.
      startTime: 100,
      duration
    };

    let completeCount = 0;
    const stop = startTrajectoryAnimationLoop(animatingPiece, ref, () => {
      completeCount += 1;
    });

    const flushFrame = (ts: number) => {
      const entries = Array.from(queue.entries());
      queue.clear();
      for (const [, cb] of entries) {
        cb(ts);
      }
    };

    // Parent layout settles right before Frame 1.
    parent.clientWidth = 450;
    parent.clientHeight = 500;

    // Frame 1 at t = 1000ms -> elapsed = 0, rawT = 0 -> zero initial jump.
    flushFrame(1000);
    assert.equal(node.style.transform, 'translate3d(calc(-50% + 0.00px), calc(-50% + 0.00px), 0) scale(1.000)');
    assert.equal(completeCount, 0);

    // Mid-flight frame at 25% duration -> eased > 57% of horizontal 150px travel and lifted scale > 1.
    flushFrame(1000 + duration * 0.25);
    const midMatch = node.style.transform.match(/calc\(-50% \+ ([-\d.]+)px\), calc\(-50% \+ ([-\d.]+)px\), 0\) scale\(([\d.]+)\)/);
    assert.ok(midMatch, `expected transform format, got ${node.style.transform}`);
    const midDx = Number(midMatch[1]);
    const midDy = Number(midMatch[2]);
    const midScale = Number(midMatch[3]);
    assert.ok(midDx > 80 && midDx < 150, `expected eased midDx > 80px, got ${midDx}`);
    assert.ok(midDy < 0, `expected gentle upward lift (dy < 0), got ${midDy}`);
    assert.ok(midScale > 1.0 && midScale <= 1.08, `expected lifted scale in (1, 1.08], got ${midScale}`);
    assert.equal(completeCount, 0);

    // Final frame at >= 100% duration -> lands at exact destination (150px, 0px, scale 1.000) and invokes onComplete once.
    flushFrame(1000 + duration + 12);
    assert.equal(node.style.transform, 'translate3d(calc(-50% + 150.00px), calc(-50% + 0.00px), 0) scale(1.000)');
    assert.equal(completeCount, 1);
    assert.equal(queue.size, 0, 'loop should stop scheduling frames after completion');

    stop();
  } finally {
    globalThis.requestAnimationFrame = origRaf;
    globalThis.cancelAnimationFrame = origCancel;
  }
});

test('M5: startTrajectoryAnimationLoop cleanup cancels rAF and prevents onComplete from firing', () => {
  const origRaf = globalThis.requestAnimationFrame;
  const origCancel = globalThis.cancelAnimationFrame;

  const queue = new Map<number, FrameRequestCallback>();
  let nextId = 1;
  globalThis.requestAnimationFrame = (cb: FrameRequestCallback) => {
    const id = nextId++;
    queue.set(id, cb);
    return id;
  };
  globalThis.cancelAnimationFrame = (id: number) => {
    queue.delete(id);
  };

  try {
    const move = { fromR: 6, fromC: 0, toR: 5, toC: 0 };
    const { trajectory, duration } = buildMoveTrajectory(move, 'r_p', false, false, true);
    const parent = { clientWidth: 450, clientHeight: 500 };
    const node = { offsetParent: parent, parentElement: parent, style: { transform: '' } };
    const ref = { current: node as unknown as HTMLDivElement } as RefObject<HTMLDivElement | null>;

    let completeCount = 0;
    const stop = startTrajectoryAnimationLoop(
      { move, pieceCode: 'r_p', targetPiece: null, trajectory, startTime: 0, duration },
      ref,
      () => {
        completeCount += 1;
      }
    );

    assert.equal(queue.size, 1);
    stop();
    assert.equal(queue.size, 0, 'cleanup must cancel queued rAF frame');
    assert.equal(completeCount, 0);
  } finally {
    globalThis.requestAnimationFrame = origRaf;
    globalThis.cancelAnimationFrame = origCancel;
  }
});
