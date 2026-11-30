import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  INITIAL_BOARD,
  type Move,
  type MoveRecord,
  type PieceColor
} from '../lib/xiangqi-types';
import {
  detectPerpetualCheck,
  formatNotation,
  getAllLegalMoves,
  isKingInCheck,
  simulateMove
} from '../lib/xiangqi-rules';
import {
  createInitialJieqiVisibleBoard,
  executeJieqiMove,
  formatJieqiNotation,
  getJieqiLegalMoves,
  isJieqiKingInCheck,
  isPieceHidden
} from '../lib/jieqi-rules';
import {
  replaySavedGame,
  serializeMovesCompact,
  type ReplayCapturedPieceRecord
} from '../lib/game-serialization';
import { makeBoard, moveTargets } from './helpers/room-harness';

function cloneBoard(b: (string | null)[][]): (string | null)[][] {
  return b.map((row) => [...row]);
}

function buildDeterministicJieqiHiddenBoard(): (string | null)[][] {
  const hidden: (string | null)[][] = Array.from({ length: 10 }, () => Array(9).fill(null));
  // Deterministic 15 Black hidden pieces
  const blackEntries: Array<[number, number, string]> = [
    [0, 0, 'b_r'], [0, 1, 'b_h'], [0, 2, 'b_e'], [0, 3, 'b_a'],
    [0, 5, 'b_a'], [0, 6, 'b_e'], [0, 7, 'b_h'], [0, 8, 'b_r'],
    [2, 1, 'b_c'], [2, 7, 'b_c'],
    [3, 0, 'b_p'], [3, 2, 'b_p'], [3, 4, 'b_p'], [3, 6, 'b_p'], [3, 8, 'b_p']
  ];
  for (const [r, c, code] of blackEntries) hidden[r][c] = code;

  // Deterministic 15 Red hidden pieces (deliberately swapped roles to verify exact hiddenBoard tracking)
  const redEntries: Array<[number, number, string]> = [
    [9, 0, 'r_c'], [9, 1, 'r_r'], [9, 2, 'r_a'], [9, 3, 'r_e'],
    [9, 5, 'r_h'], [9, 6, 'r_p'], [9, 7, 'r_e'], [9, 8, 'r_a'],
    [7, 1, 'r_r'], [7, 7, 'r_h'],
    [6, 0, 'r_p'], [6, 2, 'r_c'], [6, 4, 'r_p'], [6, 6, 'r_p'], [6, 8, 'r_p']
  ];
  for (const [r, c, code] of redEntries) hidden[r][c] = code;

  return hidden;
}

