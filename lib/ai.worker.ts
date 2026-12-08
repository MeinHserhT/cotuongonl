import { PieceColor, BotDifficulty, GameVariant, Move } from './xiangqi-types';
import { evaluateBoard, findBestMoveEngine } from './xiangqi-engine';
import { findBestJieqiMove } from './jieqi-engine';

export interface ComputeMoveWorkerRequest {
  id: number;
  type?: 'compute_move';
  variant: GameVariant;
  board: (string | null)[][];
  turn: PieceColor;
  difficulty: BotDifficulty;
  moveCount?: number;
}

export interface EvaluatePositionWorkerRequest {
  id: number;
  type: 'evaluate_position';
  board: (string | null)[][];
  turn: PieceColor;
  timeBudgetMs?: number;
}

export type AIWorkerRequest =
  | ComputeMoveWorkerRequest
  | EvaluatePositionWorkerRequest;

export interface ComputeMoveWorkerResponse {
  id: number;
  type?: 'compute_move';
  move: Move | null;
  error?: string;
}

export interface EvaluatePositionWorkerResponse {
  id: number;
  type: 'evaluate_position';
  scoreCp: number;
  bestMove: Move | null;
  error?: string;
}

export type AIWorkerResponse =
  | ComputeMoveWorkerResponse
  | EvaluatePositionWorkerResponse;

interface WorkerScope {
  onmessage: ((event: MessageEvent<AIWorkerRequest>) => void) | null;
  postMessage: (message: AIWorkerResponse) => void;
}

const ctx = self as unknown as WorkerScope;

function evaluatePositionSync(
  board: (string | null)[][],
  turn: PieceColor,
  timeBudgetMs: number = 140
): { scoreCp: number; bestMove: Move | null } {
  const budgetMs = Math.max(40, Math.min(2000, Math.round(timeBudgetMs)));
  // moveCount=999 bypasses the opening book so search always produces an accurate scoreCp.
  // Both evaluateBoard and findBestMoveEngine return Red-perspective scores (+ Red better, - Black better).
  const result = findBestMoveEngine(board, turn, 'master', 999, budgetMs);
  if (!result) {
    return {
      scoreCp: turn === 'r' ? -99999 : 99999,
      bestMove: null
    };
  }

  const scoreCp = Number.isFinite(result.score)
    ? Math.round(result.score)
    : evaluateBoard(board);

  return {
    scoreCp,
    bestMove: result.move
  };
}

ctx.onmessage = (event: MessageEvent<AIWorkerRequest>) => {
  const data = event.data;

  if (data.type === 'evaluate_position') {
    try {
      const { scoreCp, bestMove } = evaluatePositionSync(
        data.board,
        data.turn,
        data.timeBudgetMs ?? 140
      );
      ctx.postMessage({
        id: data.id,
        type: 'evaluate_position',
        scoreCp,
        bestMove
      } satisfies EvaluatePositionWorkerResponse);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'AI worker eval error';
      ctx.postMessage({
        id: data.id,
        type: 'evaluate_position',
        scoreCp: 0,
        bestMove: null,
        error: message
      } satisfies EvaluatePositionWorkerResponse);
    }
    return;
  }

  const { id, variant, board, turn, difficulty, moveCount } = data;
  try {
    if (variant === 'jieqi') {
      const move = findBestJieqiMove(board, turn, difficulty);
      ctx.postMessage({ id, type: 'compute_move', move } satisfies ComputeMoveWorkerResponse);
    } else {
      const result = findBestMoveEngine(board, turn, difficulty, moveCount ?? 0);
      ctx.postMessage({
        id,
        type: 'compute_move',
        move: result?.move ?? null
      } satisfies ComputeMoveWorkerResponse);
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'AI worker error';
    ctx.postMessage({
      id,
      type: 'compute_move',
      move: null,
      error: message
    } satisfies ComputeMoveWorkerResponse);
  }
};
