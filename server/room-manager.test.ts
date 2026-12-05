import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { WebSocket } from 'ws';
import type { ServerMessage } from '../lib/multiplayer-types';
import type { GameVariant, PieceColor } from '../lib/xiangqi-types';
import type { FirebaseAdminAdapter, PersistRankedMatchParams, VerifiedFirebaseUser } from './firebase-admin';
import { RoomManager } from './room-manager';
import { MAX_CHAT_MESSAGES, REACTION_COOLDOWN_MS } from './security';

class FakeWebSocket extends EventEmitter {
  public readyState = 1;
  public readonly sent: ServerMessage[] = [];

  public send(data: string): void {
    this.sent.push(JSON.parse(data) as ServerMessage);
  }

  public receive(msg: unknown): void {
    this.emit('message', Buffer.from(JSON.stringify(msg), 'utf8'));
  }

  public closeSocket(): void {
    this.readyState = 3;
    this.emit('close');
  }

  public drain(): ServerMessage[] {
    return this.sent.splice(0, this.sent.length);
  }
}

interface SeatedSocket {
  ws: FakeWebSocket;
  token: string;
  color: PieceColor;
}

function connectSocket(rm: RoomManager, ip = '198.51.100.10'): FakeWebSocket {
  const ws = new FakeWebSocket();
  rm.handleConnection(ws as unknown as WebSocket, ip);
  return ws;
}

function findMsg<T extends ServerMessage['type']>(
  messages: ServerMessage[],
  type: T
): Extract<ServerMessage, { type: T }> | undefined {
  return messages.find((m): m is Extract<ServerMessage, { type: T }> => m.type === type);
}

function createMatchedRoom(
  rm: RoomManager,
  options?: {
    variant?: GameVariant;
    isPublic?: boolean;
    hostElo?: number;
    guestElo?: number;
  }
): { roomCode: string; red: SeatedSocket; black: SeatedSocket } {
  const hostWs = connectSocket(rm, '198.51.100.1');
  const guestWs = connectSocket(rm, '198.51.100.2');

  hostWs.receive({
    type: 'ROOM_CREATE',
    hostName: 'Host',
    timeLimit: 900,
    isPublic: options?.isPublic ?? true,
    playerElo: options?.hostElo ?? 1300,
    variant: options?.variant ?? 'standard'
  });

  const hostJoined = findMsg(hostWs.drain(), 'ROOM_JOINED');
  assert.ok(hostJoined, 'Host should receive ROOM_JOINED');

  guestWs.receive({
    type: 'ROOM_JOIN',
    roomCode: hostJoined.roomCode,
    playerName: 'Guest',
    playerElo: options?.guestElo ?? 1300
  });

  const guestJoined = findMsg(guestWs.drain(), 'ROOM_JOINED');
  assert.ok(guestJoined, 'Guest should receive ROOM_JOINED');
  hostWs.drain();

  const hostSeat: SeatedSocket = {
    ws: hostWs,
    token: hostJoined.playerToken,
    color: hostJoined.playerColor
  };
  const guestSeat: SeatedSocket = {
    ws: guestWs,
    token: guestJoined.playerToken,
    color: guestJoined.playerColor
  };

  assert.notEqual(hostSeat.color, guestSeat.color);
  return {
    roomCode: hostJoined.roomCode,
    red: hostSeat.color === 'r' ? hostSeat : guestSeat,
    black: hostSeat.color === 'b' ? hostSeat : guestSeat
  };
}

