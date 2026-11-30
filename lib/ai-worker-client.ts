'use client';

import { PieceColor, BotDifficulty, GameVariant, Move } from './xiangqi-types';
import type { AIWorkerRequest, AIWorkerResponse } from './ai.worker';

interface PendingResult {
  move: Move | null;
  error?: string;
  crashed?: boolean;
}

let workerInstance: Worker | null = null;
let workerFailed = false;
let reqCounter = 0;
const pendingCallbacks = new Map<number, (result: PendingResult) => void>();

function terminateWorkerAndFailPending() {
  if (workerInstance) {
    workerInstance.terminate();
    workerInstance = null;
  }
  const callbacks = Array.from(pendingCallbacks.values());
  pendingCallbacks.clear();
  for (const cb of callbacks) {
    cb({ move: null, crashed: true });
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
        const { id, move, error } = event.data;
        const cb = pendingCallbacks.get(id);
        if (cb) {
          pendingCallbacks.delete(id);
          cb({ move, error });
        }
      };
      workerInstance.onerror = () => {
        workerFailed = true;
        terminateWorkerAndFailPending();
      };
    } catch {
      workerFailed = true;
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
          terminateWorkerAndFailPending();
          void runFallbackAsync(variant, board, turn, 'easy', moveCount).then(resolve);
        }
      }, 6000);

      pendingCallbacks.set(id, (result) => {
        clearTimeout(timeoutId);
        if (!result.error && !result.crashed) {
          // Preserve legitimate null (checkmate/stalemate) without re-running fallback
          resolve(result.move);
        } else {
          void runFallbackAsync(variant, board, turn, 'easy', moveCount).then(resolve);
        }
      });

      const payload: AIWorkerRequest = {
        id,
        variant,
        board,
        turn,
        difficulty,
        moveCount
      };
      worker.postMessage(payload);
    } else {
      setTimeout(() => {
        void runFallbackAsync(variant, board, turn, difficulty, moveCount).then(resolve);
      }, 16);
    }
  });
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
      return findBestJieqiMove(board, turn, difficulty, 1000);
    }
    const { findBestMoveEngine } = await import('./xiangqi-engine');
    const res = findBestMoveEngine(board, turn, difficulty, moveCount);
    return res?.move ?? null;
  } catch {
    return null;
  }
}
