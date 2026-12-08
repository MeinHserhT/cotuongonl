import {
  GameVariant,
  INITIAL_BOARD,
  Move,
  MoveRecord,
  PieceColor,
  cloneBoardMatrix,
  createEmptyBoardMatrix,
  isValidBoardMatrix
} from './xiangqi-types';
import { formatNotation, isKingInCheck } from './xiangqi-rules';
import {
  createInitialJieqiVisibleBoard,
  executeJieqiMove,
  formatJieqiNotation,
  isJieqiKingInCheck,
  isPieceHidden
} from './jieqi-rules';

export type CompactMoveTuple = [
  fromR: number,
  fromC: number,
  toR: number,
  toC: number,
  piece: string | null,
  captured: string | null,
  revealedPiece: string | null,
  capturedActual: string | null
];

export interface ReplayCapturedPieceRecord {
  id: string;
  actualCode: string;
  capturedBy: PieceColor;
  wasHidden: boolean;
}

export interface LocalUndoSnapshot {
  board: (string | null)[][];
  hiddenBoard: (string | null)[][];
  capturedRecords: ReplayCapturedPieceRecord[];
}

export interface ReplayedSavedGame {
  board: (string | null)[][];
  hiddenBoard: (string | null)[][];
  moveHistory: MoveRecord[];
  capturedRecords: ReplayCapturedPieceRecord[];
  undoSnapshots: LocalUndoSnapshot[];
  turn: PieceColor;
}

function isInBoardBounds(r: number, c: number): boolean {
  return Number.isInteger(r) && Number.isInteger(c) && r >= 0 && r < 10 && c >= 0 && c < 9;
}

/**
 * Serializes MoveRecord[] into compact 8-tuples (~31B/ply) so 400+ ply games stay well
 * below Firestore's 20,000-byte movesJson limit while preserving all Jieqi reveal/capture data.
 */
export function serializeMovesCompact(history: MoveRecord[]): string {
  const tuples: CompactMoveTuple[] = history.map((rec) => [
    rec.move.fromR,
    rec.move.fromC,
    rec.move.toR,
    rec.move.toC,
    rec.piece ?? null,
    rec.captured ?? null,
    rec.revealedPiece ?? null,
    rec.capturedActual ?? null
  ]);
  return JSON.stringify(tuples);
}

function normalizeParsedMoves(raw: unknown): CompactMoveTuple[] {
  if (!Array.isArray(raw)) return [];
  const result: CompactMoveTuple[] = [];

  for (const item of raw) {
    if (Array.isArray(item) && item.length >= 4) {
      const fromR = Number(item[0]);
      const fromC = Number(item[1]);
      const toR = Number(item[2]);
      const toC = Number(item[3]);
      if (!isInBoardBounds(fromR, fromC) || !isInBoardBounds(toR, toC)) {
        continue;
      }
      result.push([
        fromR,
        fromC,
        toR,
        toC,
        typeof item[4] === 'string' ? item[4] : null,
        typeof item[5] === 'string' ? item[5] : null,
        typeof item[6] === 'string' ? item[6] : null,
        typeof item[7] === 'string' ? item[7] : null
      ]);
    } else if (item && typeof item === 'object') {
      const rec = item as Partial<MoveRecord>;
      const m = rec.move;
      if (
        !m ||
        typeof m.fromR !== 'number' ||
        typeof m.fromC !== 'number' ||
        typeof m.toR !== 'number' ||
        typeof m.toC !== 'number' ||
        !isInBoardBounds(m.fromR, m.fromC) ||
        !isInBoardBounds(m.toR, m.toC)
      ) {
        continue;
      }
      result.push([
        m.fromR,
        m.fromC,
        m.toR,
        m.toC,
        typeof rec.piece === 'string' ? rec.piece : null,
        typeof rec.captured === 'string' ? rec.captured : (typeof m.captured === 'string' ? m.captured : null),
        typeof rec.revealedPiece === 'string' ? rec.revealedPiece : null,
        typeof rec.capturedActual === 'string' ? rec.capturedActual : null
      ]);
    }
  }

  return result;
}

/**
 * Reconstructs full board, Jieqi hiddenBoard, moveHistory (with boardAfter snapshots),
 * capturedRecords (with accurate wasHidden flags), and undoSnapshots from either
 * compact 8-tuple movesJson or legacy MoveRecord[] movesJson.
 */