test('room creation, private 6-char code join, spectator join, and full-room / invalid-room errors', () => {
  const rm = new RoomManager({ disableTicker: true, firebaseAdmin: null });
  try {
    const hostWs = connectSocket(rm, '198.51.100.11');
    hostWs.receive({
      type: 'ROOM_CREATE',
      hostName: 'PrivateHost',
      timeLimit: 900,
      isPublic: false,
      playerElo: 1400,
      variant: 'standard'
    });

    const hostJoined = findMsg(hostWs.drain(), 'ROOM_JOINED');
    assert.ok(hostJoined);
    assert.match(hostJoined.roomCode, /^[A-Z2-9]{6}$/);
    assert.equal(hostJoined.isSpectator, false);
    assert.equal(hostJoined.roomState.isPublic, false);
    assert.equal(rm.getPublicRooms().length, 0);

    // Non-existent room returns ERROR.
    const badWs = connectSocket(rm, '198.51.100.12');
    badWs.receive({ type: 'ROOM_JOIN', roomCode: 'ZZZZZZ', playerName: 'Lost' });
    assert.ok(findMsg(badWs.drain(), 'ERROR'));

    // Second player joins private room via 6-char code and starts the match.
    const guestWs = connectSocket(rm, '198.51.100.13');
    guestWs.receive({
      type: 'ROOM_JOIN',
      roomCode: hostJoined.roomCode.toLowerCase(),
      playerName: 'Challenger',
      playerElo: 1380
    });
    const guestJoined = findMsg(guestWs.drain(), 'ROOM_JOINED');
    assert.ok(guestJoined);
    assert.equal(guestJoined.roomState.isGameStarted, true);
    assert.notEqual(guestJoined.playerColor, hostJoined.playerColor);

    // Third player trying to occupy a player seat gets a full-room ERROR.
    const thirdWs = connectSocket(rm, '198.51.100.14');
    thirdWs.receive({
      type: 'ROOM_JOIN',
      roomCode: hostJoined.roomCode,
      playerName: 'LatePlayer'
    });
    assert.ok(findMsg(thirdWs.drain(), 'ERROR'));

    // Third client joining as spectator succeeds and cannot make moves.
    thirdWs.receive({
      type: 'ROOM_JOIN',
      roomCode: hostJoined.roomCode,
      playerName: 'Watcher',
      asSpectator: true
    });
    const specJoined = findMsg(thirdWs.drain(), 'ROOM_JOINED');
    assert.ok(specJoined);
    assert.equal(specJoined.isSpectator, true);
    assert.equal(specJoined.roomState.spectators.length, 1);

    thirdWs.receive({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } });
    assert.equal(thirdWs.drain().length, 0);
  } finally {
    rm.destroy();
  }
});

test('matchmaking pairs same-variant waiting rooms by closest Elo and never cross-pairs variants', () => {
  const rm = new RoomManager({ disableTicker: true, firebaseAdmin: null });
  try {
    const farHost = connectSocket(rm, '198.51.100.21');
    farHost.receive({
      type: 'ROOM_CREATE',
      hostName: 'FarStd',
      timeLimit: 900,
      isPublic: true,
      playerElo: 1900,
      variant: 'standard'
    });
    const farJoined = findMsg(farHost.drain(), 'ROOM_JOINED')!;

    const closeHost = connectSocket(rm, '198.51.100.22');
    closeHost.receive({
      type: 'ROOM_CREATE',
      hostName: 'CloseStd',
      timeLimit: 900,
      isPublic: true,
      playerElo: 1320,
      variant: 'standard'
    });
    const closeJoined = findMsg(closeHost.drain(), 'ROOM_JOINED')!;

    // Jieqi matchmake must create a fresh Jieqi room instead of joining a Standard room.
    const jieqiSeeker = connectSocket(rm, '198.51.100.23');
    jieqiSeeker.receive({
      type: 'ROOM_CREATE',
      hostName: 'JieqiSeeker',
      timeLimit: 900,
      isPublic: true,
      playerElo: 1320,
      variant: 'jieqi',
      matchmake: true
    });
    const jieqiJoined = findMsg(jieqiSeeker.drain(), 'ROOM_JOINED')!;
    assert.notEqual(jieqiJoined.roomCode, closeJoined.roomCode);
    assert.notEqual(jieqiJoined.roomCode, farJoined.roomCode);
    assert.equal(jieqiJoined.roomState.variant, 'jieqi');

    // Standard matchmake with Elo 1350 must join CloseStd (diff 30) rather than FarStd (diff 550).
    const stdSeeker = connectSocket(rm, '198.51.100.24');
    stdSeeker.receive({
      type: 'ROOM_CREATE',
      hostName: 'StdSeeker',
      timeLimit: 900,
      isPublic: true,
      playerElo: 1350,
      variant: 'standard',
      matchmake: true
    });
    const stdMatched = findMsg(stdSeeker.drain(), 'ROOM_JOINED')!;
    assert.equal(stdMatched.roomCode, closeJoined.roomCode);
    assert.equal(stdMatched.roomState.isGameStarted, true);
  } finally {
    rm.destroy();
  }
});

