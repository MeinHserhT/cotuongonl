import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { INITIAL_BOARD, type Move } from '../lib/xiangqi-types';
import {
  areGeneralsFacing,
  findCannonScreenPiece,
  getAllLegalMoves,
  getLegalMoves,
  isKingInCheck
} from '../lib/xiangqi-rules';
import { RoomManager } from '../server/room-manager';
import type { ServerMessage } from '../lib/multiplayer-types';
import {
  createTwoPlayerHttpRoom,
  findLastMessage,
  makeBoard,
  moveTargets
} from './helpers/room-harness';

function playHttpSequence(
  rm: RoomManager,
  moves: ReadonlyArray<Move>,
  ipPair: readonly [string, string]
): {
  lastBroadcast: Extract<ServerMessage, { type: 'MOVE_BROADCAST' }> | undefined;
  gameOver: Extract<ServerMessage, { type: 'GAME_OVER' }> | undefined;
  gameOverPly: number;
} {
  const { redClientId, blackClientId, redIp, blackIp } = createTwoPlayerHttpRoom(rm, {
    variant: 'standard',
    hostElo: 1200,
    guestElo: 1200,
    hostIp: ipPair[0],
    guestIp: ipPair[1]
  });

  let lastBroadcast: Extract<ServerMessage, { type: 'MOVE_BROADCAST' }> | undefined;
  let gameOver: Extract<ServerMessage, { type: 'GAME_OVER' }> | undefined;
  let gameOverPly = -1;

  for (let i = 0; i < moves.length; i += 1) {
    const isRed = i % 2 === 0;
    const cid = isRed ? redClientId : blackClientId;
    const ip = isRed ? redIp : blackIp;
    const out = rm.handleHttpPoll(cid, [{ type: 'MOVE_MAKE', move: moves[i] }], ip);
    const err = findLastMessage(out, 'ERROR');
    assert.equal(err, undefined, `Ply ${i + 1} unexpectedly failed with ERROR: ${err?.message ?? ''}`);

    const mb = findLastMessage(out, 'MOVE_BROADCAST');
    assert.ok(mb, `Ply ${i + 1} must emit MOVE_BROADCAST`);
    lastBroadcast = mb;

    const go = findLastMessage(out, 'GAME_OVER');
    if (go && !gameOver) {
      gameOver = go;
      gameOverPly = i + 1;
    }
  }

  return { lastBroadcast, gameOver, gameOverPly };
}

