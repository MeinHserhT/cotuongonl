import { PieceColor, BotDifficulty, GameVariant, Move } from './xiangqi-types';
import { findBestMoveEngine } from './xiangqi-engine';
import { findBestJieqiMove } from './jieqi-engine';

export interface AIWorkerRequest {
  id: number;
  variant: GameVariant;
  board: (string | null)[][];
  turn: PieceColor;
  difficulty: BotDifficulty;
  moveCount?: number;
}

export interface AIWorkerResponse {
  id: number;
  move: Move | null;
  error?: string;
}

interface WorkerScope {
  onmessage: ((event: MessageEvent<AIWorkerRequest>) => void) | null;
  postMessage: (message: AIWorkerResponse) => void;
}

const ctx = self as unknown as WorkerScope;

ctx.onmessage = (event: MessageEvent<AIWorkerRequest>) => {
  const { id, variant, board, turn, difficulty, moveCount } = event.data;
  try {
    if (variant === 'jieqi') {
      const move = findBestJieqiMove(board, turn, difficulty);
      ctx.postMessage({ id, move } satisfies AIWorkerResponse);
    } else {
      const result = findBestMoveEngine(board, turn, difficulty, moveCount ?? 0);
      ctx.postMessage({ id, move: result?.move ?? null } satisfies AIWorkerResponse);
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'AI worker error';
    ctx.postMessage({
      id,
      move: null,
      error: message
    } satisfies AIWorkerResponse);
  }
};