test('Standard Xiangqi move execution enforces turn order, piece ownership, and legal rules', () => {
  const rm = new RoomManager({ disableTicker: true, firebaseAdmin: null });
  try {
    const { red, black } = createMatchedRoom(rm, { variant: 'standard' });

    // Black cannot move on Red's turn.
    black.ws.receive({ type: 'MOVE_MAKE', move: { fromR: 3, fromC: 0, toR: 4, toC: 0 } });
    assert.ok(findMsg(black.ws.drain(), 'ERROR'));

    // Red cannot move a Black piece.
    red.ws.receive({ type: 'MOVE_MAKE', move: { fromR: 3, fromC: 0, toR: 4, toC: 0 } });
    assert.ok(findMsg(red.ws.drain(), 'ERROR'));

    // Red cannot make an illegal sideways Soldier move before crossing the river.
    red.ws.receive({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 6, toC: 1 } });
    assert.ok(findMsg(red.ws.drain(), 'ERROR'));

    // Legal opening move: Red Soldier (6,0) -> (5,0).
    red.ws.receive({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } });
    const redMoveMsg = findMsg(red.ws.drain(), 'MOVE_BROADCAST');
    const blackMoveMsg = findMsg(black.ws.drain(), 'MOVE_BROADCAST');
    assert.ok(redMoveMsg && blackMoveMsg);
    assert.equal(redMoveMsg.turn, 'b');
    assert.equal(redMoveMsg.moveCount, 1);
    assert.equal(redMoveMsg.board[5][0], 'r_p');
    assert.equal(redMoveMsg.board[6][0], null);
    assert.equal(redMoveMsg.turnTimer, 60);

    // Legal reply: Black Soldier (3,0) -> (4,0).
    black.ws.receive({ type: 'MOVE_MAKE', move: { fromR: 3, fromC: 0, toR: 4, toC: 0 } });
    const replyMsg = findMsg(red.ws.drain(), 'MOVE_BROADCAST');
    assert.ok(replyMsg);
    assert.equal(replyMsg.turn, 'r');
    assert.equal(replyMsg.moveCount, 2);
    assert.equal(replyMsg.board[4][0], 'b_p');
  } finally {
    rm.destroy();
  }
});

test('Jieqi Fog-of-War hides hiddenBoard and redacts face-down capturedActual for opponent & spectators', () => {
  const rm = new RoomManager({ disableTicker: true, firebaseAdmin: null });
  try {
    const { roomCode, red, black } = createMatchedRoom(rm, { variant: 'jieqi' });

    const specWs = connectSocket(rm, '198.51.100.33');
    specWs.receive({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: 'Spec',
      asSpectator: true
    });
    const specJoined = findMsg(specWs.drain(), 'ROOM_JOINED')!;
    assert.equal('hiddenBoard' in (specJoined.roomState as unknown as Record<string, unknown>), false);
    red.ws.drain();
    black.ws.drain();

    // Opening Jieqi capture: Red unflipped Cannon (7,1) jumps screen (2,1) to capture face-down b_u at (0,1).
    red.ws.receive({ type: 'MOVE_MAKE', move: { fromR: 7, fromC: 1, toR: 0, toC: 1 } });

    const redBroadcast = findMsg(red.ws.drain(), 'MOVE_BROADCAST')!;
    const blackBroadcast = findMsg(black.ws.drain(), 'MOVE_BROADCAST')!;
    const specBroadcast = findMsg(specWs.drain(), 'MOVE_BROADCAST')!;

    assert.ok(redBroadcast && blackBroadcast && specBroadcast);
    assert.equal(redBroadcast.capturedPiece, 'b_u');
    assert.match(redBroadcast.revealedPiece ?? '', /^r_[aehrcp]$/);
    assert.equal(blackBroadcast.revealedPiece, redBroadcast.revealedPiece);
    assert.equal(specBroadcast.revealedPiece, redBroadcast.revealedPiece);

    // Capturer sees the true hidden identity of the captured face-down piece.
    assert.match(redBroadcast.capturedActualPiece ?? '', /^b_[aehrcp]$/);
    assert.equal(redBroadcast.lastMoveRecord.capturedActual, redBroadcast.capturedActualPiece);

    // Opponent and spectator receive only the masked 'b_u' identity.
    assert.equal(blackBroadcast.capturedActualPiece, 'b_u');
    assert.equal(blackBroadcast.lastMoveRecord.capturedActual, 'b_u');
    assert.equal(specBroadcast.capturedActualPiece, 'b_u');
    assert.equal(specBroadcast.lastMoveRecord.capturedActual, 'b_u');

    // Reconnecting as Black still preserves Fog-of-War redaction in full ROOM_STATE history.
    const blackReconnect = connectSocket(rm, '198.51.100.34');
    blackReconnect.receive({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: 'Guest',
      playerToken: black.token
    });
    const reconnectedState = findMsg(blackReconnect.drain(), 'ROOM_JOINED')!.roomState;
    assert.equal(reconnectedState.moveHistory[0].capturedActual, 'b_u');
    assert.equal('hiddenBoard' in (reconnectedState as unknown as Record<string, unknown>), false);
  } finally {
    rm.destroy();
  }
});

