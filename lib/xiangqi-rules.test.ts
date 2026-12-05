import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_BOARD,
  Move,
  MoveRecord,
  PieceColor,
  boardToFen
} from './xiangqi-types';
import {
  areGeneralsFacing,
  countConsecutiveChecksSamePieceAndPos,
  detectPerpetualCheck,
  findCannonScreenPiece,
  findGeneral,
  formatNotation,
  getAllLegalMoves,
  getLegalMoves,
  getPseudoMoves,
  isInsidePalace,
  isKingInCheck,
  isValidPos,
  simulateMove
} from './xiangqi-rules';

function emptyBoard(): (string | null)[][] {
  return Array.from({ length: 10 }, () => Array<string | null>(9).fill(null));
}

function destSet(moves: Move[]): Set<string> {
  return new Set(moves.map((m) => `${m.toR},${m.toC}`));
}

function applyPlay(
  board: (string | null)[][],
  history: MoveRecord[],
  move: Move,
  side: PieceColor
): { nextBoard: (string | null)[][]; record: MoveRecord; isCheck: boolean } {
  const piece = board[move.fromR][move.fromC]!;
  const captured = board[move.toR][move.toC];
  const nextBoard = simulateMove(board, move);
  const opp: PieceColor = side === 'r' ? 'b' : 'r';
  const isCheck = isKingInCheck(nextBoard, opp);
  const notation = formatNotation(board, move, isCheck);
  const record: MoveRecord = {
    move: { ...move, captured },
    piece,
    captured,
    notation,
    boardAfter: nextBoard
  };
  history.push(record);
  return { nextBoard, record, isCheck };
}

test('initial board setup has 10x9 geometry, 32 pieces, and 44 legal opening moves per side', () => {
  assert.equal(INITIAL_BOARD.length, 10);
  for (const row of INITIAL_BOARD) {
    assert.equal(row.length, 9);
  }

  let redCount = 0;
  let blackCount = 0;
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      const code = INITIAL_BOARD[r][c];
      if (code?.startsWith('r_')) redCount++;
      if (code?.startsWith('b_')) blackCount++;
    }
  }
  assert.equal(redCount, 16);
  assert.equal(blackCount, 16);
  assert.deepEqual(findGeneral(INITIAL_BOARD, 'r'), { r: 9, c: 4 });
  assert.deepEqual(findGeneral(INITIAL_BOARD, 'b'), { r: 0, c: 4 });
  assert.equal(areGeneralsFacing(INITIAL_BOARD), false);
  assert.equal(isKingInCheck(INITIAL_BOARD, 'r'), false);
  assert.equal(isKingInCheck(INITIAL_BOARD, 'b'), false);
  assert.equal(getAllLegalMoves(INITIAL_BOARD, 'r').length, 44);
  assert.equal(getAllLegalMoves(INITIAL_BOARD, 'b').length, 44);
});

test('board geometry helpers validate coordinates and palace bounds', () => {
  assert.equal(isValidPos(0, 0), true);
  assert.equal(isValidPos(9, 8), true);
  assert.equal(isValidPos(-1, 0), false);
  assert.equal(isValidPos(10, 0), false);
  assert.equal(isValidPos(0, -1), false);
  assert.equal(isValidPos(0, 9), false);

  assert.equal(isInsidePalace('r', 7, 3), true);
  assert.equal(isInsidePalace('r', 9, 5), true);
  assert.equal(isInsidePalace('r', 6, 4), false);
  assert.equal(isInsidePalace('r', 8, 2), false);
  assert.equal(isInsidePalace('r', 8, 6), false);

  assert.equal(isInsidePalace('b', 0, 3), true);
  assert.equal(isInsidePalace('b', 2, 5), true);
  assert.equal(isInsidePalace('b', 3, 4), false);
  assert.equal(isInsidePalace('b', 1, 2), false);
});

test('General moves orthogonally inside 3x3 palace and respects friendly blocks and captures', () => {
  const board = emptyBoard();
  board[0][3] = 'b_k';
  board[8][4] = 'r_k';
  board[8][3] = 'r_a';
  board[7][4] = 'b_p';

  assert.deepEqual(
    destSet(getPseudoMoves(board, 8, 4)),
    new Set(['7,4', '9,4', '8,5'])
  );

  // Corner of Black palace only has 2 orthogonal exits inside palace
  assert.deepEqual(
    destSet(getPseudoMoves(board, 0, 3)),
    new Set(['0,4', '1,3'])
  );
});

