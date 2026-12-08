import { PieceColor, Move, BotDifficulty, PIECES, cloneBoardMatrix } from './xiangqi-types';
import {
  getAllJieqiLegalMoves,
  isPieceHidden,
  isVirtualRevealedPiece,
  INITIAL_ROLE_BOARD
} from './jieqi-rules';

const PST_HORSE = [
  [0, -10,  0,  0,  0,  0,  0, -10,  0],
  [0,   5, 10,  5,  5,  5, 10,   5,  0],
  [4,  10, 15, 20, 20, 20, 15,  10,  4],
  [6,  12, 18, 24, 24, 24, 18,  12,  6],
  [8,  16, 22, 28, 28, 28, 22,  16,  8],
  [6,  14, 20, 25, 25, 25, 20,  14,  6],
  [4,  10, 14, 18, 18, 18, 14,  10,  4],
  [2,   6,  8, 10, 10, 10,  8,   6,  2],
  [0,   4,  4,  4,  0,  4,  4,   4,  0],
  [0,  -4,  0,  0,  0,  0,  0,  -4,  0]
];

const PST_CHARIOT = [
  [15, 20, 15, 15, 20, 15, 15, 20, 15],
  [15, 20, 15, 15, 20, 15, 15, 20, 15],
  [10, 15, 10, 10, 15, 10, 10, 15, 10],
  [10, 15, 10, 10, 15, 10, 10, 15, 10],
  [ 8, 12,  8,  8, 12,  8,  8, 12,  8],
  [ 6, 10,  6,  6, 10,  6,  6, 10,  6],
  [ 4,  8,  4,  4,  8,  4,  4,  8,  4],
  [ 2,  6,  2,  2,  6,  2,  2,  6,  2],
  [ 0,  4,  0,  0,  4,  0,  0,  4,  0],
  [-2,  2, -2, -2,  2, -2, -2,  2, -2]
];

const PST_CANNON = [
  [10, 10, 10, 15, 15, 15, 10, 10, 10],
  [ 8,  8,  8, 12, 12, 12,  8,  8,  8],
  [ 6,  6,  6, 10, 10, 10,  6,  6,  6],
  [ 4,  4,  4,  8,  8,  8,  4,  4,  4],
  [ 0,  0,  0,  4,  4,  4,  0,  0,  0],
  [ 0,  0,  0,  0,  2,  0,  0,  0,  0],
  [ 0,  2,  0,  0,  0,  0,  0,  2,  0],
  [ 0,  4,  2,  0,  0,  0,  2,  4,  0],
  [ 0,  0,  0,  0,  0,  0,  0,  0,  0],
  [ 0,  0,  0,  0,  0,  0,  0,  0,  0]
];

const PST_SOLDIER = [
  [30, 40, 50, 60, 70, 60, 50, 40, 30],
  [25, 35, 45, 55, 60, 55, 45, 35, 25],
  [20, 30, 40, 45, 50, 45, 40, 30, 20],
  [15, 20, 25, 30, 35, 30, 25, 20, 15],
  [10, 15, 20, 25, 25, 25, 20, 15, 10],
  [ 0,  0,  0,  0,  0,  0,  0,  0,  0],
  [ 0,  0, -2,  0,  4,  0, -2,  0,  0],
  [ 0,  0,  0,  0,  0,  0,  0,  0,  0],
  [ 0,  0,  0,  0,  0,  0,  0,  0,  0],
  [ 0,  0,  0,  0,  0,  0,  0,  0,  0]
];

const INITIAL_NON_KING_COUNTS: Record<string, number> = {
  r: 2,
  h: 2,
  c: 2,
  e: 2,
  a: 2,
  p: 5
};

const PIECE_BASE_VALUES: Record<string, number> = {
  r: PIECES.r_r.val,
  h: PIECES.r_h.val,
  c: PIECES.r_c.val,
  e: PIECES.r_e.val,
  a: PIECES.r_a.val,
  p: PIECES.r_p.val
};