describe('Suite 03: Standard Xiangqi Rules, OOB/Empty Safety, Stalemate=Defeat & Perpetual Check', () => {
  test('T1.1: opening position has 44 legal moves for both Red and Black with neither General in check', () => {
    assert.equal(getAllLegalMoves(INITIAL_BOARD, 'r').length, 44);
    assert.equal(getAllLegalMoves(INITIAL_BOARD, 'b').length, 44);
    assert.equal(isKingInCheck(INITIAL_BOARD, 'r'), false);
    assert.equal(isKingInCheck(INITIAL_BOARD, 'b'), false);
  });

  test('T1.2: unobstructed Horse (8 moves) and home Elephant (4 moves)', () => {
    const horseBoard = makeBoard([
      [9, 3, 'r_k'],
      [0, 5, 'b_k'],
      [5, 4, 'r_h']
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(horseBoard, 5, 4)), [
      '3,3',
      '3,5',
      '4,2',
      '4,6',
      '6,2',
      '6,6',
      '7,3',
      '7,5'
    ]);

    const elephantBoard = makeBoard([
      [9, 3, 'r_k'],
      [0, 5, 'b_k'],
      [7, 4, 'r_e']
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(elephantBoard, 7, 4)), [
      '5,2',
      '5,6',
      '9,2',
      '9,6'
    ]);
  });

  test('T1.3: Cannon straight slide, single-screen capture, and findCannonScreenPiece', () => {
    const board = makeBoard([
      [9, 3, 'r_k'],
      [0, 5, 'b_k'],
      [5, 0, 'r_c'],
      [5, 2, 'r_p'],
      [5, 5, 'b_p'],
      [5, 7, 'b_r']
    ]);
    const row5Moves = getLegalMoves(board, 5, 0).filter((m) => m.toR === 5);
    assert.deepEqual(moveTargets(row5Moves), ['5,1', '5,5']);
    const capMove = row5Moves.find((m) => m.toR === 5 && m.toC === 5);
    assert.equal(capMove?.captured, 'b_p');
    assert.deepEqual(findCannonScreenPiece(board, 5, 0, 5, 5), { r: 5, c: 2, piece: 'r_p' });
  });

  test('T1.4: Palace General and Advisor legal moves within palace', () => {
    const kingBoard = makeBoard([
      [8, 4, 'r_k'],
      [0, 5, 'b_k'],
      [5, 5, 'r_p']
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(kingBoard, 8, 4)), ['7,4', '8,3', '8,5', '9,4']);

    const advBoard = makeBoard([
      [9, 3, 'r_k'],
      [0, 5, 'b_k'],
      [8, 4, 'r_a']
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(advBoard, 8, 4)), ['7,3', '7,5', '9,5']);
  });

  test('T1.5: Soldier pre-river, post-river, and back-rank movement for Red and Black', () => {
    const board = makeBoard([
      [9, 3, 'r_k'],
      [0, 5, 'b_k'],
      [6, 4, 'r_p'],
      [4, 4, 'r_p'],
      [0, 2, 'r_p'],
      [3, 6, 'b_p'],
      [5, 6, 'b_p'],
      [9, 7, 'b_p']
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(board, 6, 4)), ['5,4']);
    assert.deepEqual(moveTargets(getLegalMoves(board, 4, 4)), ['3,4', '4,3', '4,5']);
    assert.deepEqual(moveTargets(getLegalMoves(board, 0, 2)), ['0,1', '0,3']);
    assert.deepEqual(moveTargets(getLegalMoves(board, 3, 6)), ['4,6']);
    assert.deepEqual(moveTargets(getLegalMoves(board, 5, 6)), ['5,5', '5,7', '6,6']);
    assert.deepEqual(moveTargets(getLegalMoves(board, 9, 7)), ['9,6', '9,8']);
  });

  test('T1.6: check evasion (interpose, capture checker, king escape) and Double-Chariot checkmate', () => {
    const evadeBoard = makeBoard([
      [9, 4, 'r_k'],
      [0, 5, 'b_k'],
      [3, 5, 'b_p'],
      [2, 4, 'b_r'],
      [5, 2, 'r_r'],
      [2, 0, 'r_c'],
      [2, 2, 'r_p']
    ]);
    assert.equal(isKingInCheck(evadeBoard, 'r'), true);
    assert.equal(isKingInCheck(evadeBoard, 'b'), false);
    assert.deepEqual(moveTargets(getLegalMoves(evadeBoard, 5, 2)), ['5,4']);
    assert.deepEqual(moveTargets(getLegalMoves(evadeBoard, 2, 0)), ['2,4']);
    assert.deepEqual(moveTargets(getLegalMoves(evadeBoard, 9, 4)), ['9,3', '9,5']);
    assert.deepEqual(moveTargets(getLegalMoves(evadeBoard, 2, 2)), []);

    const mateBoard = makeBoard([
      [0, 4, 'b_k'],
      [0, 0, 'r_r'],
      [1, 1, 'r_r'],
      [9, 3, 'r_k']
    ]);
    assert.equal(isKingInCheck(mateBoard, 'b'), true);
    assert.equal(isKingInCheck(mateBoard, 'r'), false);
    assert.equal(getAllLegalMoves(mateBoard, 'b').length, 0);
  });

  test('T2.1: Flying-General block across all 4 subcases', () => {
    const pinHorse = makeBoard([
      [9, 4, 'r_k'],
      [0, 4, 'b_k'],
      [5, 4, 'r_h']
    ]);
    assert.equal(areGeneralsFacing(pinHorse), false);
    assert.deepEqual(moveTargets(getLegalMoves(pinHorse, 5, 4)), []);

    const pinSoldier = makeBoard([
      [9, 4, 'r_k'],
      [0, 4, 'b_k'],
      [4, 4, 'r_p']
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(pinSoldier, 4, 4)), ['3,4']);

    const stepIntoFaceOff = makeBoard([
      [9, 3, 'r_k'],
      [0, 4, 'b_k']
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(stepIntoFaceOff, 9, 3)), ['8,3']);

    const directFaceOff = makeBoard([
      [9, 4, 'r_k'],
      [0, 4, 'b_k']
    ]);
    assert.equal(areGeneralsFacing(directFaceOff), true);
    assert.equal(isKingInCheck(directFaceOff, 'r'), true);
    assert.equal(isKingInCheck(directFaceOff, 'b'), true);
  });

  test('T2.2: Horse hobble on all 4 orthogonal legs, all-4-blocked, and corner (0,0) boundary', () => {
    const base: Array<readonly [number, number, string]> = [
      [9, 3, 'r_k'],
      [0, 5, 'b_k'],
      [5, 4, 'r_h']
    ];

    assert.deepEqual(moveTargets(getLegalMoves(makeBoard([...base, [4, 4, 'r_p']]), 5, 4)), [
      '4,2',
      '4,6',
      '6,2',
      '6,6',
      '7,3',
      '7,5'
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(makeBoard([...base, [6, 4, 'b_p']]), 5, 4)), [
      '3,3',
      '3,5',
      '4,2',
      '4,6',
      '6,2',
      '6,6'
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(makeBoard([...base, [5, 3, 'r_p']]), 5, 4)), [
      '3,3',
      '3,5',
      '4,6',
      '6,6',
      '7,3',
      '7,5'
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(makeBoard([...base, [5, 5, 'b_p']]), 5, 4)), [
      '3,3',
      '3,5',
      '4,2',
      '6,2',
      '7,3',
      '7,5'
    ]);
    assert.deepEqual(
      moveTargets(
        getLegalMoves(
          makeBoard([...base, [4, 4, 'r_p'], [6, 4, 'b_p'], [5, 3, 'r_p'], [5, 5, 'b_p']]),
          5,
          4
        )
      ),
      []
    );

    const cornerBoard = makeBoard([
      [9, 3, 'r_k'],
      [0, 5, 'b_k'],
      [0, 0, 'r_h']
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(cornerBoard, 0, 0)), ['1,2', '2,1']);
  });

  test('T2.3: Elephant eye block on all 4 diagonals plus Red and Black river boundaries', () => {
    const base: Array<readonly [number, number, string]> = [
      [9, 3, 'r_k'],
      [0, 5, 'b_k'],
      [7, 4, 'r_e']
    ];
    assert.deepEqual(moveTargets(getLegalMoves(makeBoard([...base, [6, 3, 'r_p']]), 7, 4)), [
      '5,6',
      '9,2',
      '9,6'
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(makeBoard([...base, [6, 5, 'r_p']]), 7, 4)), [
      '5,2',
      '9,2',
      '9,6'
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(makeBoard([...base, [8, 3, 'r_p']]), 7, 4)), [
      '5,2',
      '5,6',
      '9,6'
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(makeBoard([...base, [8, 5, 'r_p']]), 7, 4)), [
      '5,2',
      '5,6',
      '9,2'
    ]);

    const redRiver = makeBoard([
      [9, 3, 'r_k'],
      [0, 5, 'b_k'],
      [5, 2, 'r_e']
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(redRiver, 5, 2)), ['7,0', '7,4']);

    const blackRiver = makeBoard([
      [9, 3, 'r_k'],
      [0, 5, 'b_k'],
      [4, 6, 'b_e']
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(blackRiver, 4, 6)), ['2,4', '2,8']);
  });

  test('T2.4: Cannon 0-screen capture rejection and friendly-behind-screen termination', () => {
    const zeroScreen = makeBoard([
      [9, 3, 'r_k'],
      [0, 5, 'b_k'],
      [5, 0, 'r_c'],
      [5, 3, 'b_p']
    ]);
    assert.deepEqual(
      moveTargets(getLegalMoves(zeroScreen, 5, 0).filter((m) => m.toR === 5)),
      ['5,1', '5,2']
    );

    const friendlyBehind = makeBoard([
      [9, 3, 'r_k'],
      [0, 5, 'b_k'],
      [5, 0, 'r_c'],
      [5, 2, 'b_p'],
      [5, 5, 'r_p'],
      [5, 7, 'b_r']
    ]);
    assert.deepEqual(
      moveTargets(getLegalMoves(friendlyBehind, 5, 0).filter((m) => m.toR === 5)),
      ['5,1']
    );
  });

  test('T2.5: Palace edge bounds for Generals/Advisors and absolute Chariot pin', () => {
    const corners = makeBoard([
      [7, 3, 'r_k'],
      [2, 5, 'b_k'],
      [7, 5, 'r_a'],
      [2, 3, 'b_a']
    ]);
    assert.deepEqual(moveTargets(getLegalMoves(corners, 7, 3)), ['7,4', '8,3']);
    assert.deepEqual(moveTargets(getLegalMoves(corners, 2, 5)), ['1,5', '2,4']);
    assert.deepEqual(moveTargets(getLegalMoves(corners, 7, 5)), ['8,4']);
    assert.deepEqual(moveTargets(getLegalMoves(corners, 2, 3)), ['1,4']);

    const absolutePin = makeBoard([
      [9, 4, 'r_k'],
      [0, 5, 'b_k'],
      [4, 4, 'b_r'],
      [7, 4, 'r_h']
    ]);
    assert.equal(isKingInCheck(absolutePin, 'r'), false);
    assert.deepEqual(moveTargets(getLegalMoves(absolutePin, 7, 4)), []);
  });

  test('T2.6 (M4 Appendix #14): getLegalMoves safely returns [] on OOB and empty squares without throwing', () => {
    for (const [r, c] of [
      [-1, 0],
      [10, 9],
      [0, 9],
      [5, 5]
    ] as const) {
      let result: Move[] | undefined;
      assert.doesNotThrow(() => {
        result = getLegalMoves(INITIAL_BOARD, r, c);
      }, `getLegalMoves(${r}, ${c}) must not throw`);
      assert.deepEqual(result, []);
    }
  });

  test('T2.7: minimal 3-piece stalemate position has 0 legal moves and is not in check', () => {
    const staleBoard = makeBoard([
      [0, 3, 'b_k'],
      [1, 1, 'r_r'],
      [9, 4, 'r_k']
    ]);
    assert.equal(isKingInCheck(staleBoard, 'b'), false);
    assert.equal(getAllLegalMoves(staleBoard, 'b').length, 0);
  });

  test('T2.8 (M2 P-9): 35-ply opaque-box RoomManager Stalemate awards win to trapping side with Elo settlement', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const stalemate35Plies: Move[] = [
      { fromR: 6, fromC: 4, toR: 5, toC: 4 },
      { fromR: 3, fromC: 4, toR: 4, toC: 4 },
      { fromR: 5, fromC: 4, toR: 4, toC: 4 },
      { fromR: 0, fromC: 3, toR: 1, toC: 4 },
      { fromR: 4, fromC: 4, toR: 4, toC: 5 },
      { fromR: 0, fromC: 0, toR: 1, toC: 0 },
      { fromR: 9, fromC: 0, toR: 8, toC: 0 },
      { fromR: 1, fromC: 0, toR: 1, toC: 1 },
      { fromR: 7, fromC: 1, toR: 1, toC: 1 },
      { fromR: 0, fromC: 8, toR: 1, toC: 8 },
      { fromR: 8, fromC: 0, toR: 8, toC: 3 },
      { fromR: 1, fromC: 8, toR: 1, toC: 7 },
      { fromR: 7, fromC: 7, toR: 1, toC: 7 },
      { fromR: 2, fromC: 1, toR: 2, toC: 3 },
      { fromR: 8, fromC: 3, toR: 2, toC: 3 },
      { fromR: 2, fromC: 7, toR: 2, toC: 5 },
      { fromR: 2, fromC: 3, toR: 3, toC: 3 },
      { fromR: 2, fromC: 5, toR: 2, toC: 6 },
      { fromR: 3, fromC: 3, toR: 3, toC: 2 },
      { fromR: 2, fromC: 6, toR: 2, toC: 5 },
      { fromR: 3, fromC: 2, toR: 3, toC: 0 },
      { fromR: 2, fromC: 5, toR: 2, toC: 6 },
      { fromR: 3, fromC: 0, toR: 3, toC: 6 },
      { fromR: 2, fromC: 6, toR: 2, toC: 5 },
      { fromR: 3, fromC: 6, toR: 3, toC: 8 },
      { fromR: 2, fromC: 5, toR: 2, toC: 6 },
      { fromR: 3, fromC: 8, toR: 3, toC: 5 },
      { fromR: 2, fromC: 6, toR: 2, toC: 3 },
      { fromR: 3, fromC: 5, toR: 1, toC: 5 },
      { fromR: 2, fromC: 3, toR: 1, toC: 3 },
      { fromR: 9, fromC: 8, toR: 8, toC: 8 },
      { fromR: 1, fromC: 3, toR: 2, toC: 3 },
      { fromR: 8, fromC: 8, toR: 8, toC: 3 },
      { fromR: 2, fromC: 3, toR: 1, toC: 3 },
      { fromR: 8, fromC: 3, toR: 1, toC: 3 }
    ];

    const { lastBroadcast, gameOver, gameOverPly } = playHttpSequence(rm, stalemate35Plies, [
      '198.51.100.61',
      '198.51.100.62'
    ]);

    assert.ok(lastBroadcast);
    assert.equal(lastBroadcast.inCheck, false, 'Final stalemate position must not be in check');
    assert.equal(getAllLegalMoves(lastBroadcast.board, 'b').length, 0, 'Black must have 0 legal moves');
    assert.ok(gameOver, 'Ply 35 stalemate must emit GAME_OVER');
    assert.equal(gameOverPly, 35);
    assert.equal(gameOver.winner, 'r', 'Stalemate in Xiangqi is Defeat for trapped side Black (winner === r)');
    assert.ok((gameOver.redEloDelta ?? 0) > 0, 'Winner Red must gain positive Elo on stalemate');
    assert.ok((gameOver.blackEloDelta ?? 0) < 0, 'Trapped Black must lose Elo on stalemate');
  });

  test('T2.9 (M3 P-19): 13-ply opaque-box RoomManager 3-fold Perpetual Check awards Loss to checking side', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const perpetualCheck13Plies: Move[] = [
      { fromR: 9, fromC: 0, toR: 8, toC: 0 },
      { fromR: 0, fromC: 3, toR: 1, toC: 4 },
      { fromR: 8, fromC: 0, toR: 8, toC: 3 },
      { fromR: 1, fromC: 4, toR: 2, toC: 5 },
      { fromR: 8, fromC: 3, toR: 0, toC: 3 },
      { fromR: 0, fromC: 4, toR: 1, toC: 4 },
      { fromR: 0, fromC: 3, toR: 1, toC: 3 },
      { fromR: 1, fromC: 4, toR: 0, toC: 4 },
      { fromR: 1, fromC: 3, toR: 0, toC: 3 },
      { fromR: 0, fromC: 4, toR: 1, toC: 4 },
      { fromR: 0, fromC: 3, toR: 1, toC: 3 },
      { fromR: 1, fromC: 4, toR: 0, toC: 4 },
      { fromR: 1, fromC: 3, toR: 0, toC: 3 }
    ];

    const { lastBroadcast, gameOver, gameOverPly } = playHttpSequence(rm, perpetualCheck13Plies, [
      '198.51.100.63',
      '198.51.100.64'
    ]);

    assert.ok(lastBroadcast);
    assert.equal(lastBroadcast.inCheck, true);
    assert.ok(gameOver, 'Ply 13 3-fold perpetual check must emit GAME_OVER');
    assert.equal(gameOverPly, 13, 'Perpetual check must trigger on Ply 13 (3rd repetition)');
    assert.equal(gameOver.winner, 'b', 'Checking side Red must lose on 3-fold perpetual check (winner === b)');
  });

  test('T2.10 (M3 P-19): Checkmate is evaluated BEFORE Perpetual Check when 4th consecutive check delivers mate', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    // Distinct FENs on Checks #1, #2, #3 (via Black pawn advances) so 3-fold repetition never triggers early;
    // Check #4 on (0,3) delivers genuine checkmate after Black Cannon plugs (1,4).
    const mateOnFourthCheck: Move[] = [
      { fromR: 9, fromC: 0, toR: 8, toC: 0 },
      { fromR: 2, fromC: 7, toR: 2, toC: 4 },
      { fromR: 8, fromC: 0, toR: 8, toC: 3 },
      { fromR: 0, fromC: 3, toR: 1, toC: 4 },
      { fromR: 8, fromC: 3, toR: 5, toC: 3 },
      { fromR: 1, fromC: 4, toR: 2, toC: 5 },
      { fromR: 9, fromC: 8, toR: 8, toC: 8 },
      { fromR: 3, fromC: 8, toR: 4, toC: 8 },
      { fromR: 8, fromC: 8, toR: 8, toC: 3 },
      { fromR: 4, fromC: 8, toR: 5, toC: 8 },
      // Check #1 at (0,3)
      { fromR: 5, fromC: 3, toR: 0, toC: 3 },
      { fromR: 0, fromC: 4, toR: 1, toC: 4 },
      { fromR: 0, fromC: 3, toR: 4, toC: 3 },
      { fromR: 1, fromC: 4, toR: 0, toC: 4 },
      { fromR: 4, fromC: 3, toR: 5, toC: 3 },
      { fromR: 5, fromC: 8, toR: 5, toC: 7 },
      // Check #2 at (0,3)
      { fromR: 5, fromC: 3, toR: 0, toC: 3 },
      { fromR: 0, fromC: 4, toR: 1, toC: 4 },
      { fromR: 0, fromC: 3, toR: 4, toC: 3 },
      { fromR: 1, fromC: 4, toR: 0, toC: 4 },
      { fromR: 4, fromC: 3, toR: 5, toC: 3 },
      { fromR: 5, fromC: 7, toR: 5, toC: 6 },
      // Check #3 at (0,3)
      { fromR: 5, fromC: 3, toR: 0, toC: 3 },
      { fromR: 0, fromC: 4, toR: 1, toC: 4 },
      { fromR: 0, fromC: 3, toR: 4, toC: 3 },
      { fromR: 1, fromC: 4, toR: 0, toC: 4 },
      { fromR: 4, fromC: 3, toR: 5, toC: 3 },
      { fromR: 2, fromC: 4, toR: 1, toC: 4 },
      // Check #4 at (0,3) -> Checkmate!
      { fromR: 5, fromC: 3, toR: 0, toC: 3 }
    ];

    const { lastBroadcast, gameOver, gameOverPly } = playHttpSequence(rm, mateOnFourthCheck, [
      '198.51.100.65',
      '198.51.100.66'
    ]);

    assert.ok(lastBroadcast);
    assert.equal(lastBroadcast.inCheck, true, 'Final ply must be check');
    assert.equal(getAllLegalMoves(lastBroadcast.board, 'b').length, 0, 'Final ply must be genuine checkmate');
    assert.ok(gameOver, 'Checkmate must emit GAME_OVER');
    assert.equal(gameOverPly, mateOnFourthCheck.length, 'Game must end strictly on the checkmating ply');
    assert.equal(
      gameOver.winner,
      'r',
      'Checkmate must take priority over perpetual check (winner === r, never draw or b)'
    );
  });
});