test('Advisor moves 1 step diagonally strictly within palace', () => {
  const board = emptyBoard();
  board[0][4] = 'b_k';
  board[9][4] = 'r_k';
  board[8][4] = 'r_a';
  board[9][3] = 'r_r';
  board[7][5] = 'b_p';

  assert.deepEqual(
    destSet(getPseudoMoves(board, 8, 4)),
    new Set(['7,3', '7,5', '9,5'])
  );

  // From palace corner, only palace center is reachable
  board[0][3] = 'b_a';
  assert.deepEqual(destSet(getPseudoMoves(board, 0, 3)), new Set(['1,4']));
});

test('Elephant moves 2 steps diagonally, obeys eye-block, and cannot cross the river', () => {
  const board = emptyBoard();
  board[0][4] = 'b_k';
  board[9][4] = 'r_k';
  board[7][4] = 'r_e';

  assert.deepEqual(
    destSet(getPseudoMoves(board, 7, 4)),
    new Set(['5,2', '5,6', '9,2', '9,6'])
  );

  // Block two eyes at (6,3) and (8,5)
  board[6][3] = 'b_p';
  board[8][5] = 'r_p';
  assert.deepEqual(
    destSet(getPseudoMoves(board, 7, 4)),
    new Set(['5,6', '9,2'])
  );

  // Red Elephant on riverbank (5,2) cannot cross into row 3
  const riverBoard = emptyBoard();
  riverBoard[0][4] = 'b_k';
  riverBoard[9][4] = 'r_k';
  riverBoard[5][2] = 'r_e';
  assert.deepEqual(
    destSet(getPseudoMoves(riverBoard, 5, 2)),
    new Set(['7,0', '7,4'])
  );

  // Black Elephant on riverbank (4,2) cannot cross into row 6
  riverBoard[4][2] = 'b_e';
  assert.deepEqual(
    destSet(getPseudoMoves(riverBoard, 4, 2)),
    new Set(['2,0', '2,4'])
  );
});

test('Horse moves in L-shapes and respects leg blocking in all 4 directions', () => {
  const board = emptyBoard();
  board[0][4] = 'b_k';
  board[9][4] = 'r_k';
  board[4][4] = 'r_h';

  assert.deepEqual(
    destSet(getPseudoMoves(board, 4, 4)),
    new Set(['2,3', '2,5', '6,3', '6,5', '3,2', '5,2', '3,6', '5,6'])
  );

  // Block North (3,4) and East (4,5) legs -> removes 4 targets
  board[3][4] = 'r_p';
  board[4][5] = 'b_p';
  assert.deepEqual(
    destSet(getPseudoMoves(board, 4, 4)),
    new Set(['6,3', '6,5', '3,2', '5,2'])
  );

  // Block remaining South (5,4) and West (4,3) legs -> 0 moves
  board[5][4] = 'r_p';
  board[4][3] = 'b_p';
  assert.equal(getPseudoMoves(board, 4, 4).length, 0);
});

test('Chariot slides orthogonally until blocked by friendly piece or capturing enemy piece', () => {
  const board = emptyBoard();
  board[0][4] = 'b_k';
  board[9][4] = 'r_k';
  board[4][4] = 'r_r';
  board[2][4] = 'b_p';
  board[6][4] = 'r_p';
  board[4][1] = 'r_c';
  board[4][7] = 'b_h';

  const moves = getPseudoMoves(board, 4, 4);
  assert.deepEqual(
    destSet(moves),
    new Set(['3,4', '2,4', '5,4', '4,3', '4,2', '4,5', '4,6', '4,7'])
  );
  assert.equal(moves.find((m) => m.toR === 2 && m.toC === 4)?.captured, 'b_p');
  assert.equal(moves.find((m) => m.toR === 4 && m.toC === 7)?.captured, 'b_h');
});

