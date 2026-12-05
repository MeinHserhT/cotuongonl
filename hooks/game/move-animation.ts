import type { RefObject } from 'react';
import { PIECES, type Move } from '@/lib/xiangqi-types';
import { findCannonScreenPiece } from '@/lib/xiangqi-rules';
import {
  computeCurveTrajectory,
  computeStraightTrajectory,
  type CurveTrajectory
} from '@/lib/trajectory';
import type { AnimatingPieceData } from '@/components/XiangqiBoard';
import type { SpecialCaptureAnims } from './game-types';

export function buildSpecialCaptureAnims(
  board: (string | null)[][],
  move: Move,
  movingPiece: string,
  targetPiece: string | null,
  isFlipped: boolean,
  enablePieceAnimations: boolean
): SpecialCaptureAnims {
  if (!targetPiece || !enablePieceAnimations) {
    return {};
  }

  const pieceInfo = PIECES[movingPiece];
  if (!pieceInfo) return {};

  if (pieceInfo.type === 'c') {
    const screenPos = findCannonScreenPiece(board, move.fromR, move.fromC, move.toR, move.toC);
    if (!screenPos) return {};
    return {
      cannonJump: {
        fromR: move.fromR,
        fromC: move.fromC,
        toR: move.toR,
        toC: move.toC,
        screenR: screenPos.r,
        screenC: screenPos.c,
        screenPieceCode: board[screenPos.r][screenPos.c] || 'r_c',
        targetPieceCode: targetPiece || 'b_p',
        isFlipped
      }
    };
  }

  if (pieceInfo.type === 'r') {
    return {
      chariotCharge: {
        fromR: move.fromR,
        fromC: move.fromC,
        toR: move.toR,
        toC: move.toC,
        isFlipped
      }
    };
  }

  if (pieceInfo.type === 'h') {
    return {
      horseKick: {
        fromR: move.fromR,
        fromC: move.fromC,
        toR: move.toR,
        toC: move.toC,
        victimPieceCode: targetPiece || 'b_p',
        victimColor: targetPiece.startsWith('r') ? 'r' : 'b',
        isFlipped
      }
    };
  }

  return {};
}

export function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - (1 - clamped) ** 3;
}

export function buildMoveTrajectory(
  move: Move,
  movingPiece: string,
  isCapture: boolean,
  isFlipped: boolean,
  enablePieceAnimations: boolean
): { trajectory: CurveTrajectory; duration: number } {
  const pieceInfo = PIECES[movingPiece];
  const useCurve =
    isCapture &&
    enablePieceAnimations &&
    (pieceInfo?.type === 'c' || pieceInfo?.type === 'h');

  const trajectory = useCurve
    ? computeCurveTrajectory(
        move.fromR,
        move.fromC,
        move.toR,
        move.toC,
        isFlipped,
        pieceInfo.type,
        isCapture
      )
    : computeStraightTrajectory(move.fromR, move.fromC, move.toR, move.toC, isFlipped);

  const duration = isCapture
    ? Math.round(Math.max(210, Math.min(310, 185 + trajectory.dist * 0.28)))
    : Math.round(Math.max(185, Math.min(265, 165 + trajectory.dist * 0.24)));

  return { trajectory, duration };
}

export function startTrajectoryAnimationLoop(
  animatingPiece: AnimatingPieceData,
  animatingPieceRef: RefObject<HTMLDivElement | null>,
  onComplete?: () => void
): () => void {
  let animId = 0;
  let cancelled = false;
  let completed = false;
  let animStart: number | null = null;
  const { trajectory, duration } = animatingPiece;
  const safeDuration = Math.max(1, duration);
  const initPt = trajectory.getPoint(0);

  let parentW = 0;
  let parentH = 0;
  const measureParent = (node: HTMLDivElement | null) => {
    if (!node) return;
    const parent = (node.offsetParent as HTMLElement | null) ?? node.parentElement ?? null;
    if (parent) {
      parentW = parent.clientWidth;
      parentH = parent.clientHeight;
    }
  };
  measureParent(animatingPieceRef.current);

  const animate = (now: number) => {
    if (cancelled) return;
    if (animStart === null) {
      animStart = now;
    }

    const elapsed = Math.max(0, now - animStart);
    const rawT = Math.min(1, elapsed / safeDuration);
    const easedT = rawT >= 1 ? 1 : easeOutCubic(rawT);
    const pt = trajectory.getPoint(easedT);

    const node = animatingPieceRef.current;
    if (node) {
      if (parentW <= 0 || parentH <= 0) {
        measureParent(node);
      }
      const dxPx = ((pt.pctX - initPt.pctX) / 100) * parentW;
      const dyPx = ((pt.pctY - initPt.pctY) / 100) * parentH;
      node.style.transform = `translate3d(calc(-50% + ${dxPx.toFixed(2)}px), calc(-50% + ${dyPx.toFixed(2)}px), 0) scale(${pt.scale.toFixed(3)})`;
    }

    if (rawT < 1) {
      animId = requestAnimationFrame(animate);
    } else if (!completed) {
      completed = true;
      onComplete?.();
    }
  };

  animId = requestAnimationFrame(animate);
  return () => {
    cancelled = true;
    cancelAnimationFrame(animId);
  };
}
