import type { Move, PieceColor } from './xiangqi-types';

export type MoveClassification =
  | 'best'
  | 'good'
  | 'inaccuracy'
  | 'mistake'
  | 'blunder';

export interface MoveReviewItem {
  ply: number;
  side: PieceColor;
  playedMove: Move;
  bestMove: Move | null;
  evalBeforeCp: number;
  evalAfterCp: number;
  cpLoss: number;
  classification: MoveClassification;
}

export interface GameReviewSummary {
  items: MoveReviewItem[];
  redAccuracy: number;
  blackAccuracy: number;
  counts: Record<PieceColor, Record<MoveClassification, number>>;
}

export const MATE_SCORE_THRESHOLD = 50000;

/**
 * Classifies a move based on centipawn loss (from the mover's perspective).
 */
export function classifyMoveLoss(
  cpLoss: number,
  isBestMove: boolean,
  missedMate?: boolean
): MoveClassification {
  if (isBestMove) return 'best';
  if (missedMate) return 'blunder';
  if (Number.isNaN(cpLoss)) return 'best';
  if (!Number.isFinite(cpLoss)) return cpLoss > 0 ? 'blunder' : 'best';

  const loss = Math.max(0, cpLoss);
  if (loss <= 15) return 'best';
  if (loss <= 60) return 'good';
  if (loss <= 140) return 'inaccuracy';
  if (loss <= 300) return 'mistake';
  return 'blunder';
}

/**
 * Maps a Red-perspective centipawn evaluation to a smooth 2..98 percentage
 * representing Red's bar share (50 at 0cp). Safe for mate-scale and non-finite inputs.
 */
export function evalCpToRedPercent(scoreCp: number): number {
  if (Number.isNaN(scoreCp)) return 50;
  if (!Number.isFinite(scoreCp)) return scoreCp > 0 ? 98 : 2;
  if (Math.abs(scoreCp) >= MATE_SCORE_THRESHOLD) {
    return scoreCp > 0 ? 98 : 2;
  }

  const clampedExponent = Math.max(-20, Math.min(20, scoreCp / 450));
  const rawPercent = 100 / (1 + Math.exp(-clampedExponent));
  const rounded = Math.round(rawPercent * 10) / 10;
  return Math.max(2, Math.min(98, rounded));
}

/**
 * Formats a Red-perspective centipawn evaluation into a compact display label
 * such as '+1.5', '-0.8', '0.0', '+M', or '-M'.
 */
export function formatEvalScore(scoreCp: number): string {
  if (Number.isNaN(scoreCp)) return '0.0';
  if (!Number.isFinite(scoreCp)) return scoreCp > 0 ? '+M' : '-M';
  if (Math.abs(scoreCp) >= MATE_SCORE_THRESHOLD) {
    return scoreCp > 0 ? '+M' : '-M';
  }

  const pawns = Math.round((scoreCp / 100) * 10) / 10;
  if (Math.abs(pawns) < 0.05) return '0.0';
  const sign = pawns > 0 ? '+' : '-';
  return `${sign}${Math.abs(pawns).toFixed(1)}`;
}

function createEmptyCounts(): Record<MoveClassification, number> {
  return {
    best: 0,
    good: 0,
    inaccuracy: 0,
    mistake: 0,
    blunder: 0
  };
}

function computeSideAccuracy(items: MoveReviewItem[]): number {
  if (items.length === 0) return 0;

  let totalScore = 0;
  for (const item of items) {
    const loss = Number.isFinite(item.cpLoss)
      ? Math.max(0, Math.min(2000, item.cpLoss))
      : 0;
    const moveScore = 100 * Math.exp(-loss / 220);
    totalScore += moveScore;
  }

  const avg = totalScore / items.length;
  return Math.max(0, Math.min(100, Math.round(avg)));
}

/**
 * Aggregates move-by-move review items into per-side accuracy (0..100 integer)
 * and classification counts.
 */
export function summarizeGameReview(items: MoveReviewItem[]): GameReviewSummary {
  const counts: Record<PieceColor, Record<MoveClassification, number>> = {
    r: createEmptyCounts(),
    b: createEmptyCounts()
  };

  const redItems: MoveReviewItem[] = [];
  const blackItems: MoveReviewItem[] = [];

  for (const item of items) {
    counts[item.side][item.classification] += 1;
    if (item.side === 'r') {
      redItems.push(item);
    } else {
      blackItems.push(item);
    }
  }

  return {
    items,
    redAccuracy: computeSideAccuracy(redItems),
    blackAccuracy: computeSideAccuracy(blackItems),
    counts
  };
}