test('draw offer, decline, accept, resign, and rematch flow swap colors and reset state', () => {
  const rm = new RoomManager({ disableTicker: true, firebaseAdmin: null });
  try {
    const { red, black } = createMatchedRoom(rm, { variant: 'standard' });

    // Red offers draw -> Black declines.
    red.ws.receive({ type: 'DRAW_OFFER' });
    const offered = findMsg(black.ws.drain(), 'DRAW_OFFERED');
    assert.deepEqual(offered, { type: 'DRAW_OFFERED', fromColor: 'r' });

    black.ws.receive({ type: 'DRAW_RESPOND', accept: false });
    assert.ok(findMsg(red.ws.drain(), 'DRAW_DECLINED'));

    // Red offers draw again -> Black accepts -> GAME_OVER draw.
    red.ws.receive({ type: 'DRAW_OFFER' });
    black.ws.drain();
    black.ws.receive({ type: 'DRAW_RESPOND', accept: true });

    const redOver = findMsg(red.ws.drain(), 'GAME_OVER');
    const blackOver = findMsg(black.ws.drain(), 'GAME_OVER');
    assert.ok(redOver && blackOver);
    assert.equal(redOver.winner, 'draw');

    // First rematch request sets rematchRequested; second swaps colors and starts match 2.
    red.ws.receive({ type: 'REMATCH_REQUEST' });
    const pendingState = findMsg(black.ws.drain(), 'ROOM_STATE');
    assert.equal(pendingState?.roomState.rematchRequested, 'r');
    red.ws.drain();

    black.ws.receive({ type: 'REMATCH_REQUEST' });
    const newRedJoined = findMsg(black.ws.drain(), 'ROOM_JOINED');
    const newBlackJoined = findMsg(red.ws.drain(), 'ROOM_JOINED');
    assert.ok(newRedJoined && newBlackJoined);
    assert.equal(newRedJoined.playerColor, 'r');
    assert.equal(newBlackJoined.playerColor, 'b');
    assert.equal(newRedJoined.roomState.isGameOver, false);
    assert.equal(newRedJoined.roomState.isGameStarted, true);
    assert.equal(newRedJoined.roomState.moveHistory.length, 0);

    // Resign in match 2: new Red (original black socket) resigns -> Black wins and leaderboard updates.
    black.ws.receive({ type: 'RESIGN' });
    const resignOver = findMsg(red.ws.drain(), 'GAME_OVER');
    assert.ok(resignOver);
    assert.equal(resignOver.winner, 'b');
    assert.ok(rm.getLeaderboard('standard').length >= 2);
  } finally {
    rm.destroy();
  }
});

test('chat trims text, tags spectators, and caps room history at MAX_CHAT_MESSAGES', () => {
  const rm = new RoomManager({ disableTicker: true, firebaseAdmin: null });
  try {
    const { roomCode, red, black } = createMatchedRoom(rm);
    const specWs = connectSocket(rm, '198.51.100.41');
    specWs.receive({ type: 'ROOM_JOIN', roomCode, playerName: 'Fan', asSpectator: true });
    specWs.drain();
    red.ws.drain();
    black.ws.drain();

    specWs.receive({ type: 'CHAT_SEND', text: '  Nice move!  ', isQuick: true });
    const specChat = findMsg(red.ws.drain(), 'CHAT_BROADCAST');
    assert.ok(specChat);
    assert.equal(specChat.message.text, 'Nice move!');
    assert.equal(specChat.message.isSpectator, true);
    assert.equal(specChat.message.isQuick, true);

    // Send 55 messages across distinct HTTP/WS ticks (use direct HTTP poll with skipRateLimit to avoid 20/s limit).
    for (let i = 1; i <= 55; i++) {
      rm.handleHttpPoll(
        `chatter_${String(i).padStart(4, '0')}`,
        [
          { type: 'ROOM_JOIN', roomCode, playerName: `Spec${i}`, asSpectator: true },
          { type: 'CHAT_SEND', text: `msg-${i}` }
        ],
        '198.51.100.42',
        { skipRateLimit: true }
      );
      // Disconnect spectator right away so room stays under MAX_SPECTATORS_PER_ROOM.
      rm.handleHttpPoll(
        `chatter_${String(i).padStart(4, '0')}`,
        [{ type: 'ROOM_LEAVE' }],
        '198.51.100.42',
        { skipRateLimit: true }
      );
    }

    // Reconnect Red to inspect full chatMessages snapshot.
    const redReconnect = connectSocket(rm, '198.51.100.43');
    redReconnect.receive({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: 'Host',
      playerToken: red.token
    });
    const joined = findMsg(redReconnect.drain(), 'ROOM_JOINED')!;
    assert.equal(joined.roomState.chatMessages.length, MAX_CHAT_MESSAGES);
    assert.equal(joined.roomState.chatMessages[MAX_CHAT_MESSAGES - 1].text, 'msg-55');
  } finally {
    rm.destroy();
  }
});

