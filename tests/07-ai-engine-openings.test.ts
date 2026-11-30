import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  INITIAL_BOARD,
  boardToFen,
  type Move,
  type PieceColor
} from '../lib/xiangqi-types';
import {
  getAllLegalMoves,
  getLegalMoves,
  isKingInCheck,
  simulateMove
} from '../lib/xiangqi-rules';
import {
  clearTranspositionTable,
  findBestMoveEngine
} from '../lib/xiangqi-engine';
import {
  createInitialJieqiVisibleBoard,
  getAllJieqiLegalMoves
} from '../lib/jieqi-rules';
import { findBestJieqiMove } from '../lib/jieqi-engine';
import {
  OPENING_BOOK,
  OPENING_CATALOG,
  getOpeningBookMove
} from '../lib/xiangqi-openings';
import { makeBoard } from './helpers/room-harness';

function parseFenKey(fenKey: string): {
  board: (string | null)[][];
  turn: PieceColor;
  rankWidths: number[];
} {
  const parts = fenKey.trim().split(' ');
  assert.equal(parts.length, 2, `FEN key "${fenKey}" must have "<ranks> <turn>" format`);
  const [ranksStr, turnStr] = parts;
  assert.ok(turnStr === 'r' || turnStr === 'b', `FEN turn "${turnStr}" must be 'r' or 'b'`);

  const ranks = ranksStr.split('/');
  assert.equal(ranks.length, 10, `FEN "${fenKey}" must have 10 ranks`);

  const charToPiece: Record<string, string> = {
    K: 'r_k', A: 'r_a', E: 'r_e', H: 'r_h', R: 'r_r', C: 'r_c', P: 'r_p',
    k: 'b_k', a: 'b_a', e: 'b_e', h: 'b_h', r: 'b_r', c: 'b_c', p: 'b_p'
  };

  const board: (string | null)[][] = [];
  const rankWidths: number[] = [];

  for (let r = 0; r < 10; r++) {
    const row: (string | null)[] = [];
    for (const ch of ranks[r]) {
      if (ch >= '1' && ch <= '9') {
        const empties = Number(ch);
        for (let k = 0; k < empties; k++) row.push(null);
      } else {
        const piece = charToPiece[ch];
        assert.ok(piece, `Unknown FEN piece char "${ch}" in "${fenKey}" rank ${r}`);
        row.push(piece);
      }
    }
    rankWidths.push(row.length);
    board.push(row);
  }

  return { board, turn: turnStr, rankWidths };
}

function isMoveInList(move: Move, legalMoves: Move[]): boolean {
  return legalMoves.some(
    (m) =>
      m.fromR === move.fromR &&
      m.fromC === move.fromC &&
      m.toR === move.toR &&
      m.toC === move.toC
  );
}

