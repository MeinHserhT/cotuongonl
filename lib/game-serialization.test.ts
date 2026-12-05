import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_BOARD,
  Move,
  MoveRecord,
  PieceColor
} from './xiangqi-types';
import {
  formatNotation,
  isKingInCheck,
  simulateMove
} from './xiangqi-rules';
import {
  createInitialJieqiVisibleBoard,
  executeJieqiMove,
  formatJieqiNotation,
  isJieqiKingInCheck
} from './jieqi-rules';
import {
  replaySavedGame,
  serializeMovesCompact
} from './game-serialization';

function cloneBoard(b: (string | null)[][]): (string | null)[][] {
  return b.map((row) => [...row]);
}

function emptyBoard(): (string | null)[][] {
  return Array.from({ length: 10 }, () => Array<string | null>(9).fill(null));
}

function buildStandardHistory(moves: Move[]): {
  finalBoard: (string | null)[][];
  history: MoveRecord[];
} {
  let curBoard = cloneBoard(INITIAL_BOARD);
  const history: MoveRecord[] = [];
  let turn: PieceColor = 'r';

  for (const move of moves) {
    const piece = curBoard[move.fromR][move.fromC]!;
    const captured = curBoard[move.toR][move.toC];
    const nextBoard = simulateMove(curBoard, move);
    const nextTurn: PieceColor = turn === 'r' ? 'b' : 'r';
    const inCheck = isKingInCheck(nextBoard, nextTurn);
    const notation = formatNotation(curBoard, move, inCheck);

    history.push({
      move,
      piece,
      captured,
      notation,
      boardAfter: cloneBoard(nextBoard)
    });
    curBoard = nextBoard;
    turn = nextTurn;
  }

  return { finalBoard: curBoard, history };
}

test('serializeMovesCompact / replaySavedGame roundtrip for standard Xiangqi with captures and checks', () => {
  const moves: Move[] = [
    { fromR: 7, fromC: 7, toR: 7, toC: 4 }, // Red Cannon 2 to 5
    { fromR: 2, fromC: 7, toR: 2, toC: 4 }, // Black Cannon 8 to 5 (creates screen on file 4)
    { fromR: 7, fromC: 4, toR: 3, toC: 4 }, // Red Cannon captures Black Soldier at (3,4) and checks Black King
    { fromR: 0, fromC: 5, toR: 1, toC: 4 }, // Black Advisor 6 advances to 5 to block check
    { fromR: 9, fromC: 7, toR: 7, toC: 6 }  // Red Horse 2 advances to 3
  ];

  const { finalBoard, history } = buildStandardHistory(moves);
  const serialized = serializeMovesCompact(history);
  const replayed = replaySavedGame(serialized, 'standard');

  assert.deepEqual(replayed.board, finalBoard);
  assert.equal(replayed.turn, 'b');
  assert.equal(replayed.moveHistory.length, moves.length);
  assert.equal(replayed.undoSnapshots.length, moves.length + 1);
  assert.deepEqual(replayed.undoSnapshots[0].board, INITIAL_BOARD);

  for (let i = 0; i < moves.length; i++) {
    assert.deepEqual(replayed.moveHistory[i].boardAfter, history[i].boardAfter);
    assert.deepEqual(replayed.undoSnapshots[i + 1].board, history[i].boardAfter);
    assert.equal(replayed.moveHistory[i].notation.vn, history[i].notation.vn);
  }

  // Only ply 2 captured Black Soldier at (3,4)
  assert.equal(replayed.capturedRecords.length, 1);
  assert.equal(replayed.capturedRecords[0].actualCode, 'b_p');
  assert.equal(replayed.capturedRecords[0].capturedBy, 'r');
  assert.equal(replayed.capturedRecords[0].wasHidden, false);
  assert.equal(replayed.moveHistory[2].notation.isCheck, true);
  assert.equal(replayed.undoSnapshots[2].capturedRecords.length, 0);
  assert.equal(replayed.undoSnapshots[3].capturedRecords.length, 1);
});