test('disconnect grace period notifies opponent, supports token reconnect, and forfeits after 45s', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const rm = new RoomManager({ disableTicker: true, firebaseAdmin: null });
  try {
    const { roomCode, red, black } = createMatchedRoom(rm);

    // Red disconnects -> Black receives OPPONENT_PRESENCE with 45s grace period.
    red.ws.closeSocket();
    const offlineNotice = findMsg(black.ws.drain(), 'OPPONENT_PRESENCE');
    assert.deepEqual(offlineNotice, {
      type: 'OPPONENT_PRESENCE',
      connected: false,
      graceSeconds: 45
    });

    // Advance 20s and reconnect Red using playerToken -> cancels forfeit timer.
    t.mock.timers.tick(20_000);
    const redRecovered = connectSocket(rm, '198.51.100.51');
    redRecovered.receive({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: 'Host',
      playerToken: red.token
    });
    const rejoinMsg = findMsg(redRecovered.drain(), 'ROOM_JOINED');
    assert.ok(rejoinMsg);
    assert.equal(rejoinMsg.playerColor, 'r');
    assert.deepEqual(findMsg(black.ws.drain(), 'OPPONENT_PRESENCE'), {
      type: 'OPPONENT_PRESENCE',
      connected: true
    });

    // Advancing past original 45s does NOT forfeit because reconnect cleared the timeout.
    t.mock.timers.tick(30_000);
    assert.equal(findMsg(black.ws.drain(), 'GAME_OVER'), undefined);

    // Disconnect again without reconnecting -> forfeit after 45s.
    redRecovered.closeSocket();
    black.ws.drain();
    t.mock.timers.tick(45_000);
    const forfeitMsg = findMsg(black.ws.drain(), 'GAME_OVER');
    assert.ok(forfeitMsg);
    assert.equal(forfeitMsg.winner, 'b');
  } finally {
    rm.destroy();
  }
});

test('tickOnce skips pre-move clock, decrements active clock after opening move, and triggers timeout', () => {
  const rm = new RoomManager({ disableTicker: true, firebaseAdmin: null });
  try {
    const { red, black } = createMatchedRoom(rm);
    const now = Date.now();

    // No clock ticks before move 1.
    rm.tickOnce(now + 1000);
    assert.equal(findMsg(red.ws.drain(), 'CLOCK_TICK'), undefined);

    // Red makes move 1 -> now Black's turn clock ticks down.
    red.ws.receive({ type: 'MOVE_MAKE', move: { fromR: 6, fromC: 0, toR: 5, toC: 0 } });
    red.ws.drain();
    black.ws.drain();

    rm.tickOnce(now + 2000);
    const tick = findMsg(black.ws.drain(), 'CLOCK_TICK');
    assert.deepEqual(tick, {
      type: 'CLOCK_TICK',
      redTimer: 900,
      blackTimer: 899,
      turnTimer: 59
    });

    // 59 more ticks exhaust Black's 60s per-move clock -> Red wins by timeout.
    for (let i = 0; i < 59; i++) {
      rm.tickOnce(now + 3000 + i * 1000);
    }
    const timeoutOver = findMsg(red.ws.drain(), 'GAME_OVER');
    assert.ok(timeoutOver);
    assert.equal(timeoutOver.winner, 'r');
  } finally {
    rm.destroy();
  }
});

