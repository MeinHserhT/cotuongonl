import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { RoomManager } from '../server/room-manager';
import type { ClientMessage } from '../lib/multiplayer-types';
import {
  connectFakeWs,
  createTwoPlayerHttpRoom,
  createTwoPlayerWsRoom,
  filterMessages,
  findLastMessage
} from './helpers/room-harness';

describe('Suite 02: Room Move Ownership, Hijack Prevention & Forged Payload Sanitization', () => {
  test('T1.1 (T2/P-2): Red attempting Black Chariot (0,0)->(1,0) on Red turn returns ERROR with board and turn unchanged', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, { variant: 'standard' });

    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 0, fromC: 0, toR: 1, toC: 0 }
    });

    const err = redWs.findLast('ERROR');
    assert.ok(err, 'Red must receive ERROR when attempting to move Black piece');
    assert.ok(err.message.length > 0);
    assert.equal(redWs.filterByType('MOVE_BROADCAST').length, 0, 'No MOVE_BROADCAST on rejected hijack');
    assert.equal(blackWs.filterByType('MOVE_BROADCAST').length, 0, 'Opponent must receive no MOVE_BROADCAST');

    redWs.drain();
    blackWs.drain();

    // Verify turn is still Red and Black Chariot at (0,0) was untouched by playing a valid Red move.
    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 6, fromC: 0, toR: 5, toC: 0 }
    });
    const mb = redWs.findLast('MOVE_BROADCAST');
    assert.ok(mb, 'Red must still own turn and be able to make a valid move');
    assert.equal(mb.moveCount, 1);
    assert.equal(mb.board[0][0], 'b_r', 'Black Chariot must remain at (0,0)');
    assert.equal(mb.board[1][0], null, '(1,0) must remain empty');
    assert.equal(mb.board[5][0], 'r_p');
    assert.equal(mb.turn, 'b');
  });

  test('T1.2: valid alternating Red and Black opening moves succeed and update board, turn, and moveCount', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, { variant: 'standard' });

    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 7, fromC: 1, toR: 7, toC: 4 }
    });
    const mb1Red = redWs.findLast('MOVE_BROADCAST');
    const mb1Black = blackWs.findLast('MOVE_BROADCAST');
    assert.ok(mb1Red && mb1Black, 'Both players must receive Red MOVE_BROADCAST');
    assert.equal(mb1Red.turn, 'b');
    assert.equal(mb1Red.moveCount, 1);
    assert.equal(mb1Red.byColor, 'r');
    assert.equal(mb1Red.board[7][4], 'r_c');
    assert.equal(mb1Red.board[7][1], null);
    assert.equal(mb1Red.board[0][0], 'b_r');

    redWs.drain();
    blackWs.drain();

    blackWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 0, fromC: 1, toR: 2, toC: 2 }
    });
    const mb2Red = redWs.findLast('MOVE_BROADCAST');
    const mb2Black = blackWs.findLast('MOVE_BROADCAST');
    assert.ok(mb2Red && mb2Black, 'Both players must receive Black MOVE_BROADCAST');
    assert.equal(mb2Black.turn, 'r');
    assert.equal(mb2Black.moveCount, 2);
    assert.equal(mb2Black.byColor, 'b');
    assert.equal(mb2Black.board[2][2], 'b_h');
    assert.equal(mb2Black.board[0][1], null);
  });

  test('T1.3 (T2/P-2): Black attempting Red Chariot (9,0)->(8,0) on Black turn returns ERROR with board unchanged', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, { variant: 'standard' });

    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 6, fromC: 0, toR: 5, toC: 0 }
    });
    redWs.drain();
    blackWs.drain();

    blackWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 9, fromC: 0, toR: 8, toC: 0 }
    });
    assert.ok(blackWs.findLast('ERROR'), 'Black must receive ERROR when attempting to move Red piece');
    assert.equal(blackWs.filterByType('MOVE_BROADCAST').length, 0);
    assert.equal(redWs.filterByType('MOVE_BROADCAST').length, 0);

    blackWs.drain();
    redWs.drain();

    blackWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 0, fromC: 0, toR: 1, toC: 0 }
    });
    const mb = blackWs.findLast('MOVE_BROADCAST');
    assert.ok(mb, 'Black must still hold turn after rejected hijack');
    assert.equal(mb.moveCount, 2);
    assert.equal(mb.board[9][0], 'r_r', 'Red Chariot must remain at (9,0)');
    assert.equal(mb.board[8][0], null, '(8,0) must remain empty');
    assert.equal(mb.board[1][0], 'b_r');
  });

  test('T1.4: attempting to move an empty square (4,0)->(5,0) returns ERROR without changing turn', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, { variant: 'standard' });

    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 4, fromC: 0, toR: 5, toC: 0 }
    });
    assert.ok(redWs.findLast('ERROR'));
    assert.equal(redWs.filterByType('MOVE_BROADCAST').length, 0);
    assert.equal(blackWs.filterByType('MOVE_BROADCAST').length, 0);

    redWs.drain();
    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 6, fromC: 2, toR: 5, toC: 2 }
    });
    const mb = redWs.findLast('MOVE_BROADCAST');
    assert.ok(mb);
    assert.equal(mb.moveCount, 1);
    assert.equal(mb.turn, 'b');
  });

  test('T1.5: moving out of turn is rejected for both Black on Red turn and Red on Black turn', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, { variant: 'standard' });

    blackWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 0, fromC: 0, toR: 1, toC: 0 }
    });
    assert.ok(blackWs.findLast('ERROR'), 'Black moving on Red turn must get ERROR');
    assert.equal(redWs.filterByType('MOVE_BROADCAST').length, 0);
    blackWs.drain();

    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 6, fromC: 0, toR: 5, toC: 0 }
    });
    assert.ok(redWs.findLast('MOVE_BROADCAST'));
    redWs.drain();
    blackWs.drain();

    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 6, fromC: 2, toR: 5, toC: 2 }
    });
    assert.ok(redWs.findLast('ERROR'), 'Red moving on Black turn must get ERROR');
    assert.equal(blackWs.filterByType('MOVE_BROADCAST').length, 0);
  });

  test('T2.1 (Jieqi): Red attempting Black face-down b_u pieces returns ERROR and keeps them unflipped', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, { variant: 'jieqi' });

    for (const move of [
      { fromR: 0, fromC: 0, toR: 1, toC: 0 },
      { fromR: 3, fromC: 0, toR: 4, toC: 0 }
    ]) {
      redWs.drain();
      blackWs.drain();
      redWs.sendJson({ type: 'MOVE_MAKE', move });
      assert.ok(redWs.findLast('ERROR'), 'Red hijacking Black b_u must get ERROR');
      assert.equal(redWs.filterByType('MOVE_BROADCAST').length, 0);
      assert.equal(blackWs.filterByType('MOVE_BROADCAST').length, 0);
    }

    redWs.drain();
    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 6, fromC: 0, toR: 5, toC: 0 }
    });
    const mb = redWs.findLast('MOVE_BROADCAST');
    assert.ok(mb);
    assert.equal(mb.board[0][0], 'b_u', 'Black (0,0) must remain unflipped b_u');
    assert.equal(mb.board[3][0], 'b_u', 'Black (3,0) must remain unflipped b_u');
  });

  test('T2.2 (Jieqi): Black attempting Red face-down r_u and newly revealed Red piece returns ERROR', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, { variant: 'jieqi' });

    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 6, fromC: 0, toR: 5, toC: 0 }
    });
    const redMb = redWs.findLast('MOVE_BROADCAST');
    assert.ok(redMb);
    const revealedRedPiece = redMb.board[5][0];
    assert.ok(revealedRedPiece && revealedRedPiece.startsWith('r_') && revealedRedPiece !== 'r_u');

    redWs.drain();
    blackWs.drain();

    // Attempt Red unflipped piece at (9,0).
    blackWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 9, fromC: 0, toR: 8, toC: 0 }
    });
    assert.ok(blackWs.findLast('ERROR'), 'Black hijacking Red r_u must get ERROR');
    assert.equal(redWs.filterByType('MOVE_BROADCAST').length, 0);

    blackWs.drain();
    // Attempt Red newly revealed piece at (5,0).
    blackWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 5, fromC: 0, toR: 4, toC: 0 }
    });
    assert.ok(blackWs.findLast('ERROR'), 'Black hijacking revealed Red piece must get ERROR');
    assert.equal(redWs.filterByType('MOVE_BROADCAST').length, 0);

    blackWs.drain();
    blackWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 0, fromC: 0, toR: 1, toC: 0 }
    });
    const blackMb = blackWs.findLast('MOVE_BROADCAST');
    assert.ok(blackMb);
    assert.equal(blackMb.board[9][0], 'r_u', 'Red (9,0) must stay unflipped');
    assert.equal(blackMb.board[5][0], revealedRedPiece, 'Red revealed piece must remain at (5,0)');
  });

  test('T2.3: forged extra keys (revealedPiece, 3KB pad, __proto__, constructor) on MOVE_MAKE.move are stripped safely', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, { variant: 'jieqi' });

    const forgedRaw =
      '{"type":"MOVE_MAKE","move":{"fromR":9,"fromC":4,"toR":8,"toC":4,' +
      '"revealedPiece":"r_r","pad":"' +
      'X'.repeat(3000) +
      '","__proto__":{"polluted":true},"constructor":{"polluted":true}}}';
    redWs.sendRaw(forgedRaw);

    const mb = blackWs.findLast('MOVE_BROADCAST');
    assert.ok(mb, 'Valid King move with stripped extra keys must broadcast');
    assert.deepEqual(Object.keys(mb.move).sort(), ['fromC', 'fromR', 'toC', 'toR']);
    assert.deepEqual(Object.keys(mb.lastMoveRecord.move).sort(), ['fromC', 'fromR', 'toC', 'toR']);
    assert.equal(mb.revealedPiece, null, 'Forged revealedPiece must not survive on non-flip King move');
    assert.equal(mb.lastMoveRecord.revealedPiece, null);
    assert.equal(mb.board[8][4], 'r_k');
    assert.ok(
      JSON.stringify(mb).length < 2_000,
      `Broadcast must strip 3KB forged pad (got ${JSON.stringify(mb).length} bytes)`
    );
    assert.equal(({} as Record<string, unknown>).polluted, undefined, 'Object.prototype must not be polluted');
  });

  test('T2.4: spectator MOVE_MAKE is ignored with zero MOVE_BROADCAST', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { roomCode, redWs, blackWs } = createTwoPlayerWsRoom(rm, { variant: 'standard' });
    const specWs = connectFakeWs(rm, '198.51.100.33');
    specWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: 'SpectatorOne',
      asSpectator: true
    });
    assert.equal(specWs.findLast('ROOM_JOINED')?.isSpectator, true);

    redWs.drain();
    blackWs.drain();
    specWs.drain();

    specWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 6, fromC: 0, toR: 5, toC: 0 }
    });
    assert.equal(redWs.filterByType('MOVE_BROADCAST').length, 0);
    assert.equal(blackWs.filterByType('MOVE_BROADCAST').length, 0);
    assert.equal(specWs.filterByType('MOVE_BROADCAST').length, 0);

    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 6, fromC: 0, toR: 5, toC: 0 }
    });
    assert.equal(specWs.filterByType('MOVE_BROADCAST').length, 1, 'Legitimate Red move still succeeds');
  });

  test('T2.5: OOB, fractional, NaN, null coords, illegal geometry, pre-start, and post-game-over MOVE_MAKE are rejected cleanly', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    // Pre-start MOVE_MAKE must be ignored without crash or broadcast.
    const soloHost = connectFakeWs(rm, '198.51.100.41');
    soloHost.sendJson({
      type: 'ROOM_CREATE',
      hostName: 'SoloHost',
      timeLimit: 900,
      isPublic: false,
      variant: 'standard'
    });
    assert.ok(soloHost.findLast('ROOM_JOINED'));
    soloHost.drain();
    soloHost.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 6, fromC: 0, toR: 5, toC: 0 }
    });
    assert.equal(soloHost.filterByType('MOVE_BROADCAST').length, 0);

    // Active game malformed coordinates & illegal geometry.
    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, {
      variant: 'standard',
      hostIp: '198.51.100.42',
      guestIp: '198.51.100.43'
    });

    const malformedMoves: Array<unknown> = [
      null,
      { fromR: -1, fromC: 0, toR: 5, toC: 0 },
      { fromR: 6, fromC: 0, toR: 10, toC: 0 },
      { fromR: 6, fromC: 0, toR: 5, toC: 9 },
      { fromR: 6.5, fromC: 0, toR: 5, toC: 0 },
      { fromR: Number.NaN, fromC: 0, toR: 5, toC: 0 }
    ];
    for (const badMove of malformedMoves) {
      redWs.drain();
      blackWs.drain();
      redWs.sendJson({ type: 'MOVE_MAKE', move: badMove } as unknown as ClientMessage);
      assert.ok(redWs.findLast('ERROR'), 'Malformed move coordinate must return ERROR');
      assert.equal(blackWs.filterByType('MOVE_BROADCAST').length, 0);
    }

    // Illegal diagonal Chariot move for own piece.
    redWs.drain();
    blackWs.drain();
    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 9, fromC: 0, toR: 5, toC: 5 }
    });
    assert.ok(redWs.findLast('ERROR'), 'Illegal geometry for own piece must return ERROR');
    assert.equal(blackWs.filterByType('MOVE_BROADCAST').length, 0);

    // Post-game-over MOVE_MAKE must produce zero MOVE_BROADCAST.
    blackWs.sendJson({ type: 'RESIGN' });
    assert.ok(redWs.findLast('GAME_OVER'));
    redWs.drain();
    blackWs.drain();

    redWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 6, fromC: 0, toR: 5, toC: 0 }
    });
    assert.equal(redWs.filterByType('MOVE_BROADCAST').length, 0);
    assert.equal(blackWs.filterByType('MOVE_BROADCAST').length, 0);
  });

  test('T2.6: HTTP polling transport enforces identical move-hijack rejection', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { redClientId, blackClientId, redIp, blackIp } = createTwoPlayerHttpRoom(rm, {
      variant: 'standard',
      hostIp: '198.51.100.51',
      guestIp: '198.51.100.52'
    });

    const hijackOut = rm.handleHttpPoll(
      redClientId,
      [{ type: 'MOVE_MAKE', move: { fromR: 0, fromC: 0, toR: 1, toC: 0 } }],
      redIp
    );
    assert.ok(findLastMessage(hijackOut, 'ERROR'), 'HTTP poll hijack must return ERROR');
    assert.equal(filterMessages(hijackOut, 'MOVE_BROADCAST').length, 0);

    const blackDrain = rm.handleHttpPoll(blackClientId, [], blackIp);
    assert.equal(filterMessages(blackDrain, 'MOVE_BROADCAST').length, 0);

    const validOut = rm.handleHttpPoll(
      redClientId,
      [{ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 4, toR: 5, toC: 4 } }],
      redIp
    );
    const mb = findLastMessage(validOut, 'MOVE_BROADCAST');
    assert.ok(mb, 'Subsequent valid HTTP move must succeed');
    assert.equal(mb.board[0][0], 'b_r');
    assert.equal(mb.board[5][4], 'r_p');
  });
});
