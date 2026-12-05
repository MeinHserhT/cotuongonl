import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialJieqiVisibleBoard,
  executeJieqiMove,
  getJieqiLegalMoves,
  getJieqiPseudoLegalMoves,
  isJieqiKingInCheck,
  isOnOwnSide
} from './jieqi-rules';
import { getPseudoMoves } from './xiangqi-rules';
import { INITIAL_BOARD, Move } from './xiangqi-types';

function emptyBoard(): (string | null)[][] {
  return Array.from({ length: 10 }, () => Array<string | null>(9).fill(null));
}

function destSet(moves: Move[]): Set<string> {
  return new Set(moves.map((m) => `${m.toR},${m.toC}`));
}

test('isOnOwnSide distinguishes Red (rows 5..9) and Black (rows 0..4)', () => {
  for (let r = 0; r <= 4; r++) {
    assert.equal(isOnOwnSide('b', r), true);
    assert.equal(isOnOwnSide('r', r), false);
  }
  for (let r = 5; r <= 9; r++) {
    assert.equal(isOnOwnSide('r', r), true);
    assert.equal(isOnOwnSide('b', r), false);
  }
});

test('all unflipped pieces on initial board match standard Xiangqi opening moves', () => {
  const jieqiBoard = createInitialJieqiVisibleBoard();

  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      if (!jieqiBoard[r][c]) continue;
      const jqMoves = destSet(getJieqiPseudoLegalMoves(jieqiBoard, r, c));
      const stdMoves = destSet(getPseudoMoves(INITIAL_BOARD, r, c));
      assert.deepEqual(
        jqMoves,
        stdMoves,
        `Mismatch at initial square (${r},${c}): jieqi=${[...jqMoves].join(' ')} std=${[...stdMoves].join(' ')}`
      );
    }
  }
});

test('unflipped Advisors must stay inside their 3x3 palace', () => {
  const board = emptyBoard();
  board[0][4] = 'b_k';
  board[9][4] = 'r_k';
  board[9][3] = 'r_u';
  board[9][5] = 'r_u';
  board[0][3] = 'b_u';
  board[0][5] = 'b_u';

  assert.deepEqual(destSet(getJieqiLegalMoves(board, 9, 3)), new Set(['8,4']));
  assert.deepEqual(destSet(getJieqiLegalMoves(board, 9, 5)), new Set(['8,4']));
  assert.deepEqual(destSet(getJieqiLegalMoves(board, 0, 3)), new Set(['1,4']));
  assert.deepEqual(destSet(getJieqiLegalMoves(board, 0, 5)), new Set(['1,4']));
});

test('revealed Advisor on own half moves diagonally anywhere on own half without crossing river', () => {
  const board = emptyBoard();
  board[0][4] = 'b_k';
  board[9][5] = 'r_k';

  // Outside palace on Red own half: free to move diagonally within own half
  board[7][2] = 'r_a';
  assert.deepEqual(
    destSet(getJieqiLegalMoves(board, 7, 2)),
    new Set(['6,1', '6,3', '8,1', '8,3'])
  );

  // On Red riverbank: cannot cross to row 4
  board[7][2] = null;
  board[5][2] = 'r_a';
  assert.deepEqual(
    destSet(getJieqiLegalMoves(board, 5, 2)),
    new Set(['6,1', '6,3'])
  );

  // On Black riverbank: cannot cross to row 5
  board[4][2] = 'b_a';
  assert.deepEqual(
    destSet(getJieqiLegalMoves(board, 4, 2)),
    new Set(['3,1', '3,3'])
  );
});

test('revealed Advisor on opponent half can move freely and step back, then cannot re-cross river', () => {
  const board = emptyBoard();
  board[0][4] = 'b_k';
  board[9][5] = 'r_k';
  board[4][2] = 'r_a';

  // On Black's half: can move forward into Black's half or step back to Red's half
  assert.deepEqual(
    destSet(getJieqiLegalMoves(board, 4, 2)),
    new Set(['3,1', '3,3', '5,1', '5,3'])
  );

  // After stepping back to Red's riverbank (5,1), it can no longer cross to row 4
  const afterReturn = board.map((row) => [...row]);
  afterReturn[5][1] = 'r_a';
  afterReturn[4][2] = null;
  assert.deepEqual(
    destSet(getJieqiLegalMoves(afterReturn, 5, 1)),
    new Set(['6,0', '6,2'])
  );

  // Revealed Red Advisor near Black palace can check Black King
  const checkBoard = emptyBoard();
  checkBoard[0][4] = 'b_k';
  checkBoard[9][5] = 'r_k';
  checkBoard[1][3] = 'r_a';
  assert.equal(isJieqiKingInCheck(checkBoard, 'b'), true);
});