test('HTTP polling outbox enqueues, drains, prunes room messages on leave, and evicts stale clients', () => {
  const rm = new RoomManager({ disableTicker: true, firebaseAdmin: null });
  try {
    // Reject invalid clientId and oversized batches.
    assert.equal(rm.handleHttpPoll('bad', [])[0].type, 'ERROR');
    assert.equal(
      rm.handleHttpPoll(
        'http_client_001',
        Array.from({ length: 11 }, () => ({ type: 'PING' as const }))
      )[0].type,
      'ERROR'
    );

    // Create room over HTTP poll and drain ROOM_JOINED.
    const hostOut = rm.handleHttpPoll(
      'http_host_0001',
      [{ type: 'ROOM_CREATE', hostName: 'HttpHost', timeLimit: 900, isPublic: true }],
      '198.51.100.61'
    );
    const hostJoined = findMsg(hostOut, 'ROOM_JOINED')!;
    assert.ok(hostJoined);

    // Second HTTP client joins -> host receives ROOM_STATE on next empty poll.
    const guestOut = rm.handleHttpPoll(
      'http_guest_001',
      [{ type: 'ROOM_JOIN', roomCode: hostJoined.roomCode, playerName: 'HttpGuest' }],
      '198.51.100.62'
    );
    assert.ok(findMsg(guestOut, 'ROOM_JOINED'));

    const hostPoll = rm.handleHttpPoll('http_host_0001', [], '198.51.100.61');
    assert.ok(findMsg(hostPoll, 'ROOM_STATE'));
    assert.ok(findMsg(hostPoll, 'CHAT_BROADCAST'));

    // Subsequent empty poll returns nothing because outbox was drained.
    assert.deepEqual(rm.handleHttpPoll('http_host_0001', [], '198.51.100.61'), []);

    // ROOM_LEAVE prunes queued room-scoped messages while retaining global PONG.
    const leaveOut = rm.handleHttpPoll(
      'http_guest_001',
      [{ type: 'PING' }, { type: 'ROOM_LEAVE' }],
      '198.51.100.62'
    );
    assert.ok(findMsg(leaveOut, 'PONG'));
    assert.equal(findMsg(leaveOut, 'ROOM_STATE'), undefined);

    // Stale HTTP client expires after 25s on tickOnce and triggers disconnect presence.
    const now = Date.now();
    rm.tickOnce(now + 30_000);
    assert.equal(rm.getPublicRooms().length, 1);
  } finally {
    rm.destroy();
  }
});

test('ranked match persists verified Elo via FirebaseAdminAdapter and blocks same-UID farming', async () => {
  const persistedCalls: PersistRankedMatchParams[] = [];
  const users: Record<string, { user: VerifiedFirebaseUser; elo: number }> = {
    'tok-a': {
      user: { uid: 'uid_alpha', email: 'a@test.local', displayName: 'Alpha', photoURL: null, isAnonymous: false },
      elo: 1500
    },
    'tok-b': {
      user: { uid: 'uid_beta', email: 'b@test.local', displayName: 'Beta', photoURL: null, isAnonymous: false },
      elo: 1300
    }
  };

  const mockAdapter: FirebaseAdminAdapter = {
    async verifyIdToken(token: string) {
      return users[token]?.user ?? null;
    },
    async getUserElo(uid: string) {
      return uid === 'uid_alpha' ? 1500 : uid === 'uid_beta' ? 1300 : 1200;
    },
    async persistRankedMatch(params: PersistRankedMatchParams) {
      persistedCalls.push(params);
      return true;
    }
  };

  const rm = new RoomManager({ disableTicker: true, firebaseAdmin: mockAdapter });
  try {
    const wsA = connectSocket(rm, '198.51.100.71');
    const wsB = connectSocket(rm, '198.51.100.72');

    // Pass idToken inline on ROOM_CREATE / ROOM_JOIN to verify async auth sequencing.
    wsA.receive({
      type: 'ROOM_CREATE',
      hostName: 'Alpha',
      timeLimit: 900,
      isPublic: true,
      playerElo: 1200,
      idToken: 'tok-a'
    });
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));

    const aMsgs = wsA.drain();
    assert.ok(findMsg(aMsgs, 'AUTH_OK'));
    const aJoined = findMsg(aMsgs, 'ROOM_JOINED')!;
    assert.ok(aJoined);
    // Server-verified Elo (1500) overrides client-reported 1200.
    const aSeatInfo =
      aJoined.playerColor === 'r' ? aJoined.roomState.redPlayer : aJoined.roomState.blackPlayer;
    assert.equal(aSeatInfo?.elo, 1500);

    wsB.receive({
      type: 'ROOM_JOIN',
      roomCode: aJoined.roomCode,
      playerName: 'Beta',
      playerElo: 1200,
      idToken: 'tok-b'
    });
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));

    const bMsgs = wsB.drain();
    assert.ok(findMsg(bMsgs, 'AUTH_OK'));
    assert.ok(findMsg(bMsgs, 'ROOM_JOINED'));
    wsA.drain();

    // Resign triggers ranked persistence and ELO_PERSISTED notification.
    wsB.receive({ type: 'RESIGN' });
    await rm.flushPendingWrites();

    assert.equal(persistedCalls.length, 1);
    assert.ok(findMsg(wsA.drain(), 'ELO_PERSISTED'));
    assert.ok(findMsg(wsB.drain(), 'ELO_PERSISTED'));

    // Same verified UID in both seats yields zero Elo delta and skips persistence.
    const selfA = connectSocket(rm, '198.51.100.73');
    const selfB = connectSocket(rm, '198.51.100.74');
    selfA.receive({
      type: 'ROOM_CREATE',
      hostName: 'Self1',
      timeLimit: 900,
      isPublic: false,
      idToken: 'tok-a'
    });
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    const selfJoined = findMsg(selfA.drain(), 'ROOM_JOINED')!;

    selfB.receive({
      type: 'ROOM_JOIN',
      roomCode: selfJoined.roomCode,
      playerName: 'Self2',
      idToken: 'tok-a'
    });
    await new Promise((r) => setImmediate(r));
    await new Promise((r) => setImmediate(r));
    selfA.drain();
    selfB.drain();

    selfB.receive({ type: 'RESIGN' });
    await rm.flushPendingWrites();

    const selfOver = findMsg(selfA.drain(), 'GAME_OVER')!;
    assert.equal(selfOver.redEloDelta, 0);
    assert.equal(selfOver.blackEloDelta, 0);
    assert.equal(persistedCalls.length, 1);
  } finally {
    rm.destroy();
  }
});