test('Cannon slides without capture and jumps exactly one screen piece to capture', () => {
  const board = emptyBoard();
  board[0][4] = 'b_k';
  board[9][4] = 'r_k';
  board[5][4] = 'r_c';
  // North: screen at (3,4), enemy at (1,4), another enemy behind at (0,4)
  board[3][4] = 'r_p';
  board[1][4] = 'b_h';
  // South: enemy screen at (7,4), friendly piece behind at (8,4) -> cannot capture friendly
  board[7][4] = 'b_p';
  board[8][4] = 'r_a';
  // East: empty to (5,6), screen at (5,7), enemy at (5,8)
  board[5][7] = 'b_p';
  board[5][8] = 'b_r';
  // West: adjacent piece at (5,3) (screen), empty (5,2), no target beyond

  board[5][3] = 'r_p';

  const moves = getPseudoMoves(board, 5, 4);
  assert.deepEqual(
    destSet(moves),
    new Set(['4,4', '1,4', '6,4', '5,5', '5,6', '5,8'])
  );
  assert.equal(moves.find((m) => m.toR === 1 && m.toC === 4)?.captured, 'b_h');
  assert.equal(moves.find((m) => m.toR === 5 && m.toC === 8)?.captured, 'b_r');

  assert.deepEqual(findCannonScreenPiece(board, 5, 4, 1, 4), { r: 3, c: 4, piece: 'r_p' });
  assert.deepEqual(findCannonScreenPiece(board, 5, 4, 5, 8), { r: 5, c: 7, piece: 'b_p' });
  assert.equal(findCannonScreenPiece(board, 5, 4, 4, 4), null);
});

test('Soldier moves forward only before river, gains sideways moves after river, never retreats', () => {
  const board = emptyBoard();
  board[0][4] = 'b_k';
  board[9][4] = 'r_k';

  // Pre-river Red (row 5) and Black (row 4)
  board[5][2] = 'r_p';
  board[4][6] = 'b_p';
  assert.deepEqual(destSet(getPseudoMoves(board, 5, 2)), new Set(['4,2']));
  assert.deepEqual(destSet(getPseudoMoves(board, 4, 6)), new Set(['5,6']));

  // Post-river Red (row 4) and Black (row 5)
  board[4][2] = 'r_p';
  board[5][6] = 'b_p';
  assert.deepEqual(destSet(getPseudoMoves(board, 4, 2)), new Set(['3,2', '4,1', '4,3']));
  assert.deepEqual(destSet(getPseudoMoves(board, 5, 6)), new Set(['6,6', '5,5', '5,7']));

  // Far back rank Red (row 0) can only move sideways
  board[0][1] = 'r_p';
  assert.deepEqual(destSet(getPseudoMoves(board, 0, 1)), new Set(['0,0', '0,2']));
});

test('Flying general (areGeneralsFacing) blocks exposing or stepping into direct king gaze', () => {
  const board = emptyBoard();
  board[0][4] = 'b_k';
  board[9][4] = 'r_k';
  assert.equal(areGeneralsFacing(board), true);
  assert.equal(isKingInCheck(board, 'r'), true);
  assert.equal(isKingInCheck(board, 'b'), true);

  // Single intervening Red Chariot blocks gaze, so it cannot leave file 4
  board[5][4] = 'r_r';
  assert.equal(areGeneralsFacing(board), false);
  assert.equal(isKingInCheck(board, 'r'), false);
  const rookMoves = getLegalMoves(board, 5, 4);
  assert.ok(rookMoves.length > 0);
  assert.equal(rookMoves.every((m) => m.toC === 4), true);

  // General cannot step onto opponent general's open file
  const sideBoard = emptyBoard();
  sideBoard[0][4] = 'b_k';
  sideBoard[9][3] = 'r_k';
  const kingMoves = getLegalMoves(sideBoard, 9, 3);
  assert.equal(kingMoves.some((m) => m.toC === 4), false);
  assert.deepEqual(destSet(kingMoves), new Set(['8,3']));
});

