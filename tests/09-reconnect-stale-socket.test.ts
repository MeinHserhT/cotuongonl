import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { INITIAL_BOARD, type MoveNotation, type MoveRecord } from '../lib/xiangqi-types';
import {
  applyMoveBroadcastRecord,
  reconstructMoveHistorySnapshots,
  stripMoveRecordSnapshots
} from '../lib/multiplayer-types';
import { reconstructMoveHistorySnapshots as hookReconstruct } from '../hooks/useXiangqiSocket';
import { RoomManager } from '../server/room-manager';
import {
  connectFakeWs,
  createTwoPlayerHttpRoom,
  createTwoPlayerWsRoom,
  filterMessages,
  findLastMessage,
  nextTestClientId
} from './helpers/room-harness';

const BASE_NOW = 1_700_000_000_000;

function makeDummyNotation(vn: string): MoveNotation {
  return {
    vn,
    vnShort: vn,
    cn: vn,
    alg: vn,
    isCheck: false,
    pieceNameVn: 'Quân'
  };
}

describe('Suite 09: Reconnect Binding, Stale-Socket Forfeit Guard & Incremental Snapshot Reconstruction', () => {
  test('T2.1a (M2 P-3, Path A WS->WS Red seat): closing oldWs after playerToken reconnect leaves Red connected with no forfeit and next move succeeds', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { roomCode, redWs: oldRedWs, blackWs, redToken, redName } = createTwoPlayerWsRoom(rm, {
      hostIp: '198.51.100.111',
      guestIp: '198.51.100.112'
    });

    // Red reconnects on a new WebSocket BEFORE oldRedWs closes.
    const newRedWs = connectFakeWs(rm, '198.51.100.113');
    newRedWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: redName,
      playerToken: redToken
    });
    assert.ok(newRedWs.findLast('ROOM_JOINED'), 'newRedWs must receive ROOM_JOINED');

    newRedWs.drain();
    blackWs.drain();

    // Evicted stale oldRedWs must immediately lose live seat authority BEFORE closing (kills M4c).
    oldRedWs.sendJson({ type: 'RESIGN' });
    oldRedWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } });
    assert.equal(
      blackWs.filterByType('GAME_OVER').length,
      0,
      'Evicted stale oldRedWs must not be able to RESIGN'
    );
    assert.equal(
      blackWs.filterByType('MOVE_BROADCAST').length,
      0,
      'Evicted stale oldRedWs must not be able to MOVE_MAKE'
    );
    assert.equal(
      newRedWs.filterByType('GAME_OVER').length,
      0,
      'Active newRedWs must not receive GAME_OVER from evicted oldRedWs'
    );

    // Stale oldRedWs now closes.
    oldRedWs.closeSocket();

    const falseDisconnect = blackWs
      .filterByType('OPPONENT_PRESENCE')
      .find((m) => m.connected === false);
    assert.equal(
      falseDisconnect,
      undefined,
      'Closing stale oldRedWs must NOT emit OPPONENT_PRESENCE(connected: false)'
    );

    t.mock.timers.tick(45_000);
    assert.equal(
      blackWs.filterByType('GAME_OVER').length,
      0,
      'Closing stale oldRedWs must NOT trigger 45s forfeit GAME_OVER'
    );

    // Subsequent move on newRedWs must succeed and broadcast to BOTH players.
    newRedWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 6, fromC: 0, toR: 5, toC: 0 }
    });
    assert.ok(newRedWs.findLast('MOVE_BROADCAST'), 'newRedWs must receive MOVE_BROADCAST');
    assert.ok(blackWs.findLast('MOVE_BROADCAST'), 'blackWs must receive MOVE_BROADCAST');
  });

  test('T2.1b (M2 P-3, Path A WS->WS Black seat): closing oldWs after playerToken reconnect leaves Black connected and next move succeeds', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { roomCode, redWs, blackWs: oldBlackWs, blackToken, blackName } = createTwoPlayerWsRoom(
      rm,
      {
        hostIp: '198.51.100.114',
        guestIp: '198.51.100.115'
      }
    );

    // Red plays Move 1 so it is Black's turn.
    redWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } });
    redWs.drain();
    oldBlackWs.drain();

    const newBlackWs = connectFakeWs(rm, '198.51.100.116');
    newBlackWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: blackName,
      playerToken: blackToken
    });
    assert.ok(newBlackWs.findLast('ROOM_JOINED'));

    redWs.drain();
    newBlackWs.drain();

    // Evicted stale oldBlackWs must immediately lose live seat authority BEFORE closing.
    oldBlackWs.sendJson({ type: 'RESIGN' });
    oldBlackWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 0, fromC: 0, toR: 1, toC: 0 } });
    assert.equal(
      redWs.filterByType('GAME_OVER').length,
      0,
      'Evicted stale oldBlackWs must not be able to RESIGN'
    );
    assert.equal(
      redWs.filterByType('MOVE_BROADCAST').length,
      0,
      'Evicted stale oldBlackWs must not be able to MOVE_MAKE'
    );

    oldBlackWs.closeSocket();

    const falseDisconnect = redWs
      .filterByType('OPPONENT_PRESENCE')
      .find((m) => m.connected === false);
    assert.equal(falseDisconnect, undefined, 'Closing stale oldBlackWs must NOT mark Black disconnected');

    t.mock.timers.tick(45_000);
    assert.equal(redWs.filterByType('GAME_OVER').length, 0, 'Stale oldBlackWs must NOT forfeit Black');

    newBlackWs.sendJson({
      type: 'MOVE_MAKE',
      move: { fromR: 0, fromC: 0, toR: 1, toC: 0 }
    });
    assert.ok(newBlackWs.findLast('MOVE_BROADCAST'));
    assert.ok(redWs.findLast('MOVE_BROADCAST'));
  });

  test('T2.2/T3-4 (M2 P-3, Path B HTTP->WS + 25s stale HTTP expiry): stale HTTP expiry while clock ticks does not disconnect or forfeit active WS player', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { roomCode, redClientId, redIp, redToken, blackToken, redName, blackName } =
      createTwoPlayerHttpRoom(rm, {
        hostIp: '198.51.100.117',
        guestIp: '198.51.100.118'
      });

    // Play Move 1 (Red (6,0)->(5,0)) over HTTP BEFORE upgrading so the turn clock is actively running.
    const move1Out = rm.handleHttpPoll(
      redClientId,
      [{ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } }],
      redIp
    );
    assert.ok(
      findLastMessage(move1Out, 'MOVE_BROADCAST'),
      'Move 1 over HTTP must succeed and start the active match clock'
    );

    // Both players upgrade from HTTP polling to WebSockets using their saved playerTokens.
    const redWs = connectFakeWs(rm, '198.51.100.119');
    redWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: redName,
      playerToken: redToken
    });
    assert.ok(redWs.findLast('ROOM_JOINED'));

    const blackWs = connectFakeWs(rm, '198.51.100.120');
    blackWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: blackName,
      playerToken: blackToken
    });
    assert.ok(blackWs.findLast('ROOM_JOINED'));

    redWs.drain();
    blackWs.drain();

    // Tick 26 seconds so the active clock ticks cleanly across the 25s stale HTTP expiry threshold.
    for (let s = 0; s < 26; s += 1) {
      t.mock.timers.tick(1_000);
      rm.tickOnce(Date.now());
    }

    const lastBlackClockTick = blackWs.findLast('CLOCK_TICK');
    assert.ok(lastBlackClockTick, 'Active WS player must receive CLOCK_TICK across 25s HTTP expiry');
    assert.equal(
      lastBlackClockTick.turnTimer,
      34,
      'turnTimer must decrement cleanly from 60 to 34 across 26 ticks'
    );
    assert.equal(
      lastBlackClockTick.blackTimer,
      874,
      'blackTimer must decrement cleanly from 900 to 874 across 26 ticks'
    );

    assert.equal(
      redWs.filterByType('OPPONENT_PRESENCE').find((m) => m.connected === false),
      undefined,
      'Stale HTTP expiry must NOT disconnect active WS Black'
    );
    assert.equal(
      blackWs.filterByType('OPPONENT_PRESENCE').find((m) => m.connected === false),
      undefined,
      'Stale HTTP expiry must NOT disconnect active WS Red'
    );

    // Advance 45s setTimeout window (without ticking turnTimer to 0) -> still zero forfeit!
    t.mock.timers.tick(45_000);
    assert.equal(redWs.filterByType('GAME_OVER').length, 0);
    assert.equal(blackWs.filterByType('GAME_OVER').length, 0);

    // Active player (Black) submits Move 2 on new WS -> succeeds and resets turnTimer to 60.
    redWs.drain();
    blackWs.drain();
    blackWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 3, fromC: 0, toR: 4, toC: 0 } });
    const redMove2 = redWs.findLast('MOVE_BROADCAST');
    const blackMove2 = blackWs.findLast('MOVE_BROADCAST');
    assert.ok(redMove2, 'Opponent WS must receive Move 2 MOVE_BROADCAST');
    assert.ok(blackMove2, 'Active WS player must receive Move 2 MOVE_BROADCAST');
    assert.equal(blackMove2.turnTimer, 60, 'Move 2 must reset turnTimer to 60');
    assert.equal(redMove2.turnTimer, 60, 'Opponent MOVE_BROADCAST must reflect turnTimer reset to 60');
  });

  test('T2.3 (M2 P-3, Path C WS->HTTP fallback): closing oldWs after HTTP token reconnect keeps HTTP player alive and able to move', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { roomCode, redWs: oldRedWs, blackWs, redToken, redName } = createTwoPlayerWsRoom(rm, {
      hostIp: '198.51.100.121',
      guestIp: '198.51.100.122'
    });

    // Red falls back to HTTP polling using playerToken.
    const fallbackCid = nextTestClientId('ws_to_http');
    const fallbackIp = '198.51.100.123';
    const httpRejoinOut = rm.handleHttpPoll(
      fallbackCid,
      [
        {
          type: 'ROOM_JOIN',
          roomCode,
          playerName: redName,
          playerToken: redToken
        }
      ],
      fallbackIp
    );
    assert.ok(findLastMessage(httpRejoinOut, 'ROOM_JOINED'));
    blackWs.drain();

    // Evicted stale oldRedWs must immediately lose live seat authority BEFORE closing.
    oldRedWs.sendJson({ type: 'RESIGN' });
    oldRedWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 2, toR: 5, toC: 2 } });
    assert.equal(
      blackWs.filterByType('GAME_OVER').length,
      0,
      'Evicted stale oldRedWs must not be able to RESIGN after HTTP fallback'
    );
    assert.equal(
      blackWs.filterByType('MOVE_BROADCAST').length,
      0,
      'Evicted stale oldRedWs must not be able to MOVE_MAKE after HTTP fallback'
    );

    // Old WS now closes.
    oldRedWs.closeSocket();

    assert.equal(
      blackWs.filterByType('OPPONENT_PRESENCE').find((m) => m.connected === false),
      undefined,
      'Closing oldRedWs after HTTP fallback must NOT emit OPPONENT_PRESENCE(false)'
    );

    // Keep HTTP client alive across 45s so only a bogus oldWs timer could forfeit.
    t.mock.timers.tick(20_000);
    rm.handleHttpPoll(fallbackCid, [], fallbackIp);
    t.mock.timers.tick(20_000);
    rm.handleHttpPoll(fallbackCid, [], fallbackIp);
    t.mock.timers.tick(10_000);
    assert.equal(blackWs.filterByType('GAME_OVER').length, 0, 'No forfeit after WS->HTTP fallback');

    const moveOut = rm.handleHttpPoll(
      fallbackCid,
      [{ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 2, toR: 5, toC: 2 } }],
      fallbackIp
    );
    assert.ok(findLastMessage(moveOut, 'MOVE_BROADCAST'), 'HTTP fallback MOVE_MAKE must succeed');
    assert.ok(blackWs.findLast('MOVE_BROADCAST'), 'Opponent WS must receive HTTP fallback MOVE_BROADCAST');
  });

  test('T2.4: closing the CURRENT active socket still forfeits at 45s, and wrong playerToken cannot hijack an active seat', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { roomCode, redWs: oldRedWs, blackWs, redToken, redName } = createTwoPlayerWsRoom(rm, {
      hostIp: '198.51.100.124',
      guestIp: '198.51.100.125'
    });

    // Intruder with wrong playerToken must NOT hijack Red or Black seat.
    const intruderWs = connectFakeWs(rm, '198.51.100.126');
    intruderWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: 'Intruder',
      playerToken: 'forged_invalid_token_999'
    });
    assert.ok(intruderWs.findLast('ERROR'), 'Invalid playerToken on full room must return ERROR');
    assert.equal(intruderWs.findLast('ROOM_JOINED'), undefined);

    // Legitimate reconnect onto newRedWs.
    const newRedWs = connectFakeWs(rm, '198.51.100.127');
    newRedWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: redName,
      playerToken: redToken
    });
    assert.ok(newRedWs.findLast('ROOM_JOINED'));
    oldRedWs.closeSocket();
    blackWs.drain();

    // Closing the CURRENT active newRedWs MUST still trigger disconnect presence & 45s forfeit.
    newRedWs.closeSocket();
    const presence = blackWs.findLast('OPPONENT_PRESENCE');
    assert.ok(presence);
    assert.equal(presence.connected, false);
    assert.equal(presence.graceSeconds, 45);

    t.mock.timers.tick(45_000);
    const go = blackWs.findLast('GAME_OVER');
    assert.ok(go, 'Closing current active socket must still forfeit after 45s');
    assert.equal(go.winner, 'b');
  });

  test('T1.1: reconstructMoveHistorySnapshots (Standard) replays captures accurately with zero INITIAL_BOARD mutation and zero row aliasing', () => {
    assert.deepEqual(reconstructMoveHistorySnapshots([]), []);

    const initialClone = INITIAL_BOARD.map((row) => [...row]);
    const strippedRecords: MoveRecord[] = [
      {
        move: { fromR: 7, fromC: 1, toR: 7, toC: 4 },
        piece: 'r_c',
        captured: null,
        notation: makeDummyNotation('P2=5')
      },
      {
        move: { fromR: 0, fromC: 1, toR: 2, toC: 2 },
        piece: 'b_h',
        captured: null,
        notation: makeDummyNotation('M2.3')
      },
      {
        move: { fromR: 7, fromC: 4, toR: 3, toC: 4 },
        piece: 'r_c',
        captured: 'b_p',
        notation: makeDummyNotation('P5.4')
      }
    ];

    const hydrated = reconstructMoveHistorySnapshots(strippedRecords, 'standard');
    assert.equal(hydrated.length, 3);
    assert.deepEqual(INITIAL_BOARD, initialClone, 'INITIAL_BOARD must never be mutated');

    const s0 = hydrated[0].boardSnapshot;
    const s1 = hydrated[1].boardSnapshot;
    const s2 = hydrated[2].boardSnapshot;
    assert.ok(s0 && s1 && s2);

    assert.equal(s0[7][4], 'r_c');
    assert.equal(s0[7][1], null);
    assert.equal(s1[2][2], 'b_h');
    assert.equal(s1[0][1], null);
    assert.equal(s2[3][4], 'r_c');
    assert.equal(s2[7][4], null);

    // Zero matrix or row aliasing across snapshots.
    assert.notEqual(s0, s1);
    assert.notEqual(s1, s2);
    for (let r = 0; r < 10; r += 1) {
      assert.notEqual(s0[r], s1[r], `Row ${r} must not alias between s0 and s1`);
      assert.notEqual(s1[r], s2[r], `Row ${r} must not alias between s1 and s2`);
    }
    s0[0][0] = 'MUTATED';
    assert.equal(s1[0][0], 'b_r', 'Mutating s0 must not affect s1');
    assert.equal(INITIAL_BOARD[0][0], 'b_r', 'Mutating s0 must not affect INITIAL_BOARD');

    // Pre-existing boardSnapshot preserved with deep clone (zero aliasing to input).
    const preExistingBoard = INITIAL_BOARD.map((row) => [...row]);
    preExistingBoard[5][0] = 'r_p';
    preExistingBoard[6][0] = null;
    const withPreExisting = reconstructMoveHistorySnapshots([
      {
        move: { fromR: 6, fromC: 0, toR: 5, toC: 0 },
        piece: 'r_p',
        captured: null,
        notation: makeDummyNotation('B9.1'),
        boardSnapshot: preExistingBoard
      }
    ]);
    assert.ok(withPreExisting[0].boardSnapshot);
    assert.notEqual(withPreExisting[0].boardSnapshot, preExistingBoard);
    preExistingBoard[5][0] = 'TAMPERED';
    assert.equal(withPreExisting[0].boardSnapshot[5][0], 'r_p');
  });

  test('T1.2/T3.3: reconstructMoveHistorySnapshots (Jieqi) respects explicit revealedPiece: null and matches live RoomManager reconnect board byte-for-byte', (t) => {
    const jieqiRecords: MoveRecord[] = [
      {
        move: { fromR: 6, fromC: 0, toR: 5, toC: 0 },
        piece: 'r_u',
        captured: null,
        revealedPiece: 'r_r',
        notation: makeDummyNotation('m1')
      },
      {
        move: { fromR: 3, fromC: 0, toR: 4, toC: 0 },
        piece: 'b_u',
        captured: null,
        revealedPiece: 'b_p',
        notation: makeDummyNotation('m2')
      },
      {
        // Explicit revealedPiece: null MUST NOT fall back to forged move.revealedPiece: 'r_c'!
        move: { fromR: 5, fromC: 0, toR: 4, toC: 0, revealedPiece: 'r_c' },
        piece: 'r_r',
        captured: 'b_p',
        revealedPiece: null,
        notation: makeDummyNotation('m3')
      }
    ];

    const hydrated = reconstructMoveHistorySnapshots(jieqiRecords, 'jieqi');
    assert.equal(hydrated[0].boardSnapshot?.[5][0], 'r_r');
    assert.equal(hydrated[0].boardSnapshot?.[6][0], null);
    assert.equal(hydrated[0].boardSnapshot?.[9][4], 'r_k');
    assert.equal(hydrated[0].boardSnapshot?.[0][4], 'b_k');
    assert.equal(hydrated[1].boardSnapshot?.[4][0], 'b_p');
    assert.equal(
      hydrated[2].boardSnapshot?.[4][0],
      'r_r',
      'Explicit revealedPiece: null must preserve r_r and ignore forged move.revealedPiece'
    );
    assert.equal(hydrated[2].boardSnapshot?.[5][0], null);

    // End-to-end integration against live Jieqi RoomManager + reconnect.
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { roomCode, redWs, blackWs, redToken, redName } = createTwoPlayerWsRoom(rm, {
      variant: 'jieqi',
      hostIp: '198.51.100.130',
      guestIp: '198.51.100.131'
    });

    // Play 4 shuffle-invariant legal Jieqi opening moves (including capture on ply 1 & ply 2).
    redWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 7, fromC: 1, toR: 0, toC: 1 } });
    blackWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 0, fromC: 0, toR: 0, toC: 1 } });
    redWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } });
    blackWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 3, fromC: 8, toR: 4, toC: 8 } });

    const rejoinWs = connectFakeWs(rm, '198.51.100.132');
    rejoinWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: redName,
      playerToken: redToken
    });
    const rejoined = rejoinWs.findLast('ROOM_JOINED');
    assert.ok(rejoined);
    assert.equal(rejoined.roomState.moveHistory.length, 4);
    for (const rec of rejoined.roomState.moveHistory) {
      assert.equal(rec.boardSnapshot, undefined, 'Wire ROOM_JOINED moveHistory must strip boardSnapshot');
      assert.equal(rec.boardAfter, undefined, 'Wire ROOM_JOINED moveHistory must strip boardAfter');
    }

    const reconstructed = reconstructMoveHistorySnapshots(rejoined.roomState.moveHistory, 'jieqi');
    assert.equal(reconstructed.length, 4);
    assert.deepEqual(
      reconstructed[3].boardSnapshot,
      rejoined.roomState.board,
      'Reconstructed Jieqi final boardSnapshot must match roomState.board byte-for-byte'
    );
  });

  test('T1.3: applyMoveBroadcastRecord supports incremental append, duplicate moveCount dedup, rematch reset, clone isolation, and 4-key move sanitization', () => {
    const board1 = INITIAL_BOARD.map((row) => [...row]);
    board1[5][0] = 'r_p';
    board1[6][0] = null;

    const board2 = board1.map((row) => [...row]);
    board2[4][0] = 'b_p';
    board2[3][0] = null;

    const rec1: MoveRecord = {
      move: { fromR: 6, fromC: 0, toR: 5, toC: 0, revealedPiece: 'forged' },
      piece: 'r_p',
      captured: null,
      notation: makeDummyNotation('B9.1')
    };
    const rec2: MoveRecord = {
      move: { fromR: 3, fromC: 0, toR: 4, toC: 0 },
      piece: 'b_p',
      captured: null,
      notation: makeDummyNotation('b1.1')
    };

    const empty: MoveRecord[] = [];
    const h1 = applyMoveBroadcastRecord(empty, rec1, board1, 1);
    assert.equal(empty.length, 0, 'Input prevHistory must not be mutated');
    assert.equal(h1.length, 1);
    assert.deepEqual(Object.keys(h1[0].move).sort(), ['fromC', 'fromR', 'toC', 'toR']);

    // Mutating board1 after call must not corrupt stored snapshot.
    board1[0][0] = 'MUTATED';
    assert.equal(h1[0].boardSnapshot?.[0][0], 'b_r');

    const h2 = applyMoveBroadcastRecord(h1, rec2, board2, 2);
    assert.equal(h2.length, 2);

    // Duplicate moveCount === 2 on reconnect deduplicates instead of growing to 3.
    const h2Dedup = applyMoveBroadcastRecord(h2, rec2, board2, 2);
    assert.equal(h2Dedup.length, 2, 'Duplicate moveCount must replace rather than append');

    // Rematch reset when moveCount === 1 replaces old history cleanly.
    const hRematch = applyMoveBroadcastRecord(h2Dedup, rec1, board2, 1);
    assert.equal(hRematch.length, 1, 'moveCount === 1 must reset history for rematch');
  });

  test('T1.4/T1.5: hooks/useXiangqiSocket pure re-export identity and incremental MOVE_BROADCAST wire contract', (t) => {
    assert.equal(
      hookReconstruct,
      reconstructMoveHistorySnapshots,
      'hooks/useXiangqiSocket must re-export reconstructMoveHistorySnapshots cleanly in Node'
    );

    const stripped = stripMoveRecordSnapshots({
      move: { fromR: 6, fromC: 0, toR: 5, toC: 0, captured: 'b_p' },
      piece: 'r_p',
      captured: null,
      notation: makeDummyNotation('B9.1'),
      boardSnapshot: INITIAL_BOARD,
      boardAfter: INITIAL_BOARD
    });
    assert.equal(stripped.boardSnapshot, undefined);
    assert.equal(stripped.boardAfter, undefined);
    assert.deepEqual(Object.keys(stripped.move).sort(), ['fromC', 'fromR', 'toC', 'toR']);

    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, {
      hostIp: '198.51.100.135',
      guestIp: '198.51.100.136'
    });
    redWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } });

    const mb = blackWs.findLast('MOVE_BROADCAST');
    assert.ok(mb);
    assert.equal(mb.moveCount, 1);
    assert.ok(mb.lastMoveRecord);
    assert.equal(mb.lastMoveRecord.boardSnapshot, undefined);
    assert.equal(mb.lastMoveRecord.boardAfter, undefined);
    assert.equal(
      'moveHistory' in (mb as unknown as Record<string, unknown>),
      false,
      'MOVE_BROADCAST must send incremental lastMoveRecord, never full moveHistory'
    );
    assert.equal(filterMessages(blackWs.messages, 'MOVE_BROADCAST').length, 1);
  });
});