describe('Suite 08: Jieqi Undo, Compact Cloud Save/Resume & Cross-Feature Edge Cases', () => {
  test('T1.1 (P-13): compact 8-tuple serializeMovesCompact keeps 100-ply and 200-ply games well under 20,000-byte Firestore cap', () => {
    let curBoard = cloneBoard(INITIAL_BOARD);
    let turn: PieceColor = 'r';
    const history: MoveRecord[] = [];

    // Generate 200 strictly legal plies by alternating legal moves (oscillating safe Chariot/Horse moves after opening)
    const openingScript: Move[] = [
      { fromR: 7, fromC: 7, toR: 7, toC: 4 },
      { fromR: 0, fromC: 7, toR: 2, toC: 6 },
      { fromR: 9, fromC: 7, toR: 7, toC: 6 },
      { fromR: 0, fromC: 8, toR: 0, toC: 7 },
      { fromR: 9, fromC: 8, toR: 9, toC: 7 },
      { fromR: 2, fromC: 1, toR: 2, toC: 4 }
    ];

    const loopMoves: Move[] = [
      { fromR: 9, fromC: 0, toR: 8, toC: 0 },
      { fromR: 0, fromC: 0, toR: 1, toC: 0 },
      { fromR: 8, fromC: 0, toR: 9, toC: 0 },
      { fromR: 1, fromC: 0, toR: 0, toC: 0 }
    ];

    for (let ply = 0; ply < 200; ply++) {
      const m =
        ply < openingScript.length
          ? openingScript[ply]
          : loopMoves[(ply - openingScript.length) % loopMoves.length];
      const movingPiece = curBoard[m.fromR][m.fromC];
      const captured = curBoard[m.toR][m.toC];
      const nextBoard = simulateMove(curBoard, m);
      const nextTurn: PieceColor = turn === 'r' ? 'b' : 'r';
      const inCheck = isKingInCheck(nextBoard, nextTurn);
      const notation = formatNotation(curBoard, m, inCheck);

      history.push({
        move: m,
        piece: movingPiece ?? undefined,
        captured,
        notation,
        boardAfter: cloneBoard(nextBoard)
      });

      curBoard = nextBoard;
      turn = nextTurn;
    }

    const bytes100 = Buffer.byteLength(serializeMovesCompact(history.slice(0, 100)), 'utf8');
    const bytes200 = Buffer.byteLength(serializeMovesCompact(history), 'utf8');

    assert.ok(bytes100 < 5000, `100-ply compact movesJson should be < 5KB, got ${bytes100} bytes`);
    assert.ok(bytes200 < 10000, `200-ply compact movesJson should be < 10KB (cap 20KB), got ${bytes200} bytes`);
  });

  test('T1.2 (P-13): Standard replaySavedGame round-trip reconstructs boardAfter, check notation, captures, and isolated undoSnapshots', () => {
    const moves: Move[] = [
      { fromR: 7, fromC: 7, toR: 7, toC: 4 }, // Red Cannon to center
      { fromR: 2, fromC: 7, toR: 2, toC: 4 }, // Black Cannon to center (becomes screen on file 4)
      { fromR: 7, fromC: 4, toR: 3, toC: 4 }, // Red Cannon captures Black central Pawn -> Check via Black Cannon at (2,4)!
      { fromR: 0, fromC: 3, toR: 1, toC: 4 }  // Black Advisor blocks check
    ];

    let curBoard = cloneBoard(INITIAL_BOARD);
    let turn: PieceColor = 'r';
    const liveHistory: MoveRecord[] = [];

    for (const m of moves) {
      const piece = curBoard[m.fromR][m.fromC];
      const captured = curBoard[m.toR][m.toC];
      const nextBoard = simulateMove(curBoard, m);
      const nextTurn: PieceColor = turn === 'r' ? 'b' : 'r';
      const inCheck = isKingInCheck(nextBoard, nextTurn);
      const notation = formatNotation(curBoard, m, inCheck);
      liveHistory.push({
        move: m,
        piece: piece ?? undefined,
        captured,
        notation,
        boardAfter: cloneBoard(nextBoard)
      });
      curBoard = nextBoard;
      turn = nextTurn;
    }

    const compact = serializeMovesCompact(liveHistory);
    const replayed = replaySavedGame(compact, 'standard');

    assert.deepEqual(replayed.board, curBoard);
    assert.equal(replayed.turn, 'r');
    assert.equal(replayed.moveHistory.length, 4);
    assert.equal(replayed.undoSnapshots.length, 5);
    assert.deepEqual(replayed.undoSnapshots[0].board, INITIAL_BOARD);
    assert.equal(replayed.undoSnapshots[0].capturedRecords.length, 0);

    // Ply 3 (index 2) was the Cannon capture delivering Check
    assert.equal(replayed.moveHistory[2].captured, 'b_p');
    assert.equal(replayed.moveHistory[2].notation.isCheck, true);
    assert.ok(replayed.moveHistory[2].notation.vn.endsWith('+'));
    assert.equal(replayed.capturedRecords.length, 1);
    assert.equal(replayed.capturedRecords[0].actualCode, 'b_p');
    assert.equal(replayed.capturedRecords[0].capturedBy, 'r');
    assert.equal(replayed.capturedRecords[0].wasHidden, false);

    // Every ply's boardAfter matches live history and undoSnapshots[k+1]
    for (let i = 0; i < liveHistory.length; i++) {
      assert.deepEqual(replayed.moveHistory[i].boardAfter, liveHistory[i].boardAfter);
      assert.deepEqual(replayed.undoSnapshots[i + 1].board, liveHistory[i].boardAfter);
    }

    // Mutating returned board must not mutate undoSnapshots (clone isolation)
    replayed.board[0][0] = null;
    assert.equal(replayed.undoSnapshots[4].board[0][0], 'b_r');
  });

  test('T1.3 (P-13): Jieqi replaySavedGame reconstructs ply-0 hiddenBoard byte-for-byte and supports full Undo without vanishing pieces', () => {
    const initialVisible = createInitialJieqiVisibleBoard();
    const initialHidden = buildDeterministicJieqiHiddenBoard();

    let curBoard = cloneBoard(initialVisible);
    let curHidden = cloneBoard(initialHidden);
    let turn: PieceColor = 'r';

    const liveHistory: MoveRecord[] = [];
    const liveCaptures: ReplayCapturedPieceRecord[] = [];
    const liveSnapshots: Array<{
      board: (string | null)[][];
      hiddenBoard: (string | null)[][];
      capturedCount: number;
    }> = [
      { board: cloneBoard(curBoard), hiddenBoard: cloneBoard(curHidden), capturedCount: 0 }
    ];

    // 6-ply Jieqi script along open file 1 covering all 4 Jieqi mechanics:
    // Ply 1 (Red): hidden Cannon (7,1)->(5,1) flips to r_r (Chariot)
    // Ply 2 (Black): hidden Chariot (0,0)->(1,0) flips to b_r (Chariot)
    // Ply 3 (Red): revealed Chariot (5,1)->(2,1) captures unflipped Black Cannon b_u (actual b_c, wasHidden: true)
    // Ply 4 (Black): hidden Cannon (2,7)->(2,4) flips to b_c
    // Ply 5 (Red): revealed Chariot (2,1)->(2,0) slides onto file 0
    // Ply 6 (Black): revealed Chariot (1,0)->(2,0) captures REVEALED Red Chariot r_r (wasHidden: false)
    const jieqiMoves: Move[] = [
      { fromR: 7, fromC: 1, toR: 5, toC: 1 },
      { fromR: 0, fromC: 0, toR: 1, toC: 0 },
      { fromR: 5, fromC: 1, toR: 2, toC: 1 },
      { fromR: 2, fromC: 7, toR: 2, toC: 4 },
      { fromR: 2, fromC: 1, toR: 2, toC: 0 },
      { fromR: 1, fromC: 0, toR: 2, toC: 0 }
    ];

    for (let i = 0; i < jieqiMoves.length; i++) {
      const m = jieqiMoves[i];
      const legal = getJieqiLegalMoves(curBoard, m.fromR, m.fromC);
      assert.equal(
        legal.some((lm) => lm.toR === m.toR && lm.toC === m.toC),
        true,
        `Jieqi script ply ${i + 1} (${m.fromR},${m.fromC})->(${m.toR},${m.toC}) must be legal`
      );

      const boardBefore = cloneBoard(curBoard);
      const movingPiece = curBoard[m.fromR][m.fromC];
      const targetPiece = curBoard[m.toR][m.toC];
      const res = executeJieqiMove(curBoard, curHidden, m);

      curBoard = res.newBoard;
      curHidden = res.newHiddenBoard;
      const nextTurn: PieceColor = turn === 'r' ? 'b' : 'r';
      const inCheck = isJieqiKingInCheck(curBoard, nextTurn);
      const notation = formatJieqiNotation(boardBefore, m, res.revealedPiece, inCheck);

      if (targetPiece) {
        liveCaptures.push({
          id: `live_${i}`,
          actualCode: res.capturedActual || targetPiece,
          capturedBy: turn,
          wasHidden: isPieceHidden(targetPiece)
        });
      }

      liveHistory.push({
        move: m,
        piece: movingPiece ?? undefined,
        captured: targetPiece,
        revealedPiece: res.revealedPiece,
        capturedActual: res.capturedActual,
        notation,
        boardAfter: cloneBoard(curBoard)
      });

      liveSnapshots.push({
        board: cloneBoard(curBoard),
        hiddenBoard: cloneBoard(curHidden),
        capturedCount: liveCaptures.length
      });

      turn = nextTurn;
    }

    const compact = serializeMovesCompact(liveHistory);
    // Pass ONLY the end-of-game hiddenBoard (matching what Firestore SavedGameData stores)
    const replayed = replaySavedGame(compact, 'jieqi', curHidden);

    assert.deepEqual(replayed.board, curBoard, 'Final Jieqi board must match');
    assert.deepEqual(replayed.hiddenBoard, curHidden, 'Final Jieqi hiddenBoard must match');
    assert.equal(replayed.turn, turn);
    assert.equal(replayed.undoSnapshots.length, liveSnapshots.length);

    // Crucial: ply-0 hiddenBoard must be reconstructed byte-for-byte identical to initialHidden!
    assert.deepEqual(
      replayed.undoSnapshots[0].hiddenBoard,
      initialHidden,
      'Ply-0 Jieqi hiddenBoard must reconstruct every flipped and captured-while-hidden piece'
    );
    assert.deepEqual(replayed.undoSnapshots[0].board, initialVisible);

    // Verify every single intermediate Undo snapshot restores exact board, hiddenBoard, and captures
    for (let k = 0; k < liveSnapshots.length; k++) {
      assert.deepEqual(
        replayed.undoSnapshots[k].board,
        liveSnapshots[k].board,
        `Undo snapshot ${k} visible board mismatch`
      );
      assert.deepEqual(
        replayed.undoSnapshots[k].hiddenBoard,
        liveSnapshots[k].hiddenBoard,
        `Undo snapshot ${k} hiddenBoard mismatch`
      );
      assert.equal(replayed.undoSnapshots[k].capturedRecords.length, liveSnapshots[k].capturedCount);
    }

    // Verify capturedRecords preserves both hidden (wasHidden: true) and revealed (wasHidden: false) captures
    assert.equal(replayed.capturedRecords.length, 2);
    assert.equal(replayed.capturedRecords[0].wasHidden, true);
    assert.equal(replayed.capturedRecords[0].actualCode, 'b_c');
    assert.equal(replayed.capturedRecords[1].wasHidden, false);
    assert.equal(replayed.capturedRecords[1].actualCode, 'r_r');
  });

  test('T1.4 (P-13): replaySavedGame maintains backwards compatibility with legacy MoveRecord[] movesJson', () => {
    const legacyRecords: Array<Omit<MoveRecord, 'boardAfter'>> = [
      {
        move: { fromR: 7, fromC: 7, toR: 7, toC: 4 },
        piece: 'r_c',
        captured: null,
        notation: { vn: 'Pháo 2 bình 5', vnShort: 'P2-5', cn: '炮二平五', alg: 'h2e2', isCheck: false, pieceNameVn: 'Pháo' }
      },
      {
        move: { fromR: 0, fromC: 7, toR: 2, toC: 6 },
        piece: 'b_h',
        captured: null,
        notation: { vn: 'Mã 8 tiến 7', vnShort: 'M8.7', cn: '馬8進7', alg: 'h9g7', isCheck: false, pieceNameVn: 'Mã' }
      }
    ];

    const replayed = replaySavedGame(JSON.stringify(legacyRecords), 'standard');
    assert.equal(replayed.moveHistory.length, 2);
    assert.equal(replayed.board[7][4], 'r_c');
    assert.equal(replayed.board[7][7], null);
    assert.equal(replayed.board[2][6], 'b_h');
    assert.equal(replayed.board[0][7], null);
    assert.ok(replayed.moveHistory[0].boardAfter);
    assert.ok(replayed.moveHistory[1].boardAfter);
    assert.equal(replayed.undoSnapshots.length, 3);
  });

  test('T1.5: replaySavedGame safely handles corrupted, truncated, or malformed movesJson without throwing', () => {
    const customFallback = makeBoard([
      [9, 4, 'r_k'],
      [0, 5, 'b_k'],
      [5, 4, 'r_r']
    ]);

    for (const badJson of ['', '{truncated', 'null', '42', '[["not-int"]]', '[{"move":null}]']) {
      let result: ReturnType<typeof replaySavedGame> | undefined;
      assert.doesNotThrow(() => {
        result = replaySavedGame(badJson, 'standard', null, customFallback);
      }, `Malformed movesJson "${badJson}" must not throw`);
      assert.ok(result);
      assert.deepEqual(result.board, customFallback);
      assert.equal(result.moveHistory.length, 0);
      assert.equal(result.undoSnapshots.length, 1);
    }
  });

  test('T1.6 (P-12, P-19, Appendix #14): Jieqi revealed Advisor/Elephant full-board rules, OOB safety, and perpetual check detection', () => {
    // Revealed Red Advisor outside palace & across river (3,2) can move diagonally in all 4 directions
    const advBoard = makeBoard([
      [9, 4, 'r_k'],
      [0, 5, 'b_k'],
      [3, 2, 'r_a']
    ]);
    assert.deepEqual(moveTargets(getJieqiLegalMoves(advBoard, 3, 2)), [
      '2,1', '2,3', '4,1', '4,3'
    ]);

    // Revealed Red Elephant at (5,2) CAN cross river to (3,0)/(3,4) in Vietnamese Cờ Úp, unless eye is blocked
    const eleBoardOpen = makeBoard([
      [9, 4, 'r_k'],
      [0, 5, 'b_k'],
      [5, 2, 'r_e']
    ]);
    assert.deepEqual(moveTargets(getJieqiLegalMoves(eleBoardOpen, 5, 2)), [
      '3,0', '3,4', '7,0', '7,4'
    ]);

    const eleBoardBlocked = makeBoard([
      [9, 4, 'r_k'],
      [0, 5, 'b_k'],
      [5, 2, 'r_e'],
      [4, 3, 'b_p']
    ]);
    assert.deepEqual(moveTargets(getJieqiLegalMoves(eleBoardBlocked, 5, 2)), [
      '3,0', '7,0', '7,4'
    ]);

    // OOB and empty-square safety in getJieqiLegalMoves
    for (const [r, c] of [[-1, 0], [10, 9], [5, 5]] as const) {
      assert.deepEqual(getJieqiLegalMoves(eleBoardOpen, r, c), []);
    }

    // Perpetual check detector: 2-fold => warning, 3-fold unilateral => loss
    let b = makeBoard([
      [0, 4, 'b_k'],
      [9, 3, 'r_k'],
      [2, 3, 'r_r']
    ]);
    const hist: MoveRecord[] = [];
    const step = (m: Move, color: PieceColor) => {
      const piece = b[m.fromR][m.fromC]!;
      const next = simulateMove(b, m);
      const opp: PieceColor = color === 'r' ? 'b' : 'r';
      const inCheck = isKingInCheck(next, opp);
      const notation = formatNotation(b, m, inCheck);
      const rec: MoveRecord = { move: m, piece, captured: null, notation, boardAfter: cloneBoard(next) };
      b = next;
      return rec;
    };

    // 1st check at (2,4) with b_k at (0,4)
    hist.push(step({ fromR: 2, fromC: 3, toR: 2, toC: 4 }, 'r'));
    hist.push(step({ fromR: 0, fromC: 4, toR: 0, toC: 5 }, 'b'));
    hist.push(step({ fromR: 2, fromC: 4, toR: 2, toC: 5 }, 'r'));
    hist.push(step({ fromR: 0, fromC: 5, toR: 0, toC: 4 }, 'b'));

    // 2nd identical check position -> warning
    const move2: Move = { fromR: 2, fromC: 5, toR: 2, toC: 4 };
    const board2 = simulateMove(b, move2);
    const res2 = detectPerpetualCheck(hist, move2, 'r_r', board2, true, 'r');
    assert.equal(res2.status, 'warning');
    assert.equal(res2.repeatCount, 2);

    hist.push(step(move2, 'r'));
    hist.push(step({ fromR: 0, fromC: 4, toR: 0, toC: 5 }, 'b'));
    hist.push(step({ fromR: 2, fromC: 4, toR: 2, toC: 5 }, 'r'));
    hist.push(step({ fromR: 0, fromC: 5, toR: 0, toC: 4 }, 'b'));

    // 3rd identical check position -> loss for checking side (Red)
    const move3: Move = { fromR: 2, fromC: 5, toR: 2, toC: 4 };
    const board3 = simulateMove(b, move3);
    assert.ok(getAllLegalMoves(board3, 'b').length > 0, 'Black still has escape squares (not checkmate)');
    const res3 = detectPerpetualCheck(hist, move3, 'r_r', board3, true, 'r');
    assert.equal(res3.status, 'loss');
    assert.equal(res3.repeatCount, 3);
  });
});
