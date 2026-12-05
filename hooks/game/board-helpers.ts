import {
  INITIAL_BOARD,
  type GameVariant,
  type Move,
  type MoveNotation,
  type MoveRecord,
  type PieceColor
} from '@/lib/xiangqi-types';
import {
  detectPerpetualCheck,
  formatNotation,
  getAllLegalMoves,
  isKingInCheck
} from '@/lib/xiangqi-rules';
import type { LocalUndoSnapshot } from '@/lib/game-serialization';
import type { GameOverModalData } from '@/components/GameModals';
import { isHiddenPieceCode, type JieqiRulesModule } from './jieqi-loader';
import type { CapturedPieceRecord, GameMode } from './game-types';

export function cloneBoard(board: (string | null)[][]): (string | null)[][] {
  return board.map((row) => [...row]);
}

export function createEmptyBoard(): (string | null)[][] {
  return Array.from({ length: 10 }, () => Array<string | null>(9).fill(null));
}

export function createUndoSnapshot(
  board: (string | null)[][],
  hiddenBoard: (string | null)[][],
  capturedRecords: CapturedPieceRecord[] = []
): LocalUndoSnapshot {
  return {
    board: cloneBoard(board),
    hiddenBoard: cloneBoard(hiddenBoard),
    capturedRecords: capturedRecords.map((rec) => ({ ...rec }))
  };
}

export function appendCapturedRecord(
  prev: CapturedPieceRecord[],
  targetPiece: string | null,
  capturedActual: string | null,
  capturedBy: PieceColor
): CapturedPieceRecord[] {
  if (!targetPiece) return prev;
  return [
    ...prev,
    {
      id: `${Date.now()}_${prev.length}`,
      actualCode: capturedActual || targetPiece,
      capturedBy,
      wasHidden: isHiddenPieceCode(targetPiece)
    }
  ];
}

// Perspective Fog-of-War: unflipped captured pieces are revealed only to the capturing side.
export function resolveCapturedPiecesForViewer(
  capturedRecords: CapturedPieceRecord[],
  viewerColor: PieceColor | 'spectator'
): { redPieces: string[]; blackPieces: string[] } {
  const redPieces = capturedRecords
    .filter((rec) => rec.actualCode.startsWith('r'))
    .map((rec) => {
      if (rec.wasHidden) {
        return viewerColor === 'b' ? rec.actualCode : 'r_u';
      }
      return rec.actualCode;
    });

  const blackPieces = capturedRecords
    .filter((rec) => rec.actualCode.startsWith('b'))
    .map((rec) => {
      if (rec.wasHidden) {
        return viewerColor === 'r' ? rec.actualCode : 'b_u';
      }
      return rec.actualCode;
    });

  return { redPieces, blackPieces };
}

export interface UndoPlan {
  newHistory: MoveRecord[];
  lastRecord: MoveRecord | null;
  snapshot: LocalUndoSnapshot | null;
  nextSnapshots: LocalUndoSnapshot[] | null;
  fallbackBoard: (string | null)[][];
  nextTurn: PieceColor;
}

export function computeUndoPlan(
  moveHistory: MoveRecord[],
  undoSnapshots: LocalUndoSnapshot[],
  gameMode: GameMode
): UndoPlan {
  let steps = 1;
  if ((gameMode === 'pve-red' || gameMode === 'pve-black') && moveHistory.length >= 2) {
    steps = 2;
  }

  const targetLen = Math.max(0, moveHistory.length - steps);
  const newHistory = moveHistory.slice(0, targetLen);
  const lastRecord = newHistory.length > 0 ? newHistory[newHistory.length - 1] : null;
  const snapshot = undoSnapshots[targetLen] ?? null;

  const targetBoard = lastRecord ? (lastRecord.boardAfter || lastRecord.boardSnapshot) : null;
  const fallbackBoard = targetBoard ? cloneBoard(targetBoard) : cloneBoard(INITIAL_BOARD);

  return {
    newHistory,
    lastRecord,
    snapshot,
    nextSnapshots: snapshot ? undoSnapshots.slice(0, targetLen + 1) : null,
    fallbackBoard,
    nextTurn: newHistory.length % 2 === 0 ? 'r' : 'b'
  };
}

export type PostMoveOutcome =
  | {
      kind: 'game_over';
      modal: GameOverModalData;
      resultType: 'victory' | 'defeat' | 'draw';
      gameEndResult: 'win' | 'loss' | 'draw';
      triggerVictoryHaptic: boolean;
      turnsCount: number;
    }
  | {
      kind: 'perpetual_warning';
      repeatCount: number;
      checkingColor: PieceColor;
    }
  | { kind: 'continue' };