test('serializeMovesCompact / replaySavedGame roundtrip for Jieqi with flips, hidden captures, and undo snapshots', () => {
  const initialBoard = createInitialJieqiVisibleBoard();
  const initialHidden = emptyBoard();

  // Populate deterministic hidden identities for all 30 unflipped squares
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 9; c++) {
      if (initialBoard[r][c] === 'r_u' || initialBoard[r][c] === 'b_u') {
        initialHidden[r][c] = INITIAL_BOARD[r][c];
      }
    }
  }
  // Place distinct hidden pieces on the squares we will flip and capture
  initialHidden[7][1] = 'r_r'; // Red Cannon seat hides a Red Chariot
  initialHidden[0][1] = 'b_c'; // Black Horse seat hides a Black Cannon
  initialHidden[2][1] = 'b_h'; // Black Cannon seat hides a Black Horse
  initialHidden[6][0] = 'r_a'; // Red Soldier seat hides a Red Advisor

  const moves: Move[] = [
    // Ply 0 (Red): unflipped Cannon at (7,1) jumps over (2,1) to capture unflipped Black Horse-seat at (0,1)
    { fromR: 7, fromC: 1, toR: 0, toC: 1 },
    // Ply 1 (Black): unflipped Cannon at (2,1) slides sideways to (2,4) and flips into Black Horse
    { fromR: 2, fromC: 1, toR: 2, toC: 4 },
    // Ply 2 (Red): newly revealed Red Chariot at (0,1) captures unflipped Black Rook-seat at (0,0)
    { fromR: 0, fromC: 1, toR: 0, toC: 0 },
    // Ply 3 (Black): revealed Black Horse at (2,4) jumps to (4,3)
    { fromR: 2, fromC: 4, toR: 4, toC: 3 },
    // Ply 4 (Red): unflipped Soldier at (6,0) advances to (5,0) and flips into Red Advisor
    { fromR: 6, fromC: 0, toR: 5, toC: 0 }
  ];

  let curBoard = cloneBoard(initialBoard);
  let curHidden = cloneBoard(initialHidden);
  const history: MoveRecord[] = [];
  let turn: PieceColor = 'r';

  for (const move of moves) {
    const boardBefore = cloneBoard(curBoard);
    const movingPiece = curBoard[move.fromR][move.fromC]!;
    const targetPiece = curBoard[move.toR][move.toC];
    const res = executeJieqiMove(curBoard, curHidden, move);
    const nextTurn: PieceColor = turn === 'r' ? 'b' : 'r';
    const inCheck = isJieqiKingInCheck(res.newBoard, nextTurn);
    const notation = formatJieqiNotation(boardBefore, move, res.revealedPiece, inCheck);

    history.push({
      move,
      piece: movingPiece,
      captured: targetPiece,
      revealedPiece: res.revealedPiece,
      capturedActual: res.capturedActual,
      notation,
      boardAfter: cloneBoard(res.newBoard)
    });
    curBoard = res.newBoard;
    curHidden = res.newHiddenBoard;
    turn = nextTurn;
  }

  const serialized = serializeMovesCompact(history);

  // Replay WITH end-of-game hiddenBoard: must reconstruct exact ply-0 hiddenBoard and every undo snapshot
  const replayed = replaySavedGame(serialized, 'jieqi', curHidden);
  assert.deepEqual(replayed.board, curBoard);
  assert.deepEqual(replayed.hiddenBoard, curHidden);
  assert.equal(replayed.turn, 'b');
  assert.equal(replayed.undoSnapshots.length, moves.length + 1);
  assert.deepEqual(replayed.undoSnapshots[0].board, initialBoard);
  assert.deepEqual(replayed.undoSnapshots[0].hiddenBoard, initialHidden);

  // Verify Ply 0 reveal + hidden capture
  assert.equal(replayed.moveHistory[0].revealedPiece, 'r_r');
  assert.equal(replayed.moveHistory[0].captured, 'b_u');
  assert.equal(replayed.moveHistory[0].capturedActual, 'b_c');
  assert.equal(replayed.capturedRecords.length, 2);
  assert.equal(replayed.capturedRecords[0].actualCode, 'b_c');
  assert.equal(replayed.capturedRecords[0].wasHidden, true);
  assert.equal(replayed.capturedRecords[0].capturedBy, 'r');
  assert.equal(replayed.capturedRecords[1].actualCode, 'b_r');
  assert.equal(replayed.capturedRecords[1].wasHidden, true);

  // Verify Ply 3 revealed move did not re-flip
  assert.equal(replayed.moveHistory[3].revealedPiece, null);
  assert.equal(replayed.moveHistory[4].revealedPiece, 'r_a');
  assert.equal(replayed.board[5][0], 'r_a');

  // Replay WITHOUT currentHiddenBoard still recovers all played reveals and captures
  const replayedNoHidden = replaySavedGame(serialized, 'jieqi', null);
  assert.deepEqual(replayedNoHidden.board, curBoard);
  assert.equal(replayedNoHidden.moveHistory[0].revealedPiece, 'r_r');
  assert.equal(replayedNoHidden.moveHistory[0].capturedActual, 'b_c');
  assert.equal(replayedNoHidden.capturedRecords.length, 2);
});