test('WebSocket enforces 8KB payload cap, JSON validation, and control messages', () => {
  const rm = new RoomManager({ disableTicker: true, firebaseAdmin: null });
  try {
    const ws = connectSocket(rm, '198.51.100.81');

    // Oversized >8KB frame rejected.
    ws.emit('message', Buffer.alloc(8193, 'a'));
    assert.equal(findMsg(ws.drain(), 'ERROR')?.type, 'ERROR');

    // Malformed JSON rejected.
    ws.emit('message', Buffer.from('{not-json', 'utf8'));
    assert.equal(findMsg(ws.drain(), 'ERROR')?.type, 'ERROR');

    // Control messages: PING, LOBBY_LIST, LEADERBOARD_GET.
    ws.receive({ type: 'PING' });
    ws.receive({ type: 'LOBBY_LIST' });
    ws.receive({ type: 'LEADERBOARD_GET' });
    const replies = ws.drain();
    assert.ok(findMsg(replies, 'PONG'));
    assert.ok(findMsg(replies, 'LOBBY_ROOMS'));
    assert.ok(findMsg(replies, 'LEADERBOARD_DATA'));
  } finally {
    rm.destroy();
  }
});

test('host leaving waiting room closes it and notifies connected spectators with ROOM_LEFT', () => {
  const rm = new RoomManager({ disableTicker: true, firebaseAdmin: null });
  try {
    const hostWs = connectSocket(rm, '198.51.100.82');
    hostWs.receive({
      type: 'ROOM_CREATE',
      hostName: 'WaitingHost',
      timeLimit: 900,
      isPublic: true
    });
    const hostJoined = findMsg(hostWs.drain(), 'ROOM_JOINED')!;

    const specWs = connectSocket(rm, '198.51.100.83');
    specWs.receive({
      type: 'ROOM_JOIN',
      roomCode: hostJoined.roomCode,
      playerName: 'EarlySpec',
      asSpectator: true
    });
    specWs.drain();
    hostWs.drain();

    hostWs.receive({ type: 'ROOM_LEAVE' });
    const specNotices = specWs.drain();
    assert.ok(findMsg(specNotices, 'ROOM_LEFT'));
    assert.equal(rm.getPublicRooms().length, 0);
  } finally {
    rm.destroy();
  }
});