test('isKingInCheck detects chariot, cannon, horse, soldier checks and missing king', () => {
  // Missing king returns true
  const noKing = emptyBoard();
  noKing[0][4] = 'b_k';
  assert.equal(isKingInCheck(noKing, 'r'), true);

  // Horse check vs blocked horse leg
  const horseBoard = emptyBoard();
  horseBoard[0][4] = 'b_k';
  horseBoard[9][3] = 'r_k';
  horseBoard[2][3] = 'r_h';
  assert.equal(isKingInCheck(horseBoard, 'b'), true);
  horseBoard[1][3] = 'b_a'; // blocks horse leg
  assert.equal(isKingInCheck(horseBoard, 'b'), false);

  // Cannon check with screen
  const cannonBoard = emptyBoard();
  cannonBoard[0][4] = 'b_k';
  cannonBoard[9][3] = 'r_k';
  cannonBoard[4][4] = 'r_c';
  assert.equal(isKingInCheck(cannonBoard, 'b'), false);
  cannonBoard[2][4] = 'b_p';
  assert.equal(isKingInCheck(cannonBoard, 'b'), true);

  // Crossed soldier check
  const soldierBoard = emptyBoard();
  soldierBoard[0][4] = 'b_k';
  soldierBoard[9][3] = 'r_k';
  soldierBoard[0][5] = 'r_p';
  assert.equal(isKingInCheck(soldierBoard, 'b'), true);
});

test('checkmate and stalemate (Khon Bi) produce zero legal moves with distinct check flags', () => {
  // Checkmate: double chariot ladder mate against Black King at (0,4)
  const mateBoard = emptyBoard();
  mateBoard[0][4] = 'b_k';
  mateBoard[9][5] = 'r_k';
  mateBoard[0][0] = 'r_r';
  mateBoard[1][8] = 'r_r';
  assert.equal(isKingInCheck(mateBoard, 'b'), true);
  assert.equal(getAllLegalMoves(mateBoard, 'b').length, 0);

  // Stalemate: Black King at (0,3) is not in check, but (0,4) faces Red King at (9,4)
  // and (1,3) is attacked by Red Chariot at (1,8)
  const stalemateBoard = emptyBoard();
  stalemateBoard[0][3] = 'b_k';
  stalemateBoard[9][4] = 'r_k';
  stalemateBoard[1][8] = 'r_r';
  assert.equal(isKingInCheck(stalemateBoard, 'b'), false);
  assert.equal(getAllLegalMoves(stalemateBoard, 'b').length, 0);
});

test('detectPerpetualCheck detects warning on 2nd repeat, loss on 3rd repeat, and capture reset', () => {
  const start = emptyBoard();
  start[0][4] = 'b_k';
  start[9][5] = 'r_k';
  start[1][0] = 'r_r';

  // Non-check move returns status 'none'
  const quietMove: Move = { fromR: 1, fromC: 0, toR: 2, toC: 0 };
  const quietResult = detectPerpetualCheck(
    [],
    quietMove,
    'r_r',
    simulateMove(start, quietMove),
    false,
    'r'
  );
  assert.deepEqual(quietResult, { status: 'none', repeatCount: 0, consecutiveChecks: 0 });

  // Capture check returns status 'none' with repeatCount 1
  const capBoard = start.map((r) => [...r]);
  capBoard[0][0] = 'b_p';
  const capMove: Move = { fromR: 1, fromC: 0, toR: 0, toC: 0, captured: 'b_p' };
  const capResult = detectPerpetualCheck(
    [],
    capMove,
    'r_r',
    simulateMove(capBoard, capMove),
    true,
    'r'
  );
  assert.deepEqual(capResult, { status: 'none', repeatCount: 1, consecutiveChecks: 1 });

  // Build uninterrupted chasing check loop: r_r oscillates (1,0) <-> (0,0), b_k oscillates (0,4) <-> (1,4)
  const history: MoveRecord[] = [];
  let board = start.map((r) => [...r]);

  // Cycle 1 (1st occurrence of F1)
  board = applyPlay(board, history, { fromR: 1, fromC: 0, toR: 0, toC: 0 }, 'r').nextBoard;
  board = applyPlay(board, history, { fromR: 0, fromC: 4, toR: 1, toC: 4 }, 'b').nextBoard;
  board = applyPlay(board, history, { fromR: 0, fromC: 0, toR: 1, toC: 0 }, 'r').nextBoard;
  board = applyPlay(board, history, { fromR: 1, fromC: 4, toR: 0, toC: 4 }, 'b').nextBoard;

  // Cycle 2 check -> 2nd occurrence of F1 -> warning
  const mRepeat2: Move = { fromR: 1, fromC: 0, toR: 0, toC: 0 };
  const boardRepeat2 = simulateMove(board, mRepeat2);
  const res2 = detectPerpetualCheck(history, mRepeat2, 'r_r', boardRepeat2, true, 'r');
  assert.equal(res2.status, 'warning');
  assert.equal(res2.repeatCount, 2);
  assert.equal(
    countConsecutiveChecksSamePieceAndPos(history, mRepeat2, 'r_r', true, 'r'),
    2
  );

  // Commit Cycle 2 and reach Cycle 3 -> 3rd occurrence of F1 -> loss
  board = applyPlay(board, history, mRepeat2, 'r').nextBoard;
  board = applyPlay(board, history, { fromR: 0, fromC: 4, toR: 1, toC: 4 }, 'b').nextBoard;
  board = applyPlay(board, history, { fromR: 0, fromC: 0, toR: 1, toC: 0 }, 'r').nextBoard;
  board = applyPlay(board, history, { fromR: 1, fromC: 4, toR: 0, toC: 4 }, 'b').nextBoard;

  const mRepeat3: Move = { fromR: 1, fromC: 0, toR: 0, toC: 0 };
  const boardRepeat3 = simulateMove(board, mRepeat3);
  const res3 = detectPerpetualCheck(history, mRepeat3, 'r_r', boardRepeat3, true, 'r');
  assert.equal(res3.status, 'loss');
  assert.equal(res3.repeatCount, 3);
  assert.equal(
    countConsecutiveChecksSamePieceAndPos(history, mRepeat3, 'r_r', true, 'r'),
    3
  );
});

