'use client';

import {
  PieceColor,
  BotDifficulty,
  GameVariant,
  Move,
  MoveRecord,
  INITIAL_BOARD,
  cloneBoardMatrix
} from './xiangqi-types';
import { simulateMove } from './xiangqi-rules';
import {
  GameReviewSummary,
  MATE_SCORE_THRESHOLD,
  MoveReviewItem,
  classifyMoveLoss,
  summarizeGameReview
} from './game-review';
import type {
  AIWorkerRequest,
  AIWorkerResponse,
  ComputeMoveWorkerRequest,
  EvaluatePositionWorkerRequest
} from './ai.worker';

export interface PositionEvaluationResult {
  scoreCp: number;
  bestMove: Move | null;
}

export interface ReviewProgressEvent {
  completed: number;
  total: number;
  item: MoveReviewItem;
}

export interface ReviewGameParams {
  moveHistory: MoveRecord[];
  initialBoard?: (string | null)[][];
  onProgress?: (ev: ReviewProgressEvent) => void;
  signal?: AbortSignal;
}

interface PendingResult {
  move?: Move | null;
  scoreCp?: number;
  bestMove?: Move | null;
  error?: string;
  crashed?: boolean;
}

const MAX_CONSECUTIVE_WORKER_ERRORS = 2;
const MAIN_THREAD_FALLBACK_MAX_MS = 250;

let workerInstance: Worker | null = null;
let workerFailed = false;
let consecutiveWorkerErrors = 0;
let reqCounter = 0;
const pendingCallbacks = new Map<number, (result: PendingResult) => void>();

function recordWorkerFailure() {
  consecutiveWorkerErrors++;
  if (consecutiveWorkerErrors >= MAX_CONSECUTIVE_WORKER_ERRORS) {
    workerFailed = true;
  }
}

function terminateWorkerAndFailPending() {
  if (workerInstance) {
    workerInstance.terminate();
    workerInstance = null;
  }
  const callbacks = Array.from(pendingCallbacks.values());
  pendingCallbacks.clear();
  for (const cb of callbacks) {
    cb({ move: null, scoreCp: 0, bestMove: null, crashed: true });
  }
}

function getWorker(): Worker | null {
  if (typeof window === 'undefined' || typeof Worker === 'undefined' || workerFailed) {
    return null;
  }
  if (!workerInstance) {
    try {
      workerInstance = new Worker(new URL('./ai.worker.ts', import.meta.url));
      workerInstance.onmessage = (event: MessageEvent<AIWorkerResponse>) => {
        const data = event.data;
        if (!data.error) {
          consecutiveWorkerErrors = 0;
        }
        const cb = pendingCallbacks.get(data.id);
        if (!cb) return;
        pendingCallbacks.delete(data.id);

        if (data.type === 'evaluate_position') {
          cb({
            scoreCp: data.scoreCp,
            bestMove: data.bestMove,
            error: data.error
          });
        } else {
          cb({ move: data.move, error: data.error });
        }
      };
      workerInstance.onerror = () => {
        recordWorkerFailure();
        terminateWorkerAndFailPending();
      };
    } catch {
      recordWorkerFailure();
      workerInstance = null;
    }
  }
  return workerInstance;
}