test('REACTION_SEND broadcasts reaction and quick chat to players and spectators, ignores spectators, and enforces 1500ms per-player cooldown', (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const rm = new RoomManager({ disableTicker: true, firebaseAdmin: null });
  try {
    const { roomCode, red, black } = createMatchedRoom(rm);
    const specWs = connectSocket(rm, '198.51.100.91');
    specWs.receive({ type: 'ROOM_JOIN', roomCode, playerName: 'Fan', asSpectator: true });
    specWs.drain();
    red.ws.drain();
    black.ws.drain();

    // Red sends a valid taunt reaction -> all room members receive REACTION_BROADCAST and synced CHAT_BROADCAST.
    red.ws.receive({ type: 'REACTION_SEND', reactionId: 'taunt-fire' });

    const redMsgs = red.ws.drain();
    const blackMsgs = black.ws.drain();
    const specMsgs = specWs.drain();

    for (const batch of [redMsgs, blackMsgs, specMsgs]) {
      const reactionMsg = findMsg(batch, 'REACTION_BROADCAST');
      assert.ok(reactionMsg, 'every room member should receive REACTION_BROADCAST');
      assert.equal(reactionMsg.reaction.reactionId, 'taunt-fire');
      assert.equal(reactionMsg.reaction.senderColor, 'r');
      assert.match(reactionMsg.reaction.id, /^react_/);

      const chatMsg = findMsg(batch, 'CHAT_BROADCAST');
      assert.ok(chatMsg, 'every room member should receive synced CHAT_BROADCAST');
      assert.equal(chatMsg.message.text, '🔥 Chuẩn bị đỡ chiếu');
      assert.equal(chatMsg.message.isQuick, true);
      assert.equal(chatMsg.message.isSpectator, false);
      assert.equal(chatMsg.message.senderColor, 'r');
    }

    // Spectator REACTION_SEND is silently ignored without crashing or emitting ERROR.
    specWs.receive({ type: 'REACTION_SEND', reactionId: 'taunt-easy' });
    assert.equal(red.ws.drain().length, 0);
    assert.equal(black.ws.drain().length, 0);
    assert.equal(specWs.drain().length, 0);

    // Red spamming within 1500ms is ignored, while Black can react immediately (per-player cooldown).
    t.mock.timers.tick(500);
    red.ws.receive({ type: 'REACTION_SEND', reactionId: 'taunt-laugh' });
    assert.equal(red.ws.drain().length, 0);
    assert.equal(black.ws.drain().length, 0);
    assert.equal(specWs.drain().length, 0);

    black.ws.receive({ type: 'REACTION_SEND', reactionId: 'beg-mercy' });
    const blackReactionForRed = findMsg(red.ws.drain(), 'REACTION_BROADCAST');
    const blackChatForSpec = findMsg(specWs.drain(), 'CHAT_BROADCAST');
    black.ws.drain();
    assert.ok(blackReactionForRed);
    assert.equal(blackReactionForRed.reaction.reactionId, 'beg-mercy');
    assert.equal(blackReactionForRed.reaction.senderColor, 'b');
    assert.ok(blackChatForSpec);
    assert.equal(blackChatForSpec.message.text, '🙏 Tha mạng đi cao thủ');

    // After full 1500ms cooldown elapses for Red, Red can react again.
    t.mock.timers.tick(REACTION_COOLDOWN_MS - 500);
    red.ws.receive({ type: 'REACTION_SEND', reactionId: 'beg-salute' });
    const redNextReaction = findMsg(black.ws.drain(), 'REACTION_BROADCAST');
    red.ws.drain();
    specWs.drain();
    assert.ok(redNextReaction);
    assert.equal(redNextReaction.reaction.reactionId, 'beg-salute');
    assert.equal(redNextReaction.reaction.senderColor, 'r');

    // Invalid reaction ID is rejected by schema validation with ERROR and no broadcast.
    red.ws.receive({ type: 'REACTION_SEND', reactionId: 'not-a-real-reaction' });
    assert.ok(findMsg(red.ws.drain(), 'ERROR'));
    assert.equal(black.ws.drain().length, 0);
    assert.equal(specWs.drain().length, 0);
  } finally {
    rm.destroy();
  }
});

test('destroy clears active ticker interval and disconnect grace timers cleanly', () => {
  const rm = new RoomManager({ disableTicker: false, firebaseAdmin: null });
  const { red } = createMatchedRoom(rm);
  red.ws.closeSocket();
  rm.destroy();
  assert.equal(rm.getLeaderboard().length, 0);
});