test('detectPerpetualCheck returns mutual_draw when both sides check continuously', () => {
  // Two cannons + two horses alternating screen discovery/interposition at (7,3)/(8,1) and (8,3)/(6,2)
  let board = emptyBoard();
  board[0][3] = 'b_k';
  board[8][4] = 'r_k';
  board[9][3] = 'r_c';
  board[8][0] = 'b_c';
  board[9][2] = 'r_h';
  board[6][2] = 'b_h';

  const history: MoveRecord[] = [];
  // Ply 0 (Red): r_h (9,2) -> (7,3), checks b_k via r_c(9,3) -> 1st occurrence
  let step = applyPlay(board, history, { fromR: 9, fromC: 2, toR: 7, toC: 3 }, 'r');
  assert.equal(step.isCheck, true);
  board = step.nextBoard;

  // Two full mutual-check cycles (8 plies)
  const cycleMoves: Array<{ move: Move; side: PieceColor }> = [
    { move: { fromR: 6, fromC: 2, toR: 8, toC: 3 }, side: 'b' },
    { move: { fromR: 7, fromC: 3, toR: 8, toC: 1 }, side: 'r' },
    { move: { fromR: 8, fromC: 3, toR: 6, toC: 2 }, side: 'b' },
    { move: { fromR: 8, fromC: 1, toR: 7, toC: 3 }, side: 'r' }
  ];

  // Run 1st full cycle -> repeat #2
  for (const item of cycleMoves) {
    step = applyPlay(board, history, item.move, item.side);
    assert.equal(step.isCheck, true);
    board = step.nextBoard;
  }

  // Run first 3 plies of 2nd cycle
  for (let i = 0; i < 3; i++) {
    step = applyPlay(board, history, cycleMoves[i].move, cycleMoves[i].side);
    assert.equal(step.isCheck, true);
    board = step.nextBoard;
  }

  // Final check repeats exact position for the 3rd time with Black checking on every reply
  const finalMove = cycleMoves[3].move;
  const finalBoard = simulateMove(board, finalMove);
  assert.equal(isKingInCheck(finalBoard, 'b'), true);

  const result = detectPerpetualCheck(history, finalMove, 'r_h', finalBoard, true, 'r');
  assert.equal(result.status, 'mutual_draw');
  assert.equal(result.repeatCount, 3);
});

test('boardToFen serializes standard starting board, empty board, and midgame positions', () => {
  assert.equal(
    boardToFen(INITIAL_BOARD, 'r'),
    'rheakaehr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RHEAKAEHR r'
  );

  assert.equal(
    boardToFen(emptyBoard(), 'b'),
    '9/9/9/9/9/9/9/9/9/9 b'
  );

  const mid = emptyBoard();
  mid[0][4] = 'b_k';
  mid[9][3] = 'r_k';
  mid[4][0] = 'r_r';
  mid[4][8] = 'b_c';
  assert.equal(
    boardToFen(mid, 'b'),
    '4k4/9/9/9/R7c/9/9/9/9/3K5 b'
  );
});

