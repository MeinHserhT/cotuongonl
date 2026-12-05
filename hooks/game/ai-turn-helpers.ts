import type {
  BotDifficulty,
  GameVariant,
  Move,
  PieceColor
} from '@/lib/xiangqi-types';
import { computeAIMoveAsync } from '@/lib/ai-worker-client';
import type { GameMode } from './game-types';

export function isBotTurnForMode(gameMode: GameMode, turn: PieceColor): boolean {
  return (
    (gameMode === 'pve-red' && turn === 'b') ||
    (gameMode === 'pve-black' && turn === 'r')
  );
}

export function getAiThinkDelayMs(difficulty: BotDifficulty): number {
  if (difficulty === 'easy') return 280;
  if (difficulty === 'medium') return 420;
  return 550;
}

export function canTriggerAiTurn(params: {
  isPaused: boolean;
  isGameOver: boolean;
  gameMode: GameMode;
  turn: PieceColor;
  inspectMoveIndex: number | null;
  variant: GameVariant;
  jieqiRulesReady: boolean;
  hasPendingJieqiInit: boolean;
}): boolean {
  if (
    params.isPaused ||
    params.isGameOver ||
    params.gameMode === 'pvp' ||
    params.gameMode === 'online' ||
    params.inspectMoveIndex !== null
  ) {
    return false;
  }
  if (params.variant === 'jieqi' && (!params.jieqiRulesReady || params.hasPendingJieqiInit)) {
    return false;
  }
  return isBotTurnForMode(params.gameMode, params.turn);
}

export function requestAiMove(
  variant: GameVariant,
  board: (string | null)[][],
  turn: PieceColor,
  difficulty: BotDifficulty,
  moveCount: number
): Promise<Move | null> {
  return computeAIMoveAsync(variant, board, turn, difficulty, moveCount);
}