export function evaluatePostMoveOutcome(params: {
  variant: GameVariant;
  jieqiRules: JieqiRulesModule | null;
  newBoard: (string | null)[][];
  moveHistoryBefore: MoveRecord[];
  move: Move;
  currentPiece: string;
  targetPiece: string | null;
  turn: PieceColor;
  nextTurn: PieceColor;
  nextInCheck: boolean;
  gameMode: GameMode;
}): PostMoveOutcome {
  const {
    variant,
    jieqiRules,
    newBoard,
    moveHistoryBefore,
    move,
    currentPiece,
    targetPiece,
    turn,
    nextTurn,
    nextInCheck,
    gameMode
  } = params;

  const turnsCount = Math.max(1, Math.ceil((moveHistoryBefore.length + 1) / 2));

  // Evaluate checkmate/stalemate before perpetual check so delivering mate always wins.
  const opponentMoves =
    variant === 'jieqi' && jieqiRules
      ? jieqiRules.getAllJieqiLegalMoves(newBoard, nextTurn)
      : getAllLegalMoves(newBoard, nextTurn);

  if (opponentMoves.length === 0) {
    const winner = turn === 'r' ? 'Đỏ' : 'Đen';
    const loser = nextTurn === 'r' ? 'Đỏ' : 'Đen';
    const humanColor: PieceColor = gameMode === 'pve-black' ? 'b' : 'r';
    const isHumanVictory = gameMode === 'pvp' ? true : turn === humanColor;
    const resultType = isHumanVictory ? 'victory' : 'defeat';
    return {
      kind: 'game_over',
      modal: {
        title: nextInCheck ? 'CHIẾU BÍ!' : 'KHỐN BÍ!',
        desc: nextInCheck
          ? `Bên ${winner} đã chiếu bí thành công và giành chiến thắng vẻ vang!`
          : `Khốn bí (Hết nước đi)! Bên ${loser} không còn nước đi hợp lệ. Bên ${winner} giành chiến thắng!`,
        resultType
      },
      resultType,
      gameEndResult: isHumanVictory ? 'win' : 'loss',
      triggerVictoryHaptic: isHumanVictory,
      turnsCount
    };
  }

  if (nextInCheck) {
    const perpetual = detectPerpetualCheck(
      moveHistoryBefore,
      { ...move, captured: targetPiece },
      currentPiece,
      newBoard,
      true,
      turn
    );

    if (perpetual.status === 'loss') {
      const checkerName = turn === 'r' ? 'Đỏ' : 'Đen';
      const winnerName = nextTurn === 'r' ? 'Đỏ' : 'Đen';
      const humanColor: PieceColor = gameMode === 'pve-black' ? 'b' : 'r';
      const isHumanVictory = gameMode === 'pvp' ? true : nextTurn === humanColor;
      const resultType = isHumanVictory ? 'victory' : 'defeat';
      return {
        kind: 'game_over',
        modal: {
          title: 'Phạm Luật Trường Chiếu!',
          desc: `Bên ${checkerName} đã chiếu lặp lại ${perpetual.repeatCount} lần không đổi nước và bị xử Thua. Bên ${winnerName} giành chiến thắng!`,
          resultType
        },
        resultType,
        gameEndResult: isHumanVictory ? 'win' : 'loss',
        triggerVictoryHaptic: false,
        turnsCount
      };
    }

    if (perpetual.status === 'mutual_draw') {
      return {
        kind: 'game_over',
        modal: {
          title: 'Hòa cờ (Lưỡng chiếu)',
          desc: 'Cả hai bên liên tục chiếu Tướng không thay đổi thế cờ. Ván đấu kết thúc với kết quả Hòa.',
          resultType: 'draw'
        },
        resultType: 'draw',
        gameEndResult: 'draw',
        triggerVictoryHaptic: false,
        turnsCount
      };
    }

    if (perpetual.status === 'warning') {
      return {
        kind: 'perpetual_warning',
        repeatCount: perpetual.repeatCount,
        checkingColor: turn
      };
    }
  }

  return { kind: 'continue' };
}

export interface LocalMoveComputation {
  newBoard: (string | null)[][];
  newHiddenBoard: (string | null)[][];
  revealedPiece: string | null;
  capturedActual: string | null;
  nextInCheck: boolean;
  notation: MoveNotation;
}

export function computeLocalMoveResult(params: {
  variant: GameVariant;
  jieqiRules: JieqiRulesModule | null;
  board: (string | null)[][];
  hiddenBoard: (string | null)[][];
  move: Move;
  currentPiece: string;
  targetPiece: string | null;
  nextTurn: PieceColor;
}): LocalMoveComputation {
  const { variant, jieqiRules, board, hiddenBoard, move, currentPiece, targetPiece, nextTurn } =
    params;

  let newBoard: (string | null)[][];
  let newHiddenBoard: (string | null)[][];
  let revealedPiece: string | null = null;
  let capturedActual: string | null = null;

  if (variant === 'jieqi' && jieqiRules) {
    const res = jieqiRules.executeJieqiMove(board, hiddenBoard, move);
    newBoard = res.newBoard;
    newHiddenBoard = res.newHiddenBoard;
    revealedPiece = res.revealedPiece;
    capturedActual = res.capturedActual;
  } else {
    newBoard = cloneBoard(board);
    newBoard[move.toR][move.toC] = currentPiece;
    newBoard[move.fromR][move.fromC] = null;
    newHiddenBoard = hiddenBoard;
    capturedActual = targetPiece;
  }

  const nextInCheck =
    variant === 'jieqi' && jieqiRules
      ? jieqiRules.isJieqiKingInCheck(newBoard, nextTurn)
      : isKingInCheck(newBoard, nextTurn);

  const notation =
    variant === 'jieqi' && jieqiRules
      ? jieqiRules.formatJieqiNotation(board, move, revealedPiece, nextInCheck)
      : formatNotation(board, move, nextInCheck);

  return {
    newBoard,
    newHiddenBoard,
    revealedPiece,
    capturedActual,
    nextInCheck,
    notation
  };
}