test('formatNotation outputs VN, vnShort, CN, and Alg formats with check suffix and disambiguation', () => {
  // Red Cannon 2 to 5 (Pháo 2 bình 5)
  const p2b5 = formatNotation(INITIAL_BOARD, { fromR: 7, fromC: 7, toR: 7, toC: 4 }, false);
  assert.equal(p2b5.vn, 'Pháo 2 bình 5');
  assert.equal(p2b5.vnShort, 'P2-5');
  assert.equal(p2b5.cn, '炮二平五');
  assert.equal(p2b5.alg, 'H3 E3');
  assert.equal(p2b5.isCheck, false);

  // Red Horse 2 advances to col 3 (Mã 2 tiến 3) with check flag
  const m2t3 = formatNotation(INITIAL_BOARD, { fromR: 9, fromC: 7, toR: 7, toC: 6 }, true);
  assert.equal(m2t3.vn, 'Mã 2 tiến 3 +');
  assert.equal(m2t3.vnShort, 'M2.3+');
  assert.equal(m2t3.cn, '傌二进三+');
  assert.equal(m2t3.alg, 'H1 G3+');
  assert.equal(m2t3.isCheck, true);

  // Black Chariot 1 advances 2 steps (Xe 1 tiến 2) and retreats 1 step (Xe 1 thoái 1)
  const bBoard = emptyBoard();
  bBoard[0][0] = 'b_r';
  const bx1t2 = formatNotation(bBoard, { fromR: 0, fromC: 0, toR: 2, toC: 0 }, false);
  assert.equal(bx1t2.vn, 'Xe 1 tiến 2');
  assert.equal(bx1t2.vnShort, 'X1.2');
  assert.equal(bx1t2.cn, '車1进2');
  assert.equal(bx1t2.alg, 'A10 A8');

  bBoard[0][0] = null;
  bBoard[3][0] = 'b_r';
  const bx1th1 = formatNotation(bBoard, { fromR: 3, fromC: 0, toR: 2, toC: 0 }, false);
  assert.equal(bx1th1.vn, 'Xe 1 thoái 1');
  assert.equal(bx1th1.vnShort, 'X1/1');
  assert.equal(bx1th1.cn, '車1退1');

  // 2 same-column Red Chariots -> Tiền / Hậu disambiguation
  const twoRooks = emptyBoard();
  twoRooks[4][0] = 'r_r';
  twoRooks[7][0] = 'r_r';
  const frontRook = formatNotation(twoRooks, { fromR: 4, fromC: 0, toR: 3, toC: 0 }, false);
  assert.equal(frontRook.vn, 'Tiền Xe tiến 1');
  assert.equal(frontRook.vnShort, 'TX.1');
  assert.equal(frontRook.cn, '前俥进一');

  const backRook = formatNotation(twoRooks, { fromR: 7, fromC: 0, toR: 6, toC: 0 }, false);
  assert.equal(backRook.vn, 'Hậu Xe tiến 1');
  assert.equal(backRook.vnShort, 'HX.1');
  assert.equal(backRook.cn, '后俥进一');

  // 3 same-column Black Soldiers -> Tiền / Trung / Hậu disambiguation
  const threeSoldiers = emptyBoard();
  threeSoldiers[6][2] = 'b_p';
  threeSoldiers[5][2] = 'b_p';
  threeSoldiers[4][2] = 'b_p';
  assert.equal(
    formatNotation(threeSoldiers, { fromR: 5, fromC: 2, toR: 5, toC: 3 }, false).vn,
    'Trung Tốt bình 4'
  );
  assert.equal(
    formatNotation(threeSoldiers, { fromR: 5, fromC: 2, toR: 5, toC: 3 }, false).vnShort,
    'TrB-4'
  );
  assert.equal(
    formatNotation(threeSoldiers, { fromR: 5, fromC: 2, toR: 5, toC: 3 }, false).cn,
    '中卒平4'
  );

  // Empty source square returns blank notation safely
  const emptyRes = formatNotation(emptyBoard(), { fromR: 4, fromC: 4, toR: 3, toC: 4 }, false);
  assert.equal(emptyRes.vn, '');
  assert.equal(emptyRes.alg, '');
});