export function replaySavedGame(
  movesJson: string,
  variant: GameVariant = 'standard',
  currentHiddenBoard?: (string | null)[][] | null,
  fallbackBoard?: (string | null)[][] | null
): ReplayedSavedGame {
  let parsed: unknown = [];
  try {
    parsed = movesJson ? JSON.parse(movesJson) : [];
  } catch {
    parsed = [];
  }

  const tuples = normalizeParsedMoves(parsed);
  const isJieqi = variant === 'jieqi';

  const initialBoard = isJieqi
    ? createInitialJieqiVisibleBoard()
    : cloneBoardMatrix(INITIAL_BOARD);

  // For Jieqi, reconstruct exact ply-0 hiddenBoard by taking the saved end-of-game hiddenBoard
  // and backfilling every flipped or captured-while-hidden piece to its original unflipped square.
  // This is exact because an unflipped piece never moves before being revealed or captured.
  const initialHidden = isJieqi && isValidBoardMatrix(currentHiddenBoard)
    ? cloneBoardMatrix(currentHiddenBoard)
    : createEmptyBoardMatrix();

  if (isJieqi) {
    for (const [fromR, fromC, toR, toC, piece, captured, revealedPiece, capturedActual] of tuples) {
      if (piece && isPieceHidden(piece) && revealedPiece && initialHidden[fromR]?.[fromC] === null) {
        initialHidden[fromR][fromC] = revealedPiece;
      }
      if (captured && isPieceHidden(captured) && capturedActual && initialHidden[toR]?.[toC] === null) {
        initialHidden[toR][toC] = capturedActual;
      }
    }
  }

  if (tuples.length === 0 && isValidBoardMatrix(fallbackBoard)) {
    const startBoard = cloneBoardMatrix(fallbackBoard);
    const startHidden = cloneBoardMatrix(initialHidden);
    return {
      board: startBoard,
      hiddenBoard: startHidden,
      moveHistory: [],
      capturedRecords: [],
      undoSnapshots: [
        {
          board: cloneBoardMatrix(startBoard),
          hiddenBoard: cloneBoardMatrix(startHidden),
          capturedRecords: []
        }
      ],
      turn: 'r'
    };
  }

  let curBoard = cloneBoardMatrix(initialBoard);
  let curHidden = cloneBoardMatrix(initialHidden);
  const capturedRecords: ReplayCapturedPieceRecord[] = [];
  const moveHistory: MoveRecord[] = [];
  const undoSnapshots: LocalUndoSnapshot[] = [
    {
      board: cloneBoardMatrix(curBoard),
      hiddenBoard: cloneBoardMatrix(curHidden),
      capturedRecords: []
    }
  ];

  let curTurn: PieceColor = 'r';

  for (let i = 0; i < tuples.length; i++) {
    const [fromR, fromC, toR, toC, savedPiece, savedCaptured, savedRevealed, savedCapturedActual] = tuples[i];
    const move: Move = { fromR, fromC, toR, toC };
    const boardBefore = cloneBoardMatrix(curBoard);
    const movingPiece = curBoard[fromR]?.[fromC] ?? savedPiece;
    const targetPiece = curBoard[toR]?.[toC] ?? savedCaptured;
    const nextTurn: PieceColor = curTurn === 'r' ? 'b' : 'r';

    let revealedPiece: string | null = savedRevealed;
    let capturedActual: string | null = savedCapturedActual ?? targetPiece;

    if (isJieqi) {
      // Ensure hiddenBoard holds saved reveal/capture identities even if saved without hiddenBoardJson
      if (movingPiece && isPieceHidden(movingPiece) && savedRevealed && !curHidden[fromR][fromC]) {
        curHidden[fromR][fromC] = savedRevealed;
      }
      if (targetPiece && isPieceHidden(targetPiece) && savedCapturedActual && !curHidden[toR][toC]) {
        curHidden[toR][toC] = savedCapturedActual;
      }
      const res = executeJieqiMove(curBoard, curHidden, move);
      curBoard = res.newBoard;
      curHidden = res.newHiddenBoard;
      revealedPiece = res.revealedPiece ?? savedRevealed;
      capturedActual = res.capturedActual ?? savedCapturedActual ?? targetPiece;
    } else {
      curBoard = cloneBoardMatrix(curBoard);
      curBoard[toR][toC] = movingPiece;
      curBoard[fromR][fromC] = null;
      capturedActual = targetPiece;
    }

    if (targetPiece) {
      capturedRecords.push({
        id: `replay_${i}_${capturedRecords.length}`,
        actualCode: capturedActual || targetPiece,
        capturedBy: curTurn,
        wasHidden: isPieceHidden(targetPiece)
      });
    }

    const inCheck = isJieqi
      ? isJieqiKingInCheck(curBoard, nextTurn)
      : isKingInCheck(curBoard, nextTurn);

    const notation = isJieqi
      ? formatJieqiNotation(boardBefore, move, revealedPiece, inCheck)
      : formatNotation(boardBefore, move, inCheck);

    moveHistory.push({
      move,
      piece: movingPiece ?? undefined,
      captured: targetPiece,
      revealedPiece,
      capturedActual,
      notation,
      boardAfter: cloneBoardMatrix(curBoard)
    });

    undoSnapshots.push({
      board: cloneBoardMatrix(curBoard),
      hiddenBoard: cloneBoardMatrix(curHidden),
      capturedRecords: capturedRecords.map((rec) => ({ ...rec }))
    });

    curTurn = nextTurn;
  }

  return {
    board: curBoard,
    hiddenBoard: curHidden,
    moveHistory,
    capturedRecords,
    undoSnapshots,
    turn: curTurn
  };
}
