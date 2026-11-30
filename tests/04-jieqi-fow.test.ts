import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  createInitialJieqiGame,
  createInitialJieqiVisibleBoard,
  executeJieqiMove,
  getAllJieqiLegalMoves,
  getJieqiLegalMoves,
  isPieceHidden
} from '../lib/jieqi-rules';
import { RoomManager } from '../server/room-manager';
import {
  connectFakeWs,
  createTwoPlayerWsRoom,
  makeBoard,
  moveTargets
} from './helpers/room-harness';

const EXPECTED_RED_POOL = [
  'r_a',
  'r_a',
  'r_c',
  'r_c',
  'r_e',
  'r_e',
  'r_h',
  'r_h',
  'r_p',
  'r_p',
  'r_p',
  'r_p',
  'r_p',
  'r_r',
  'r_r'
];

const EXPECTED_BLACK_POOL = [
  'b_a',
  'b_a',
  'b_c',
  'b_c',
  'b_e',
  'b_e',
  'b_h',
  'b_h',
  'b_p',
  'b_p',
  'b_p',
  'b_p',
  'b_p',
  'b_r',
  'b_r'
];

describe('Suite 04: Jieqi (Co Up) Rules & Per-Recipient Fog-of-War Redaction', () => {
  test('T1.1: initial Jieqi board has 30 hidden pieces (15 r_u + 15 b_u), 2 face-up Generals, and matches createInitialJieqiVisibleBoard', () => {
    const { board } = createInitialJieqiGame();
    const visible = createInitialJieqiVisibleBoard();
    assert.deepEqual(board, visible);

    let redHidden = 0;
    let blackHidden = 0;
    for (let r = 0; r < 10; r += 1) {
      for (let c = 0; c < 9; c += 1) {
        if (board[r][c] === 'r_u') redHidden += 1;
        if (board[r][c] === 'b_u') blackHidden += 1;
      }
    }
    assert.equal(redHidden, 15);
    assert.equal(blackHidden, 15);
    assert.equal(board[9][4], 'r_k');
    assert.equal(board[0][4], 'b_k');
  });

  test('T1.2: initial hiddenBoard holds exact 15-piece multiset per side and null on Generals/empty cells', () => {
    const { board, hiddenBoard } = createInitialJieqiGame();
    const redPool: string[] = [];
    const blackPool: string[] = [];

    for (let r = 0; r < 10; r += 1) {
      for (let c = 0; c < 9; c += 1) {
        const vis = board[r][c];
        const hid = hiddenBoard[r][c];
        if (vis === 'r_u') {
          assert.ok(hid && hid.startsWith('r_'), `Expected Red hidden piece at (${r},${c})`);
          redPool.push(hid);
        } else if (vis === 'b_u') {
          assert.ok(hid && hid.startsWith('b_'), `Expected Black hidden piece at (${r},${c})`);
          blackPool.push(hid);
        } else {
          assert.equal(hid, null, `Non-hidden square (${r},${c}) must have null hiddenBoard entry`);
        }
      }
    }

    assert.deepEqual(redPool.sort(), EXPECTED_RED_POOL);
    assert.deepEqual(blackPool.sort(), EXPECTED_BLACK_POOL);
  });

  test('T1.3: opening Jieqi position yields 46 legal moves for both Red and Black', () => {
    const { board } = createInitialJieqiGame();
    assert.equal(getAllJieqiLegalMoves(board, 'r').length, 46);
    assert.equal(getAllJieqiLegalMoves(board, 'b').length, 46);
  });

  test('T1.4: deterministic executeJieqiMove reveals true hidden piece, clears hiddenBoard, and applies revealed geometry', () => {
    const board = createInitialJieqiVisibleBoard();
    const hiddenBoard: (string | null)[][] = Array.from({ length: 10 }, () =>
      Array<string | null>(9).fill(null)
    );
    hiddenBoard[6][0] = 'r_r';

    // Before flip, (6,0) uses Soldier initial role -> forward 1 only.
    assert.deepEqual(moveTargets(getJieqiLegalMoves(board, 6, 0)), ['5,0']);

    const res = executeJieqiMove(board, hiddenBoard, { fromR: 6, fromC: 0, toR: 5, toC: 0 });
    assert.equal(res.revealedPiece, 'r_r');
    assert.equal(res.newBoard[5][0], 'r_r');
    assert.equal(res.newBoard[6][0], null);
    assert.equal(isPieceHidden(res.newBoard[5][0]), false);
    assert.equal(res.newHiddenBoard[6][0], null);

    // After flip, (5,0) moves as a Chariot across row 5 and col 0.
    const postFlipTargets = moveTargets(getJieqiLegalMoves(res.newBoard, 5, 0));
    assert.ok(postFlipTargets.includes('5,8'), 'Revealed Chariot must slide across row 5');
    assert.ok(postFlipTargets.includes('3,0'), 'Revealed Chariot must capture b_u at (3,0)');
    assert.ok(postFlipTargets.includes('6,0'), 'Revealed Chariot must retreat to (6,0)');
  });

  test('T1.5: getJieqiLegalMoves on empty square (5,5) returns []', () => {
    const board = createInitialJieqiVisibleBoard();
    assert.deepEqual(getJieqiLegalMoves(board, 5, 5), []);
  });

  test('T2.1 (M3 P-12): revealed Jieqi Advisor moves freely outside palace and across river', () => {
    const redPalaceAdvisor = makeBoard([
      [9, 4, 'r_k'],
      [0, 5, 'b_k'],
      [7, 3, 'r_a']
    ]);
    assert.deepEqual(moveTargets(getJieqiLegalMoves(redPalaceAdvisor, 7, 3)), [
      '6,2',
      '6,4',
      '8,2',
      '8,4'
    ]);

    const redRiverAdvisor = makeBoard([
      [9, 4, 'r_k'],
      [0, 5, 'b_k'],
      [5, 4, 'r_a']
    ]);
    assert.deepEqual(moveTargets(getJieqiLegalMoves(redRiverAdvisor, 5, 4)), [
      '4,3',
      '4,5',
      '6,3',
      '6,5'
    ]);

    const blackPalaceAdvisor = makeBoard([
      [0, 4, 'b_k'],
      [9, 3, 'r_k'],
      [2, 5, 'b_a']
    ]);
    assert.deepEqual(moveTargets(getJieqiLegalMoves(blackPalaceAdvisor, 2, 5)), [
      '1,4',
      '1,6',
      '3,4',
      '3,6'
    ]);
  });

  test('T2.2 (M3 P-12): revealed Jieqi Elephant crosses river freely while respecting eye block', () => {
    const redRiverElephant = makeBoard([
      [9, 4, 'r_k'],
      [0, 5, 'b_k'],
      [5, 2, 'r_e']
    ]);
    assert.deepEqual(moveTargets(getJieqiLegalMoves(redRiverElephant, 5, 2)), [
      '3,0',
      '3,4',
      '7,0',
      '7,4'
    ]);

    const blockedEyeElephant = makeBoard([
      [9, 4, 'r_k'],
      [0, 5, 'b_k'],
      [5, 2, 'r_e'],
      [4, 3, 'b_p']
    ]);
    assert.deepEqual(moveTargets(getJieqiLegalMoves(blockedEyeElephant, 5, 2)), [
      '3,0',
      '7,0',
      '7,4'
    ]);

    const blackRiverElephant = makeBoard([
      [0, 4, 'b_k'],
      [9, 3, 'r_k'],
      [4, 6, 'b_e']
    ]);
    assert.deepEqual(moveTargets(getJieqiLegalMoves(blackRiverElephant, 4, 6)), [
      '2,4',
      '2,8',
      '6,4',
      '6,8'
    ]);
  });

  test('T2.3 (M2 P-4/T6): 2-ply Jieqi FOW redacts unflipped captures for victim & spectators while revealing already-flipped captures across MOVE_BROADCAST, ROOM_JOINED, ROOM_STATE, and reconnect', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { roomCode, redWs, blackWs, redToken, blackToken, redName, blackName } =
      createTwoPlayerWsRoom(rm, {
        variant: 'jieqi',
        hostIp: '198.51.100.71',
        guestIp: '198.51.100.72'
      });

    // Join Live Spectator before Ply 1.
    const liveSpecWs = connectFakeWs(rm, '198.51.100.73');
    liveSpecWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: 'LiveSpec',
      asSpectator: true
    });
    assert.equal(liveSpecWs.findLast('ROOM_JOINED')?.isSpectator, true);

    redWs.drain();
    blackWs.drain();
    liveSpecWs.drain();

    // Ply 1: Red Cannon-role (7,1)->(0,1) captures unflipped Black 'b_u' (shuffle-invariant legal, never check).
    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 7, fromC: 1, toR: 0, toC: 1 }
    });

    const mb1Red = redWs.findLast('MOVE_BROADCAST');
    const mb1Black = blackWs.findLast('MOVE_BROADCAST');
    const mb1Spec = liveSpecWs.findLast('MOVE_BROADCAST');
    assert.ok(mb1Red && mb1Black && mb1Spec, 'All three viewers must receive Ply 1 MOVE_BROADCAST');

    const redRevealed = mb1Red.revealedPiece;
    const blackCapturedActual = mb1Red.capturedActualPiece;
    assert.ok(redRevealed && /^r_[rheapc]$/.test(redRevealed), `Expected revealed Red piece, got ${String(redRevealed)}`);
    assert.ok(
      blackCapturedActual && /^b_[rheapc]$/.test(blackCapturedActual),
      `Capturer Red must see true captured piece, got ${String(blackCapturedActual)}`
    );
    assert.equal(mb1Red.capturedPiece, 'b_u');
    assert.equal(mb1Red.lastMoveRecord.capturedActual, blackCapturedActual);

    // Victim Black and Live Spectator MUST see 'b_u' (masked!), NOT the true captured piece.
    assert.equal(
      mb1Black.capturedActualPiece,
      'b_u',
      'Victim Black must not learn identity of unflipped captured piece in MOVE_BROADCAST.capturedActualPiece'
    );
    assert.equal(
      mb1Black.lastMoveRecord.capturedActual,
      'b_u',
      'Victim Black must not learn identity of unflipped captured piece in lastMoveRecord.capturedActual'
    );
    assert.equal(
      mb1Spec.capturedActualPiece,
      'b_u',
      'Live Spectator must see masked b_u in MOVE_BROADCAST.capturedActualPiece'
    );
    assert.equal(
      mb1Spec.lastMoveRecord.capturedActual,
      'b_u',
      'Live Spectator must see masked b_u in lastMoveRecord.capturedActual'
    );

    redWs.drain();
    blackWs.drain();
    liveSpecWs.drain();

    // Ply 2: Black Chariot-role (0,0)->(0,1) captures Red's ALREADY-REVEALED piece.
    blackWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 0, fromC: 0, toR: 0, toC: 1 }
    });

    const mb2Red = redWs.findLast('MOVE_BROADCAST');
    const mb2Black = blackWs.findLast('MOVE_BROADCAST');
    const mb2Spec = liveSpecWs.findLast('MOVE_BROADCAST');
    assert.ok(mb2Red && mb2Black && mb2Spec, 'All three viewers must receive Ply 2 MOVE_BROADCAST');

    // Already-revealed capture MUST remain visible to Red, Black, and Live Spectator.
    for (const [label, mb] of [
      ['Red', mb2Red],
      ['Black', mb2Black],
      ['LiveSpec', mb2Spec]
    ] as const) {
      assert.equal(mb.capturedPiece, redRevealed, `${label} must see capturedPiece === ${redRevealed}`);
      assert.equal(
        mb.capturedActualPiece,
        redRevealed,
        `${label} must see already-revealed capturedActualPiece === ${redRevealed}`
      );
      assert.equal(
        mb.lastMoveRecord.capturedActual,
        redRevealed,
        `${label} must see already-revealed lastMoveRecord.capturedActual === ${redRevealed}`
      );
    }

    redWs.drain();
    blackWs.drain();
    liveSpecWs.drain();

    // Late-Joining Spectator triggers ROOM_JOINED (LateSpec) + ROOM_STATE (all 4 viewers).
    const lateSpecWs = connectFakeWs(rm, '198.51.100.74');
    lateSpecWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: 'LateSpec',
      asSpectator: true
    });

    const lateJoined = lateSpecWs.findLast('ROOM_JOINED');
    const lateState = lateSpecWs.findLast('ROOM_STATE');
    const liveState = liveSpecWs.findLast('ROOM_STATE');
    const blackState = blackWs.findLast('ROOM_STATE');
    const redState = redWs.findLast('ROOM_STATE');

    assert.ok(lateJoined && lateState && liveState && blackState && redState);
    assert.equal(lateJoined.roomState.moveHistory.length, 2);

    // Move 0 (unflipped b_u capture): visible ONLY to Red, masked to 'b_u' for Black & both Spectators.
    assert.equal(redState.roomState.moveHistory[0].capturedActual, blackCapturedActual);
    assert.equal(blackState.roomState.moveHistory[0].capturedActual, 'b_u');
    assert.equal(liveState.roomState.moveHistory[0].capturedActual, 'b_u');
    assert.equal(lateJoined.roomState.moveHistory[0].capturedActual, 'b_u');
    assert.equal(lateState.roomState.moveHistory[0].capturedActual, 'b_u');

    // Move 1 (already-revealed Red piece capture): visible to ALL viewers.
    assert.equal(redState.roomState.moveHistory[1].capturedActual, redRevealed);
    assert.equal(blackState.roomState.moveHistory[1].capturedActual, redRevealed);
    assert.equal(liveState.roomState.moveHistory[1].capturedActual, redRevealed);
    assert.equal(lateJoined.roomState.moveHistory[1].capturedActual, redRevealed);
    assert.equal(lateState.roomState.moveHistory[1].capturedActual, redRevealed);

    // Token reconnect FOW preservation for Black (masked) and Red (visible).
    const blackReconnectWs = connectFakeWs(rm, '198.51.100.75');
    blackReconnectWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: blackName,
      playerToken: blackToken
    });
    const blackRejoined = blackReconnectWs.findLast('ROOM_JOINED');
    assert.ok(blackRejoined);
    assert.equal(
      blackRejoined.roomState.moveHistory[0].capturedActual,
      'b_u',
      'Reconnecting Black must still receive masked b_u in moveHistory[0].capturedActual'
    );
    assert.equal(blackRejoined.roomState.moveHistory[1].capturedActual, redRevealed);

    const redReconnectWs = connectFakeWs(rm, '198.51.100.76');
    redReconnectWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: redName,
      playerToken: redToken
    });
    const redRejoined = redReconnectWs.findLast('ROOM_JOINED');
    assert.ok(redRejoined);
    assert.equal(
      redRejoined.roomState.moveHistory[0].capturedActual,
      blackCapturedActual,
      'Reconnecting Red must retain visibility of its own captured hidden piece'
    );
    assert.equal(redRejoined.roomState.moveHistory[1].capturedActual, redRevealed);
  });

  test('T2.4 (M2 P-4/T6 symmetric): Black capturing unflipped Red r_u reveals identity only to Black while masking to r_u for victim Red and spectators', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { roomCode, redWs, blackWs, redToken, blackToken, redName, blackName } =
      createTwoPlayerWsRoom(rm, {
        variant: 'jieqi',
        hostIp: '198.51.100.81',
        guestIp: '198.51.100.82'
      });

    const liveSpecWs = connectFakeWs(rm, '198.51.100.83');
    liveSpecWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: 'SymLiveSpec',
      asSpectator: true
    });
    assert.equal(liveSpecWs.findLast('ROOM_JOINED')?.isSpectator, true);

    redWs.drain();
    blackWs.drain();
    liveSpecWs.drain();

    // Ply 1: Red Soldier-role (6,0)->(5,0) flips col 0 (never checks Black General at (0,4) for any piece type).
    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 6, fromC: 0, toR: 5, toC: 0 }
    });
    assert.ok(blackWs.findLast('MOVE_BROADCAST'), 'Ply 1 Red move must succeed');

    redWs.drain();
    blackWs.drain();
    liveSpecWs.drain();

    // Ply 2: Black Cannon-role (2,7)->(9,7) jumps over (7,7) r_u to capture unflipped Red r_u at (9,7).
    blackWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 2, fromC: 7, toR: 9, toC: 7 }
    });

    const mb2Red = redWs.findLast('MOVE_BROADCAST');
    const mb2Black = blackWs.findLast('MOVE_BROADCAST');
    const mb2Spec = liveSpecWs.findLast('MOVE_BROADCAST');
    assert.ok(mb2Red && mb2Black && mb2Spec, 'All three viewers must receive Ply 2 MOVE_BROADCAST');

    const redCapturedActual = mb2Black.capturedActualPiece;
    assert.ok(
      redCapturedActual && /^r_[rheapc]$/.test(redCapturedActual),
      `Capturer Black must see true captured Red piece, got ${String(redCapturedActual)}`
    );
    assert.notEqual(redCapturedActual, 'r_u');
    assert.equal(mb2Black.capturedPiece, 'r_u');
    assert.equal(mb2Black.lastMoveRecord.capturedActual, redCapturedActual);

    // Victim Red and Live Spectator MUST see masked 'r_u', never the true hidden Red piece identity.
    assert.equal(
      mb2Red.capturedActualPiece,
      'r_u',
      'Victim Red must see masked r_u in MOVE_BROADCAST.capturedActualPiece'
    );
    assert.equal(
      mb2Red.lastMoveRecord.capturedActual,
      'r_u',
      'Victim Red must see masked r_u in lastMoveRecord.capturedActual'
    );
    assert.equal(
      mb2Spec.capturedActualPiece,
      'r_u',
      'Live Spectator must see masked r_u in MOVE_BROADCAST.capturedActualPiece'
    );
    assert.equal(
      mb2Spec.lastMoveRecord.capturedActual,
      'r_u',
      'Live Spectator must see masked r_u in lastMoveRecord.capturedActual'
    );

    // Verify reconnect preserves symmetric FOW masking for Red and visibility for Black.
    const redReconnectWs = connectFakeWs(rm, '198.51.100.84');
    redReconnectWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: redName,
      playerToken: redToken
    });
    const redRejoined = redReconnectWs.findLast('ROOM_JOINED');
    assert.ok(redRejoined);
    assert.equal(
      redRejoined.roomState.moveHistory[1].capturedActual,
      'r_u',
      'Reconnecting victim Red must still receive masked r_u in moveHistory[1].capturedActual'
    );

    const blackReconnectWs = connectFakeWs(rm, '198.51.100.85');
    blackReconnectWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: blackName,
      playerToken: blackToken
    });
    const blackRejoined = blackReconnectWs.findLast('ROOM_JOINED');
    assert.ok(blackRejoined);
    assert.equal(
      blackRejoined.roomState.moveHistory[1].capturedActual,
      redCapturedActual,
      'Reconnecting capturer Black must retain true captured Red piece identity'
    );
  });
});
