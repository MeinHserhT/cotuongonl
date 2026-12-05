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

  const duration =
    (isCapture
      ? Math.max(160, Math.min(300, trajectory.dist * 0.85))
      : Math.max(120, Math.min(220, trajectory.dist * 0.6))) + 50;

  return { trajectory, duration };
}

export function startTrajectoryAnimationLoop(
  animatingPiece: AnimatingPieceData,
  animatingPieceRef: RefObject<HTMLDivElement | null>
): () => void {
  let animId = 0;
  const { trajectory, duration, startTime } = animatingPiece;
  const initPt = trajectory.getPoint(0);
  const el = animatingPieceRef.current;
  const parent = (el?.offsetParent as HTMLElement | null) ?? el?.parentElement ?? null;
  const parentW = parent?.clientWidth ?? 0;
  const parentH = parent?.clientHeight ?? 0;

  const animate = () => {
    const elapsed = performance.now() - startTime;
    const t = Math.min(1, elapsed / duration);
    const pt = trajectory.getPoint(t);

    const node = animatingPieceRef.current;
    if (node) {
      const dxPx = ((pt.pctX - initPt.pctX) / 100) * parentW;
      const dyPx = ((pt.pctY - initPt.pctY) / 100) * parentH;
      node.style.transform = `translate3d(calc(-50% + ${dxPx.toFixed(2)}px), calc(-50% + ${dyPx.toFixed(2)}px), 0) scale(${pt.scale.toFixed(3)})`;
    }

    if (t < 1) {
      animId = requestAnimationFrame(animate);
    }
  };

  animId = requestAnimationFrame(animate);
  return () => cancelAnimationFrame(animId);
}