test('replaySavedGame supports legacy MoveRecord[] object JSON format', () => {
  const { finalBoard, history } = buildStandardHistory([
    { fromR: 7, fromC: 1, toR: 7, toC: 4 },
    { fromR: 2, fromC: 7, toR: 2, toC: 4 }
  ]);
  const legacyJson = JSON.stringify(history);
  const replayed = replaySavedGame(legacyJson, 'standard');

  assert.deepEqual(replayed.board, finalBoard);
  assert.equal(replayed.moveHistory.length, 2);
  assert.equal(replayed.turn, 'r');
});

test('compact serialization for a 450-ply game stays well below Firestore 20KB limit', () => {
  const moves: Move[] = [];
  // Red Chariot (9,0) and Black Chariot (0,0) oscillate safely for 450 plies
  for (let i = 0; i < 112; i++) {
    moves.push({ fromR: 9, fromC: 0, toR: 8, toC: 0 });
    moves.push({ fromR: 0, fromC: 0, toR: 1, toC: 0 });
    moves.push({ fromR: 8, fromC: 0, toR: 9, toC: 0 });
    moves.push({ fromR: 1, fromC: 0, toR: 0, toC: 0 });
  }
  moves.push({ fromR: 9, fromC: 0, toR: 8, toC: 0 });
  moves.push({ fromR: 0, fromC: 0, toR: 1, toC: 0 });
  assert.equal(moves.length, 450);

  const { finalBoard, history } = buildStandardHistory(moves);
  const serialized = serializeMovesCompact(history);
  const byteSize = Buffer.byteLength(serialized, 'utf8');

  assert.ok(
    byteSize < 20_000,
    `Expected 450-ply serialized movesJson to be < 20,000 bytes, got ${byteSize} bytes`
  );

  const replayed = replaySavedGame(serialized, 'standard');
  assert.equal(replayed.moveHistory.length, 450);
  assert.equal(replayed.undoSnapshots.length, 451);
  assert.deepEqual(replayed.board, finalBoard);
});

test('replaySavedGame safely handles malformed JSON, invalid items, and fallback boards', () => {
  const badJson = replaySavedGame('{not valid json', 'standard');
  assert.deepEqual(badJson.board, INITIAL_BOARD);
  assert.equal(badJson.moveHistory.length, 0);
  assert.equal(badJson.turn, 'r');
  assert.equal(badJson.undoSnapshots.length, 1);

  const nonArray = replaySavedGame('{"foo":"bar"}', 'standard');
  assert.deepEqual(nonArray.board, INITIAL_BOARD);
  assert.equal(nonArray.moveHistory.length, 0);

  // Mixed array with garbage entries and one valid move tuple
  const mixed = replaySavedGame(
    JSON.stringify([
      null,
      123,
      [1, 2],
      ['bad', 0, 1, 0],
      { move: { fromR: 1.5, fromC: 0, toR: 2, toC: 0 } },
      [7, 7, 7, 4, 'r_c', null, null, null]
    ]),
    'standard'
  );
  assert.equal(mixed.moveHistory.length, 1);
  assert.equal(mixed.board[7][4], 'r_c');
  assert.equal(mixed.board[7][7], null);
  assert.equal(mixed.turn, 'b');

  // Empty moves with valid fallbackBoard preserves fallbackBoard
  const customBoard = emptyBoard();
  customBoard[0][4] = 'b_k';
  customBoard[9][4] = 'r_k';
  const withFallback = replaySavedGame('', 'standard', null, customBoard);
  assert.deepEqual(withFallback.board, customBoard);
  assert.equal(withFallback.undoSnapshots.length, 1);
  assert.deepEqual(withFallback.undoSnapshots[0].board, customBoard);

  // Invalid fallbackBoard (wrong dimensions) is ignored safely
  const invalidFallback = replaySavedGame('', 'standard', null, [['r_k']]);
  assert.deepEqual(invalidFallback.board, INITIAL_BOARD);
});