test('revealed Elephant on own half respects eye-blocking and cannot cross river', () => {
  const board = emptyBoard();
  board[0][3] = 'b_k';
  board[9][4] = 'r_k';

  // Red Elephant on non-classical own-side square (7,3)
  board[7][3] = 'r_e';
  assert.deepEqual(
    destSet(getJieqiLegalMoves(board, 7, 3)),
    new Set(['5,1', '5,5', '9,1', '9,5'])
  );

  // Eye blocking at (6,2) blocks (5,1)
  board[6][2] = 'r_p';
  assert.deepEqual(
    destSet(getJieqiLegalMoves(board, 7, 3)),
    new Set(['5,5', '9,1', '9,5'])
  );

  // Red Elephant at row 6 cannot jump across river to row 4
  const riverBoard = emptyBoard();
  riverBoard[0][4] = 'b_k';
  riverBoard[9][5] = 'r_k';
  riverBoard[6][2] = 'r_e';
  assert.deepEqual(
    destSet(getJieqiLegalMoves(riverBoard, 6, 2)),
    new Set(['8,0', '8,4'])
  );

  // Red Elephant at riverbank row 5 cannot jump across river to row 3
  riverBoard[6][2] = null;
  riverBoard[5][2] = 'r_e';
  assert.deepEqual(
    destSet(getJieqiLegalMoves(riverBoard, 5, 2)),
    new Set(['7,0', '7,4'])
  );

  // Black Elephant at rows 3 and 4 cannot cross to rows 5 or 6
  riverBoard[3][6] = 'b_e';
  assert.deepEqual(
    destSet(getJieqiLegalMoves(riverBoard, 3, 6)),
    new Set(['1,4', '1,8'])
  );
  riverBoard[3][6] = null;
  riverBoard[4][6] = 'b_e';
  assert.deepEqual(
    destSet(getJieqiLegalMoves(riverBoard, 4, 6)),
    new Set(['2,4', '2,8'])
  );
});

test('revealed Elephant on opponent half can move freely and return, then cannot re-cross river', () => {
  const board = emptyBoard();
  board[0][4] = 'b_k';
  board[9][5] = 'r_k';
  board[4][2] = 'r_e';

  // On opponent riverbank: can jump deeper into Black half or return to Red half
  assert.deepEqual(
    destSet(getJieqiLegalMoves(board, 4, 2)),
    new Set(['2,0', '2,4', '6,0', '6,4'])
  );

  // Eye blocking across river at (5,3) blocks return jump to (6,4)
  board[5][3] = 'b_p';
  assert.deepEqual(
    destSet(getJieqiLegalMoves(board, 4, 2)),
    new Set(['2,0', '2,4', '6,0'])
  );

  // Once returned to (6,0), cannot jump back across river to (4,2)
  const afterReturn = emptyBoard();
  afterReturn[0][4] = 'b_k';
  afterReturn[9][5] = 'r_k';
  afterReturn[6][0] = 'r_e';
  assert.deepEqual(
    destSet(getJieqiLegalMoves(afterReturn, 6, 0)),
    new Set(['8,2'])
  );
});

test('end-to-end flip: unflipped Chariot crossing river reveals Advisor allowed on enemy side vs Cannon staying home reveals Advisor blocked from crossing', () => {
  const board = emptyBoard();
  const hidden = emptyBoard();
  board[0][4] = 'b_k';
  board[9][5] = 'r_k';

  // Unflipped Red Chariot at (9,0) hiding an Advisor crosses river to (3,0)
  board[9][0] = 'r_u';
  hidden[9][0] = 'r_a';

  // Unflipped Red Cannon at (7,1) hiding an Advisor moves within Red half to (5,1)
  board[7][1] = 'r_u';
  hidden[7][1] = 'r_a';

  const step1 = executeJieqiMove(board, hidden, { fromR: 9, fromC: 0, toR: 3, toC: 0 });
  assert.equal(step1.revealedPiece, 'r_a');
  assert.equal(step1.newBoard[3][0], 'r_a');
  assert.deepEqual(
    destSet(getJieqiLegalMoves(step1.newBoard, 3, 0)),
    new Set(['2,1', '4,1'])
  );

  const step2 = executeJieqiMove(step1.newBoard, step1.newHiddenBoard, { fromR: 7, fromC: 1, toR: 5, toC: 1 });
  assert.equal(step2.revealedPiece, 'r_a');
  assert.equal(step2.newBoard[5][1], 'r_a');
  assert.deepEqual(
    destSet(getJieqiLegalMoves(step2.newBoard, 5, 1)),
    new Set(['6,0', '6,2'])
  );
});