export function computeAIMoveAsync(
  variant: GameVariant,
  board: (string | null)[][],
  turn: PieceColor,
  difficulty: BotDifficulty,
  moveCount: number = 0
): Promise<Move | null> {
  return new Promise((resolve) => {
    const worker = getWorker();
    if (worker) {
      const id = ++reqCounter;
      const timeoutId = setTimeout(() => {
        if (pendingCallbacks.has(id)) {
          pendingCallbacks.delete(id);
          // Terminate wedged worker so it stops burning CPU, then fall back to fast 'easy' move
          recordWorkerFailure();
          terminateWorkerAndFailPending();
          void runFallbackAsync(variant, board, turn, 'easy', moveCount).then(resolve);
        }
      }, 6000);

      pendingCallbacks.set(id, (result) => {
        clearTimeout(timeoutId);
        if (!result.error && !result.crashed) {
          // Preserve legitimate null (checkmate/stalemate) without re-running fallback
          resolve(result.move ?? null);
        } else {
          void runFallbackAsync(variant, board, turn, 'easy', moveCount).then(resolve);
        }
      });

      const payload: ComputeMoveWorkerRequest = {
        id,
        type: 'compute_move',
        variant,
        board,
        turn,
        difficulty,
        moveCount
      };
      worker.postMessage(payload satisfies AIWorkerRequest);
    } else {
      setTimeout(() => {
        void runFallbackAsync(variant, board, turn, difficulty, moveCount).then(resolve);
      }, 16);
    }
  });
}

export function evaluatePositionAsync(
  board: (string | null)[][],
  turn: PieceColor,
  timeBudgetMs: number = 140
): Promise<PositionEvaluationResult> {
  const budgetMs = Math.max(40, Math.min(2000, Math.round(timeBudgetMs)));

  return new Promise((resolve) => {
    const worker = getWorker();
    if (worker) {
      const id = ++reqCounter;
      const safetyTimeoutMs = Math.max(4000, budgetMs * 8);
      const timeoutId = setTimeout(() => {
        if (pendingCallbacks.has(id)) {
          pendingCallbacks.delete(id);
          recordWorkerFailure();
          terminateWorkerAndFailPending();
          setTimeout(() => {
            void runEvaluateFallbackAsync(board, turn, Math.min(budgetMs, 100)).then(resolve);
          }, 16);
        }
      }, safetyTimeoutMs);

      pendingCallbacks.set(id, (result) => {
        clearTimeout(timeoutId);
        if (!result.error && !result.crashed && typeof result.scoreCp === 'number') {
          resolve({
            scoreCp: Number.isFinite(result.scoreCp) ? Math.round(result.scoreCp) : 0,
            bestMove: result.bestMove ?? null
          });
        } else {
          setTimeout(() => {
            void runEvaluateFallbackAsync(board, turn, Math.min(budgetMs, 100)).then(resolve);
          }, 16);
        }
      });

      const payload: EvaluatePositionWorkerRequest = {
        id,
        type: 'evaluate_position',
        board,
        turn,
        timeBudgetMs: budgetMs
      };
      worker.postMessage(payload satisfies AIWorkerRequest);
    } else {
      setTimeout(() => {
        void runEvaluateFallbackAsync(board, turn, Math.min(budgetMs, 100)).then(resolve);
      }, 16);
    }
  });
}

function isSameMove(a: Move, b: Move | null): boolean {
  if (!b) return false;
  return (
    a.fromR === b.fromR &&
    a.fromC === b.fromC &&
    a.toR === b.toR &&
    a.toC === b.toC
  );
}

function inferMoveSide(
  boardBefore: (string | null)[][],
  record: MoveRecord,
  fallback: PieceColor
): PieceColor {
  const code = boardBefore[record.move.fromR]?.[record.move.fromC] ?? record.piece;
  if (code?.startsWith('r_')) return 'r';
  if (code?.startsWith('b_')) return 'b';
  return fallback;
}