describe('Suite 07: AI Engine TT, Timeout Abort Safety, Fair Jieqi AI & Opening Book Integrity', () => {
  test('T1.1 (P-10): minimizing-node TT bounds preserve exact tactical winning moves for Black and Red on cold and warm TT', () => {
    // Black (minimizing side) has an immediate Double-Chariot checkmate: b_r at (9,0) -> (9,3) or (9,0)->(9,4)
    // Setup: Red King at (9,4), Black Chariot at (8,1) blocks rank 8, Black Chariot at (5,0) mates on (9,0)?
    // Simpler exact mate-in-1 for Black: Red King at (9,4), Black Chariot at (8,1), Black Chariot at (9,0) is already check!
    // Put Black Chariot at (7,0) -> (9,0) delivers immediate checkmate while (8,1) covers rank 8!
    const blackMateIn1 = makeBoard([
      [9, 4, 'r_k'],
      [0, 3, 'b_k'],
      [8, 1, 'b_r'],
      [7, 0, 'b_r'],
      [5, 7, 'r_r']
    ]);

    clearTranspositionTable();
    const coldBlack = findBestMoveEngine(blackMateIn1, 'b', 'hard', 20, 2000);
    assert.ok(coldBlack, 'Cold hard search for Black must return a move');
    assert.equal(coldBlack.move.fromR, 7);
    assert.equal(coldBlack.move.fromC, 0);
    assert.equal(coldBlack.move.toR, 9);
    assert.equal(coldBlack.move.toC, 0);
    assert.ok(coldBlack.score < -50000, `Expected decisive negative mate score for Black, got ${coldBlack.score}`);

    // Second call probes populated TT (minimizing node bounds must stay consistent, never inverted)
    const warmBlack = findBestMoveEngine(blackMateIn1, 'b', 'hard', 20, 2000);
    assert.ok(warmBlack, 'Warm hard search for Black must return a move');
    assert.equal(warmBlack.move.toR, 9);
    assert.equal(warmBlack.move.toC, 0);
    assert.ok(warmBlack.score < -50000, `Warm TT score for Black must stay decisive, got ${warmBlack.score}`);

    // Mirror tactical check for Red (maximizing side): Red Chariot at (2,0) -> (0,0) mates Black King at (0,4)
    const redMateIn1 = makeBoard([
      [0, 4, 'b_k'],
      [9, 3, 'r_k'],
      [1, 1, 'r_r'],
      [2, 0, 'r_r'],
      [4, 7, 'b_r']
    ]);

    clearTranspositionTable();
    const coldRed = findBestMoveEngine(redMateIn1, 'r', 'hard', 20, 2000);
    assert.ok(coldRed);
    assert.equal(coldRed.move.toR, 0);
    assert.equal(coldRed.move.toC, 0);
    assert.ok(coldRed.score > 50000, `Expected decisive positive mate score for Red, got ${coldRed.score}`);

    const warmRed = findBestMoveEngine(redMateIn1, 'r', 'hard', 20, 2000);
    assert.ok(warmRed);
    assert.equal(warmRed.move.toR, 0);
    assert.equal(warmRed.move.toC, 0);
    assert.ok(warmRed.score > 50000);

    // Non-mate tactical position: Black must capture an undefended Red Chariot rather than blundering
    const blackFreeCapture = makeBoard([
      [9, 4, 'r_k'],
      [0, 5, 'b_k'],
      [4, 2, 'b_r'],
      [4, 7, 'r_r'],
      [6, 4, 'r_p'],
      [3, 4, 'b_p']
    ]);
    clearTranspositionTable();
    const capCold = findBestMoveEngine(blackFreeCapture, 'b', 'hard', 20, 2000);
    const capWarm = findBestMoveEngine(blackFreeCapture, 'b', 'hard', 20, 2000);
    assert.ok(capCold && capWarm);
    assert.deepEqual(
      { toR: capCold.move.toR, toC: capCold.move.toC },
      { toR: 4, toC: 7 },
      'Black cold search must capture undefended Red Chariot'
    );
    assert.deepEqual(
      { toR: capWarm.move.toR, toC: capWarm.move.toC },
      { toR: 4, toC: 7 },
      'Black warm TT search must still capture undefended Red Chariot'
    );
  });

  test('T1.2 (P-10): aborted medium, hard, and master searches always return legal moves with finite scores and never corrupt TT', () => {
    const midgameBoard = INITIAL_BOARD.map((row) => [...row]);
    // Advance two opening plies so the position is non-trivial
    midgameBoard[7][4] = midgameBoard[7][7];
    midgameBoard[7][7] = null;
    midgameBoard[2][6] = midgameBoard[0][7];
    midgameBoard[0][7] = null;

    const difficulties = ['medium', 'hard', 'master'] as const;
    const budgets = [0, 2];

    for (const difficulty of difficulties) {
      for (const color of ['r', 'b'] as const) {
        const legalMoves = getAllLegalMoves(midgameBoard, color);
        for (const budget of budgets) {
          const res = findBestMoveEngine(midgameBoard, color, difficulty, 20, budget);
          assert.ok(res, `${difficulty}/${color} with budget ${budget}ms must return a move`);
          assert.equal(
            isMoveInList(res.move, legalMoves),
            true,
            `${difficulty}/${color} aborted move must be strictly legal`
          );
          assert.equal(
            Number.isFinite(res.score),
            true,
            `${difficulty}/${color} aborted score must be finite, got ${res.score}`
          );
          const nextBoard = simulateMove(midgameBoard, res.move);
          assert.equal(
            isKingInCheck(nextBoard, color),
            false,
            `${difficulty}/${color} aborted move must not leave own General in check`
          );
        }
      }
    }

    // Verify aborted 'hard' search does NOT poison TT for a subsequent full search on the same position.
    // Unique mate-in-1: (2,0)->(0,0) mates b_k at (0,3) (r_k 9,4 blocks col 4, r_p 1,2 guards 1,3, b_p 5,8 prevents stalemate tie).
    const tacticalBoard = makeBoard([
      [0, 3, 'b_k'],
      [9, 4, 'r_k'],
      [1, 2, 'r_p'],
      [2, 0, 'r_r'],
      [5, 8, 'b_p']
    ]);
    clearTranspositionTable();
    const abortedRes = findBestMoveEngine(tacticalBoard, 'r', 'hard', 20, 0);
    assert.ok(abortedRes && Number.isFinite(abortedRes.score));

    const fullRes = findBestMoveEngine(tacticalBoard, 'r', 'hard', 20, 1500);
    assert.ok(fullRes);
    assert.equal(fullRes.move.fromR, 2);
    assert.equal(fullRes.move.fromC, 0);
    assert.equal(fullRes.move.toR, 0);
    assert.equal(fullRes.move.toC, 0);
    const afterFull = simulateMove(tacticalBoard, fullRes.move);
    assert.equal(isKingInCheck(afterFull, 'b'), true);
    assert.equal(getAllLegalMoves(afterFull, 'b').length, 0);
    assert.ok(fullRes.score > 50000, 'Full search after aborted search must not read poisoned TT entry');
  });

  test('T1.3 (P-12): fair Jieqi AI operates strictly on public visible board without hiddenBoard and obeys time budget', () => {
    // Signature takes only (board, color, difficulty, timeLimitMs) - never hiddenBoard
    const initialVisible = createInitialJieqiVisibleBoard();
    const legalRed = getAllJieqiLegalMoves(initialVisible, 'r');

    for (const difficulty of ['easy', 'medium', 'hard', 'master'] as const) {
      const startedAt = Date.now();
      const move = findBestJieqiMove(initialVisible, 'r', difficulty, 150);
      const elapsed = Date.now() - startedAt;
      assert.ok(move, `Jieqi AI (${difficulty}) must return a move on initial visible board`);
      assert.equal(
        isMoveInList(move, legalRed),
        true,
        `Jieqi AI (${difficulty}) must return a strictly legal Jieqi move`
      );
      assert.ok(elapsed < 1000, `Jieqi AI (${difficulty}) exceeded time budget sanity cap (${elapsed}ms)`);
    }

    // Immediate abort budget (1ms) still returns a legal move without throwing
    const quickMove = findBestJieqiMove(initialVisible, 'b', 'master', 1);
    assert.ok(quickMove);
    assert.equal(isMoveInList(quickMove, getAllJieqiLegalMoves(initialVisible, 'b')), true);

    // Tactical Jieqi board: Black's revealed Chariot at (4,1) can capture undefended revealed Red Chariot at (4,7)
    const jieqiTactical = makeBoard([
      [9, 4, 'r_k'],
      [0, 5, 'b_k'],
      [4, 1, 'b_r'],
      [4, 7, 'r_r'],
      [9, 0, 'r_u'],
      [0, 0, 'b_u']
    ]);
    const capMove = findBestJieqiMove(jieqiTactical, 'b', 'hard', 1500);
    assert.ok(capMove);
    assert.equal(capMove.fromR, 4);
    assert.equal(capMove.fromC, 1);
    assert.equal(capMove.toR, 4);
    assert.equal(capMove.toC, 7);
  });

  test('T1.4 (P-12): every OPENING_BOOK FEN key has 10 ranks of width 9 and round-trips boardToFen() verbatim', () => {
    const fenKeys = Object.keys(OPENING_BOOK);
    assert.ok(fenKeys.length >= 10, `Expected rich OPENING_BOOK, found ${fenKeys.length} keys`);

    for (const fenKey of fenKeys) {
      const { board, turn, rankWidths } = parseFenKey(fenKey);
      for (let r = 0; r < 10; r++) {
        assert.equal(
          rankWidths[r],
          9,
          `FEN "${fenKey}" rank ${r} must sum to 9 squares, got ${rankWidths[r]}`
        );
      }
      assert.equal(
        boardToFen(board, turn),
        fenKey,
        `FEN "${fenKey}" must match canonical boardToFen() output`
      );
    }
  });

  test('T1.5 (P-12): every BookMove in OPENING_BOOK is legal under getLegalMoves with zero self-captures', () => {
    let totalBookMoves = 0;

    for (const [fenKey, candidates] of Object.entries(OPENING_BOOK)) {
      const { board, turn } = parseFenKey(fenKey);
      assert.ok(candidates.length > 0, `OPENING_BOOK["${fenKey}"] must have at least 1 candidate`);

      for (const candidate of candidates) {
        totalBookMoves += 1;
        assert.ok(
          OPENING_CATALOG[candidate.openingId],
          `Unknown openingId "${candidate.openingId}" in "${fenKey}"`
        );

        const movingPiece = board[candidate.fromR]?.[candidate.fromC];
        assert.ok(
          movingPiece && movingPiece.startsWith(`${turn}_`),
          `BookMove ${candidate.moveVn} (${candidate.fromR},${candidate.fromC})->(${candidate.toR},${candidate.toC}) in "${fenKey}" must move a ${turn} piece, found "${movingPiece}"`
        );

        const targetPiece = board[candidate.toR]?.[candidate.toC];
        assert.equal(
          Boolean(targetPiece && targetPiece.startsWith(`${turn}_`)),
          false,
          `BookMove ${candidate.moveVn} in "${fenKey}" self-captures friendly piece "${targetPiece}"`
        );

        const legal = getLegalMoves(board, candidate.fromR, candidate.fromC);
        assert.equal(
          legal.some((m) => m.toR === candidate.toR && m.toC === candidate.toC),
          true,
          `BookMove ${candidate.moveVn} (${candidate.fromR},${candidate.fromC})->(${candidate.toR},${candidate.toC}) is illegal in "${fenKey}"`
        );
      }
    }

    assert.ok(totalBookMoves >= 30, `Expected at least 30 verified book moves, got ${totalBookMoves}`);
  });

  test('T1.6 (P-12): getOpeningBookMove runtime getLegalMoves filter rejects invalid/self-capturing candidates', () => {
    const syntheticBoard = makeBoard([
      [9, 4, 'r_k'],
      [0, 5, 'b_k'],
      [9, 0, 'r_r'],
      [9, 1, 'r_h']
    ]);
    const syntheticFen = boardToFen(syntheticBoard, 'r');

    try {
      // Case 1: only an illegal self-capturing move (r_r at 9,0 capturing friendly r_h at 9,1)
      OPENING_BOOK[syntheticFen] = [
        {
          fromR: 9,
          fromC: 0,
          toR: 9,
          toC: 1,
          weight: 100,
          openingId: 'trung-phao',
          openingName: 'Synthetic Illegal',
          moveVn: 'Xe 9 bình 8'
        }
      ];
      assert.equal(getOpeningBookMove(syntheticBoard, 'r', 'master', 0), null);

      // Case 2: heavily weighted illegal move + legal move -> must always pick the legal move
      OPENING_BOOK[syntheticFen] = [
        {
          fromR: 9,
          fromC: 0,
          toR: 9,
          toC: 1,
          weight: 10000,
          openingId: 'trung-phao',
          openingName: 'Synthetic Illegal',
          moveVn: 'Xe 9 bình 8'
        },
        {
          fromR: 9,
          fromC: 0,
          toR: 8,
          toC: 0,
          weight: 1,
          openingId: 'trung-phao',
          openingName: 'Synthetic Legal',
          moveVn: 'Xe 9 tiến 1'
        }
      ];

      for (let i = 0; i < 10; i++) {
        const res = getOpeningBookMove(syntheticBoard, 'r', 'master', 0);
        assert.ok(res, 'Expected legal fallback book move');
        assert.deepEqual(res.move, { fromR: 9, fromC: 0, toR: 8, toC: 0, captured: null });
      }
    } finally {
      delete OPENING_BOOK[syntheticFen];
    }
  });
});