function computeExpectedHiddenValues(board: (string | null)[][]): { r: number; b: number } {
  const revealedRed: Record<string, number> = { r: 0, h: 0, c: 0, e: 0, a: 0, p: 0 };
  const revealedBlack: Record<string, number> = { r: 0, h: 0, c: 0, e: 0, a: 0, p: 0 };

  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const code = board[r][c];
      if (!code || isPieceHidden(code) || isVirtualRevealedPiece(code)) continue;
      const info = PIECES[code];
      if (!info || info.type === 'k' || !(info.type in INITIAL_NON_KING_COUNTS)) continue;
      if (info.color === 'r') revealedRed[info.type]++;
      else revealedBlack[info.type]++;
    }
  }

  const avgFor = (revealed: Record<string, number>): number => {
    let remainingCount = 0;
    let remainingValueSum = 0;
    for (const [type, total] of Object.entries(INITIAL_NON_KING_COUNTS)) {
      const rem = Math.max(0, total - (revealed[type] || 0));
      remainingCount += rem;
      remainingValueSum += rem * PIECE_BASE_VALUES[type];
    }
    return remainingCount > 0 ? Math.round(remainingValueSum / remainingCount) : 350;
  };

  return {
    r: avgFor(revealedRed),
    b: avgFor(revealedBlack)
  };
}

/**
 * Search-only fair move simulation for Jieqi lookahead.
 * Converts any moved unflipped piece ('r_u'/'b_u') into a virtual revealed placeholder ('r_x'/'b_x')
 * handled by getJieqiPseudoLegalMoves via a representative non-peeking movement profile,
 * so lookahead never peeks at hiddenBoard, never re-applies INITIAL_ROLE_BOARD at the destination,
 * and never paralyzes flipped pieces at depth >= 2.
 */
function simulateFairJieqiMove(board: (string | null)[][], move: Move): (string | null)[][] {
  const nextBoard = cloneBoardMatrix(board);
  const moving = nextBoard[move.fromR][move.fromC];
  if (!moving) return nextBoard;

  if (isPieceHidden(moving)) {
    nextBoard[move.toR][move.toC] = moving.startsWith('r') ? 'r_x' : 'b_x';
  } else {
    nextBoard[move.toR][move.toC] = moving;
  }
  nextBoard[move.fromR][move.fromC] = null;
  return nextBoard;
}

export function evaluateJieqiBoard(board: (string | null)[][]): number {
  const expected = computeExpectedHiddenValues(board);
  let redScore = 0;
  let blackScore = 0;

  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const pieceCode = board[r][c];
      if (!pieceCode) continue;

      if (isPieceHidden(pieceCode)) {
        const isRed = pieceCode === 'r_u';
        const role = INITIAL_ROLE_BOARD[r][c] || 'p';
        let roleBonus = 0;
        if (role === 'r') roleBonus = 120;
        else if (role === 'c') roleBonus = 80;
        else if (role === 'h') roleBonus = 60;
        else if (role === 'p') roleBonus = 30;

        const val = (isRed ? expected.r : expected.b) + roleBonus;
        if (isRed) redScore += val;
        else blackScore += val;
      } else if (isVirtualRevealedPiece(pieceCode)) {
        const isRed = pieceCode === 'r_x';
        const advancementBonus = isRed ? (9 - r) * 6 : r * 6;
        const val = (isRed ? expected.r : expected.b) + 65 + advancementBonus;
        if (isRed) redScore += val;
        else blackScore += val;
      } else {
        const piece = PIECES[pieceCode];
        if (!piece) continue;

        const isRed = piece.color === 'r';
        let val = piece.val;

        const pstR = isRed ? r : 9 - r;
        switch (piece.type) {
          case 'r':
            val += PST_CHARIOT[pstR][c] * 2;
            break;
          case 'h':
            val += PST_HORSE[pstR][c] * 2;
            break;
          case 'c':
            val += PST_CANNON[pstR][c] * 2;
            break;
          case 'p':
            val += PST_SOLDIER[pstR][c] * 2;
            break;
        }

        if (isRed) redScore += val;
        else blackScore += val;
      }
    }
  }

  return redScore - blackScore;
}

interface JieqiSearchContext {
  startTime: number;
  timeLimitMs: number;
  nodesEvaluated: number;
  isAborted: boolean;
}

function orderJieqiMoves(board: (string | null)[][], moves: Move[]): Move[] {
  return [...moves].sort((a, b) => {
    const scoreOf = (m: Move) => {
      let s = 0;
      const cap = m.captured ?? board[m.toR][m.toC];
      if (cap) {
        s += isPieceHidden(cap) ? 450 : (PIECES[cap]?.val ?? 400);
      }
      const moving = board[m.fromR][m.fromC];
      if (moving && isPieceHidden(moving)) {
        s += 40;
      }
      return s;
    };
    return scoreOf(b) - scoreOf(a);
  });
}