export async function reviewGameAsync(
  params: ReviewGameParams
): Promise<GameReviewSummary | null> {
  const { moveHistory, initialBoard, onProgress, signal } = params;
  if (signal?.aborted) return null;

  const total = moveHistory.length;
  if (total === 0) {
    return summarizeGameReview([]);
  }

  const isLowCoreDevice =
    typeof navigator !== 'undefined' &&
    typeof navigator.hardwareConcurrency === 'number' &&
    navigator.hardwareConcurrency > 0 &&
    navigator.hardwareConcurrency <= 2;
  const perPlyBudgetMs = isLowCoreDevice ? 100 : 160;
  let currentBoard = cloneBoardMatrix(initialBoard ?? INITIAL_BOARD);
  let currentTurn = inferMoveSide(currentBoard, moveHistory[0], 'r');

  let prevEval = await evaluatePositionAsync(currentBoard, currentTurn, perPlyBudgetMs);
  if (signal?.aborted) return null;

  const items: MoveReviewItem[] = [];

  for (let i = 0; i < total; i++) {
    if (signal?.aborted) return null;

    const record = moveHistory[i];
    const playedMove = record.move;
    const side = inferMoveSide(currentBoard, record, currentTurn);
    const nextTurn: PieceColor = side === 'r' ? 'b' : 'r';
    const nextBoard = simulateMove(currentBoard, playedMove);

    const nextEval = await evaluatePositionAsync(nextBoard, nextTurn, perPlyBudgetMs);
    if (signal?.aborted) return null;

    const isBest = isSameMove(playedMove, prevEval.bestMove);
    const hadWinningMate =
      side === 'r'
        ? prevEval.scoreCp >= MATE_SCORE_THRESHOLD
        : prevEval.scoreCp <= -MATE_SCORE_THRESHOLD;
    const keptWinningMate =
      side === 'r'
        ? nextEval.scoreCp >= MATE_SCORE_THRESHOLD
        : nextEval.scoreCp <= -MATE_SCORE_THRESHOLD;
    const missedMate = !isBest && hadWinningMate && !keptWinningMate;

    const rawLoss =
      side === 'r'
        ? prevEval.scoreCp - nextEval.scoreCp
        : nextEval.scoreCp - prevEval.scoreCp;
    const cpLoss = isBest ? 0 : Math.max(0, Math.min(10000, Math.round(rawLoss)));

    const classification = classifyMoveLoss(cpLoss, isBest, missedMate);

    const item: MoveReviewItem = {
      ply: i + 1,
      side,
      playedMove,
      bestMove: prevEval.bestMove,
      evalBeforeCp: prevEval.scoreCp,
      evalAfterCp: nextEval.scoreCp,
      cpLoss,
      classification
    };

    items.push(item);
    onProgress?.({ completed: i + 1, total, item });

    currentBoard = nextBoard;
    currentTurn = nextTurn;
    prevEval = nextEval;
  }

  if (signal?.aborted) return null;
  return summarizeGameReview(items);
}

async function runFallbackAsync(
  variant: GameVariant,
  board: (string | null)[][],
  turn: PieceColor,
  difficulty: BotDifficulty,
  moveCount: number
): Promise<Move | null> {
  try {
    if (variant === 'jieqi') {
      const { findBestJieqiMove } = await import('./jieqi-engine');
      return findBestJieqiMove(board, turn, difficulty, MAIN_THREAD_FALLBACK_MAX_MS);
    }
    const { findBestMoveEngine } = await import('./xiangqi-engine');
    const res = findBestMoveEngine(
      board,
      turn,
      difficulty,
      moveCount,
      MAIN_THREAD_FALLBACK_MAX_MS
    );
    return res?.move ?? null;
  } catch {
    return null;
  }
}

async function runEvaluateFallbackAsync(
  board: (string | null)[][],
  turn: PieceColor,
  timeBudgetMs: number
): Promise<PositionEvaluationResult> {
  try {
    const { evaluateBoard, findBestMoveEngine } = await import('./xiangqi-engine');
    const cappedBudgetMs = Math.max(
      40,
      Math.min(MAIN_THREAD_FALLBACK_MAX_MS, Math.round(timeBudgetMs))
    );
    const res = findBestMoveEngine(board, turn, 'master', 999, cappedBudgetMs);
    if (!res) {
      return {
        scoreCp: turn === 'r' ? -99999 : 99999,
        bestMove: null
      };
    }
    return {
      scoreCp: Number.isFinite(res.score) ? Math.round(res.score) : evaluateBoard(board),
      bestMove: res.move
    };
  } catch {
    return { scoreCp: 0, bestMove: null };
  }
}
