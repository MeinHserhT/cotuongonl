import assert from 'node:assert/strict';
import { describe, test, type TestContext } from 'node:test';
import { RoomManager } from '../server/room-manager';
import { connectFakeWs, createTwoPlayerWsRoom } from './helpers/room-harness';

const BASE_NOW = 1_700_000_000_000;

function advanceSeconds(t: TestContext, rm: RoomManager, seconds: number): void {
  for (let i = 0; i < seconds; i += 1) {
    t.mock.timers.tick(1_000);
    rm.tickOnce(Date.now());
  }
}

describe('Suite 06: Clock-Freeze Cheat Prevention, Disconnect Grace, Timeout & Elo Settlement', () => {
  test('T1.1: clocks stay frozen before Move 1 (moveHistory.length === 0)', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, {
      hostIp: '198.51.100.81',
      guestIp: '198.51.100.82'
    });

    advanceSeconds(t, rm, 10);
    assert.equal(redWs.filterByType('CLOCK_TICK').length, 0, 'No CLOCK_TICK before first move');
    assert.equal(blackWs.filterByType('CLOCK_TICK').length, 0);
    assert.equal(redWs.filterByType('GAME_OVER').length, 0);
  });

  test('T1.2: after Move 1, tickOnce decrements active side timer and turnTimer by 1 and emits CLOCK_TICK', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, {
      hostIp: '198.51.100.83',
      guestIp: '198.51.100.84'
    });

    // Red makes Move 1 -> now Black's turn with clocks live.
    redWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } });
    assert.ok(blackWs.findLast('MOVE_BROADCAST'));
    redWs.drain();
    blackWs.drain();

    advanceSeconds(t, rm, 5);
    const ticks = redWs.filterByType('CLOCK_TICK');
    assert.equal(ticks.length, 5);
    const lastTick = ticks[ticks.length - 1];
    assert.equal(lastTick.redTimer, 900);
    assert.equal(lastTick.blackTimer, 895);
    assert.equal(lastTick.turnTimer, 55);
  });

  test('T1.3: active player turnTimer reaching 0 after 60 ticks triggers GAME_OVER timeout with settled Elo', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, {
      hostElo: 1200,
      guestElo: 1200,
      hostIp: '198.51.100.85',
      guestIp: '198.51.100.86'
    });

    redWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } });
    redWs.drain();
    blackWs.drain();

    advanceSeconds(t, rm, 59);
    assert.equal(redWs.filterByType('GAME_OVER').length, 0, 'Must not time out at tick 59');
    assert.equal(redWs.findLast('CLOCK_TICK')?.turnTimer, 1);

    advanceSeconds(t, rm, 1);
    const go = redWs.findLast('GAME_OVER');
    assert.ok(go, 'Tick 60 must trigger GAME_OVER timeout');
    assert.equal(go.winner, 'r', 'Black timing out must award win to Red');
    assert.ok((go.redEloDelta ?? 0) > 0, 'Timeout winner must gain Elo');
    assert.ok((go.blackEloDelta ?? 0) < 0, 'Timed-out player must lose Elo');
  });

  test('T1.4: disconnected player failing to reconnect hits 45s boundary (44,999ms ok; 45,000ms forfeit + Elo)', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, {
      hostElo: 1200,
      guestElo: 1200,
      hostIp: '198.51.100.87',
      guestIp: '198.51.100.88'
    });

    blackWs.closeSocket();
    const presence = redWs.findLast('OPPONENT_PRESENCE');
    assert.ok(presence);
    assert.equal(presence.connected, false);
    assert.equal(presence.graceSeconds, 45);

    t.mock.timers.tick(44_999);
    assert.equal(redWs.filterByType('GAME_OVER').length, 0, 'Must not forfeit at 44,999ms');

    t.mock.timers.tick(1);
    const go = redWs.findLast('GAME_OVER');
    assert.ok(go, 'Must emit GAME_OVER forfeit at exact 45,000ms');
    assert.equal(go.winner, 'r');
    assert.ok((go.redEloDelta ?? 0) > 0);
    assert.ok((go.blackEloDelta ?? 0) < 0);
  });

  test('T1.5: reconnecting within 45s with playerToken cancels forfeit timer and emits OPPONENT_PRESENCE(true)', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { roomCode, redWs, blackWs, blackToken, blackName } = createTwoPlayerWsRoom(rm, {
      hostIp: '198.51.100.89',
      guestIp: '198.51.100.90'
    });

    blackWs.closeSocket();
    assert.equal(redWs.findLast('OPPONENT_PRESENCE')?.connected, false);
    redWs.drain();

    t.mock.timers.tick(20_000);
    const reconnectedBlack = connectFakeWs(rm, '198.51.100.91');
    reconnectedBlack.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: blackName,
      playerToken: blackToken
    });

    assert.ok(reconnectedBlack.findLast('ROOM_JOINED'));
    assert.equal(redWs.findLast('OPPONENT_PRESENCE')?.connected, true);

    t.mock.timers.tick(60_000);
    assert.equal(redWs.filterByType('GAME_OVER').length, 0, 'Forfeit timer must remain cancelled past 60s');
  });

  test('T2.1 (M2 P-7/T7): active player disconnecting keeps their clock decrementing during 45s grace', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, {
      hostIp: '198.51.100.92',
      guestIp: '198.51.100.93'
    });

    redWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } });
    redWs.drain();
    blackWs.drain();

    // Active player (Black) disconnects.
    blackWs.closeSocket();
    assert.equal(redWs.findLast('OPPONENT_PRESENCE')?.connected, false);
    redWs.drain();

    advanceSeconds(t, rm, 10);
    const ticks = redWs.filterByType('CLOCK_TICK');
    assert.equal(ticks.length, 10, 'Opponent must receive 10 CLOCK_TICKs while active player is disconnected');
    const lastTick = ticks[ticks.length - 1];
    assert.equal(lastTick.blackTimer, 890, 'Disconnected active player total clock must drop 900 -> 890');
    assert.equal(lastTick.turnTimer, 50, 'Disconnected active player turnTimer must drop 60 -> 50');
    assert.equal(lastTick.redTimer, 900, 'Non-active Red clock must stay at 900');
  });

  test('T2.2 (M2 P-7/T7): reconnecting within 45s clears forfeit timer WITHOUT restoring lost seconds', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { roomCode, redWs, blackWs, blackToken, blackName } = createTwoPlayerWsRoom(rm, {
      hostIp: '198.51.100.94',
      guestIp: '198.51.100.95'
    });

    redWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } });
    redWs.drain();
    blackWs.drain();

    blackWs.closeSocket();
    advanceSeconds(t, rm, 10);

    const blackReconnectWs = connectFakeWs(rm, '198.51.100.96');
    blackReconnectWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: blackName,
      playerToken: blackToken
    });

    const rejoined = blackReconnectWs.findLast('ROOM_JOINED');
    assert.ok(rejoined);
    assert.equal(
      rejoined.roomState.blackTimer,
      890,
      'Lost seconds during disconnect must NOT be restored on reconnect'
    );
    assert.equal(rejoined.roomState.turnTimer, 50, 'Lost turnTimer seconds must NOT be restored on reconnect');
    assert.equal(redWs.findLast('OPPONENT_PRESENCE')?.connected, true);

    // Advance 45s on setTimeout (without exhausting turnTimer) to verify forfeit timer was cleared.
    t.mock.timers.tick(45_000);
    assert.equal(redWs.filterByType('GAME_OVER').length, 0);
  });

  test('T2.3 (M2 P-7/T7): infinite clock-freeze exploit (disconnect 30s -> reconnect -> disconnect 30s) ends in timeout loss', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { roomCode, redWs, blackWs, blackToken, blackName } = createTwoPlayerWsRoom(rm, {
      hostElo: 1200,
      guestElo: 1200,
      hostIp: '198.51.100.97',
      guestIp: '198.51.100.98'
    });

    redWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } });
    redWs.drain();
    blackWs.drain();

    // First 30s disconnect (< 45s grace).
    blackWs.closeSocket();
    advanceSeconds(t, rm, 30);
    assert.equal(redWs.filterByType('GAME_OVER').length, 0);

    // Reconnect briefly to reset 45s forfeit timer without making a move.
    const blackWs2 = connectFakeWs(rm, '198.51.100.99');
    blackWs2.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: blackName,
      playerToken: blackToken
    });
    assert.ok(blackWs2.findLast('ROOM_JOINED'));

    // Second 30s disconnect hits cumulative 60s turnTimer -> timeout loss!
    blackWs2.closeSocket();
    advanceSeconds(t, rm, 30);

    const go = redWs.findLast('GAME_OVER');
    assert.ok(go, 'Cumulative 60s turnTimer must trigger GAME_OVER timeout despite reconnect cycle');
    assert.equal(go.winner, 'r', 'Black attempting clock-freeze loop must lose by timeout');
    assert.ok((go.redEloDelta ?? 0) > 0);
    assert.ok((go.blackEloDelta ?? 0) < 0);
  });

  test('T2.4 (M2 P-7): timeout occurring before 45s disconnect grace emits exactly ONE GAME_OVER (no duplicate at 45s)', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, {
      hostIp: '198.51.100.100',
      guestIp: '198.51.100.101'
    });

    redWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } });
    redWs.drain();
    blackWs.drain();

    // Black spends 40s connected (turnTimer = 20), then disconnects.
    advanceSeconds(t, rm, 40);
    blackWs.closeSocket();
    redWs.drain();

    // 20 ticks later (20s < 45s grace), Black times out.
    advanceSeconds(t, rm, 20);
    assert.equal(redWs.filterByType('GAME_OVER').length, 1, 'Timeout must emit first GAME_OVER at tick 60');
    assert.equal(redWs.findLast('GAME_OVER')?.winner, 'r');

    // Advancing 30s further past the 45s disconnect timer must emit ZERO duplicate GAME_OVER.
    advanceSeconds(t, rm, 30);
    assert.equal(
      redWs.filterByType('GAME_OVER').length,
      1,
      '45s disconnect timer firing after timeout must not emit a second GAME_OVER'
    );
  });

  test('T2.5 (M2 P-7): non-active player disconnect keeps active player clock ticking and forfeits non-active player at 45s', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: BASE_NOW });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, {
      hostIp: '198.51.100.102',
      guestIp: '198.51.100.103'
    });

    redWs.sendJson({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } });
    redWs.drain();
    blackWs.drain();

    // Non-active player (Red) disconnects during Black's turn.
    redWs.closeSocket();
    assert.equal(blackWs.findLast('OPPONENT_PRESENCE')?.connected, false);
    blackWs.drain();

    advanceSeconds(t, rm, 5);
    const tick = blackWs.findLast('CLOCK_TICK');
    assert.ok(tick, 'Active player Black must still receive CLOCK_TICK when non-active Red disconnects');
    assert.equal(tick.blackTimer, 895);
    assert.equal(tick.turnTimer, 55);
    assert.equal(tick.redTimer, 900);

    // Remaining 40s elapsed -> Red forfeits at 45s (while Black still has 15s left on turnTimer).
    advanceSeconds(t, rm, 40);
    const go = blackWs.findLast('GAME_OVER');
    assert.ok(go, 'Non-active Red failing to reconnect within 45s must forfeit');
    assert.equal(go.winner, 'b');
  });
});