function jieqiMinimax(
  board: (string | null)[][],
  depth: number,
  alpha: number,
  beta: number,
  isMaximizing: boolean,
  ctx: JieqiSearchContext
): number {
  if (ctx.isAborted) {
    return isMaximizing ? alpha : beta;
  }

  ctx.nodesEvaluated++;
  if ((ctx.nodesEvaluated & 511) === 0 && Date.now() - ctx.startTime >= ctx.timeLimitMs) {
    ctx.isAborted = true;
    return isMaximizing ? alpha : beta;
  }

  if (depth <= 0) {
    return evaluateJieqiBoard(board);
  }

  const turn: PieceColor = isMaximizing ? 'r' : 'b';
  const legalMoves = getAllJieqiLegalMoves(board, turn);

  if (legalMoves.length === 0) {
    return isMaximizing ? -20000 - depth : 20000 + depth;
  }

  const ordered = orderJieqiMoves(board, legalMoves);

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (const move of ordered) {
      const nextBoard = simulateFairJieqiMove(board, move);
      const evalScore = jieqiMinimax(nextBoard, depth - 1, alpha, beta, false, ctx);
      if (ctx.isAborted) return maxEval;
      if (evalScore > maxEval) maxEval = evalScore;
      alpha = Math.max(alpha, evalScore);
      if (beta <= alpha) break;
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (const move of ordered) {
      const nextBoard = simulateFairJieqiMove(board, move);
      const evalScore = jieqiMinimax(nextBoard, depth - 1, alpha, beta, true, ctx);
      if (ctx.isAborted) return minEval;
      if (evalScore < minEval) minEval = evalScore;
      beta = Math.min(beta, evalScore);
      if (beta <= alpha) break;
    }
    return minEval;
  }
}

/**
 * Fair Jieqi AI search operating strictly on the public visible board
 * (never peeks at hiddenBoard) with iterative deepening and a strict time budget.
 */
export function findBestJieqiMove(
  board: (string | null)[][],
  color: PieceColor,
  difficulty: BotDifficulty = 'medium',
  timeLimitMs: number = 2000
): Move | null {
  const legalMoves = getAllJieqiLegalMoves(board, color);
  if (legalMoves.length === 0) return null;

  if (difficulty === 'easy') {
    if (Math.random() < 0.35) {
      return legalMoves[Math.floor(Math.random() * legalMoves.length)];
    }
    const captureMoves = legalMoves.filter((m) => m.captured !== null);
    if (captureMoves.length > 0) {
      return captureMoves[Math.floor(Math.random() * captureMoves.length)];
    }
    return legalMoves[Math.floor(Math.random() * legalMoves.length)];
  }

  const maxDepth = difficulty === 'master' ? 3 : difficulty === 'hard' ? 2 : 1;
  const isMaximizing = color === 'r';
  const ctx: JieqiSearchContext = {
    startTime: Date.now(),
    timeLimitMs,
    nodesEvaluated: 0,
    isAborted: false
  };

  const orderedBase = orderJieqiMoves(board, legalMoves);
  let globalBestMove: Move = orderedBase[0];

  for (let currentDepth = 1; currentDepth <= maxDepth; currentDepth++) {
    const candidates = [
      globalBestMove,
      ...orderedBase.filter(
        (m) =>
          m.fromR !== globalBestMove.fromR ||
          m.fromC !== globalBestMove.fromC ||
          m.toR !== globalBestMove.toR ||
          m.toC !== globalBestMove.toC
      )
    ];

    let iterBestMove = candidates[0];
    let iterBestScore = isMaximizing ? -Infinity : Infinity;
    let alpha = -Infinity;
    let beta = Infinity;
    let completed = true;

    for (const move of candidates) {
      const nextBoard = simulateFairJieqiMove(board, move);
      const score = jieqiMinimax(nextBoard, currentDepth - 1, alpha, beta, !isMaximizing, ctx);

      if (ctx.isAborted) {
        completed = false;
        break;
      }

      if (isMaximizing) {
        if (score > iterBestScore) {
          iterBestScore = score;
          iterBestMove = move;
        }
        alpha = Math.max(alpha, score);
      } else {
        if (score < iterBestScore) {
          iterBestScore = score;
          iterBestMove = move;
        }
        beta = Math.min(beta, score);
      }

      if (beta <= alpha) break;
    }

    if (completed) {
      globalBestMove = iterBestMove;
      if (Math.abs(iterBestScore) >= 19000) break;
    } else {
      break;
    }

    if (Date.now() - ctx.startTime >= timeLimitMs * 0.65) {
      break;
    }
  }

  return globalBestMove;
}
