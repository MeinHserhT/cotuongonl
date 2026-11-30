import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { WebSocket } from 'ws';
import type { RoomManager } from '../../server/room-manager';
import type { ClientMessage, ServerMessage } from '../../lib/multiplayer-types';
import type { GameVariant, Move } from '../../lib/xiangqi-types';

let httpClientCounter = 0;

export function nextTestClientId(prefix = 'client'): string {
  httpClientCounter += 1;
  return `${prefix}_t_${String(httpClientCounter).padStart(6, '0')}`;
}

export function findLastMessage<T extends ServerMessage['type']>(
  messages: readonly ServerMessage[],
  type: T
): Extract<ServerMessage, { type: T }> | undefined {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].type === type) {
      return messages[i] as Extract<ServerMessage, { type: T }>;
    }
  }
  return undefined;
}

export function filterMessages<T extends ServerMessage['type']>(
  messages: readonly ServerMessage[],
  type: T
): Array<Extract<ServerMessage, { type: T }>> {
  const matched: Array<Extract<ServerMessage, { type: T }>> = [];
  for (const msg of messages) {
    if (msg.type === type) {
      matched.push(msg as Extract<ServerMessage, { type: T }>);
    }
  }
  return matched;
}

export class FakeWs extends EventEmitter {
  public readyState = 1;
  public messages: ServerMessage[] = [];
  public rawFrames: string[] = [];

  public send(data: string): void {
    this.rawFrames.push(data);
    this.messages.push(JSON.parse(data) as ServerMessage);
  }

  public sendJson(msg: ClientMessage | Record<string, unknown>): void {
    this.emit('message', JSON.stringify(msg));
  }

  public sendRaw(raw: string | Buffer): void {
    this.emit('message', raw);
  }

  public closeSocket(): void {
    if (this.readyState === 3) {
      return;
    }
    this.readyState = 3;
    this.emit('close');
  }

  public drain(): ServerMessage[] {
    const out = this.messages;
    this.messages = [];
    this.rawFrames = [];
    return out;
  }

  public findLast<T extends ServerMessage['type']>(
    type: T
  ): Extract<ServerMessage, { type: T }> | undefined {
    return findLastMessage(this.messages, type);
  }

  public filterByType<T extends ServerMessage['type']>(
    type: T
  ): Array<Extract<ServerMessage, { type: T }>> {
    return filterMessages(this.messages, type);
  }
}

export function connectFakeWs(rm: RoomManager, ip = '198.51.100.10'): FakeWs {
  const ws = new FakeWs();
  rm.handleConnection(ws as unknown as WebSocket, ip);
  return ws;
}

export function makeBoard(
  entries: ReadonlyArray<readonly [number, number, string]>
): (string | null)[][] {
  const board: (string | null)[][] = Array.from({ length: 10 }, () =>
    Array<string | null>(9).fill(null)
  );
  for (const [r, c, code] of entries) {
    board[r][c] = code;
  }
  return board;
}

export function moveTargets(moves: ReadonlyArray<Move>): string[] {
  return moves.map((m) => `${m.toR},${m.toC}`).sort();
}

export interface TwoPlayerWsRoomOptions {
  variant?: GameVariant;
  hostName?: string;
  guestName?: string;
  hostElo?: number;
  guestElo?: number;
  isPublic?: boolean;
  hostIp?: string;
  guestIp?: string;
}

export interface TwoPlayerWsRoom {
  roomCode: string;
  redWs: FakeWs;
  blackWs: FakeWs;
  redToken: string;
  blackToken: string;
  redName: string;
  blackName: string;
  redJoined: Extract<ServerMessage, { type: 'ROOM_JOINED' }>;
  blackJoined: Extract<ServerMessage, { type: 'ROOM_JOINED' }>;
}

export function createTwoPlayerWsRoom(
  rm: RoomManager,
  opts: TwoPlayerWsRoomOptions = {}
): TwoPlayerWsRoom {
  const variant = opts.variant ?? 'standard';
  const hostName = opts.hostName ?? 'HostPlayer';
  const guestName = opts.guestName ?? 'GuestPlayer';
  const hostElo = opts.hostElo ?? 1200;
  const guestElo = opts.guestElo ?? 1200;
  const isPublic = opts.isPublic ?? true;

  const hostWs = connectFakeWs(rm, opts.hostIp ?? '198.51.100.11');
  const guestWs = connectFakeWs(rm, opts.guestIp ?? '198.51.100.12');

  hostWs.sendJson({
    type: 'ROOM_CREATE',
    hostName,
    hostColor: 'random',
    timeLimit: 900,
    isPublic,
    isRanked: true,
    playerElo: hostElo,
    variant
  });

  const hostJoined = hostWs.findLast('ROOM_JOINED');
  assert.ok(hostJoined, 'Host must receive ROOM_JOINED after ROOM_CREATE');
  const roomCode = hostJoined.roomCode;

  guestWs.sendJson({
    type: 'ROOM_JOIN',
    roomCode,
    playerName: guestName,
    asSpectator: false,
    playerElo: guestElo
  });

  const guestJoined = guestWs.findLast('ROOM_JOINED');
  assert.ok(guestJoined, 'Guest must receive ROOM_JOINED after ROOM_JOIN');
  assert.equal(guestJoined.roomState.isGameStarted, true, 'Match must start after second player joins');

  const hostIsRed = hostJoined.playerColor === 'r';
  const redWs = hostIsRed ? hostWs : guestWs;
  const blackWs = hostIsRed ? guestWs : hostWs;
  const redJoined = hostIsRed ? hostJoined : guestJoined;
  const blackJoined = hostIsRed ? guestJoined : hostJoined;
  const redName = hostIsRed ? hostName : guestName;
  const blackName = hostIsRed ? guestName : hostName;

  redWs.drain();
  blackWs.drain();

  return {
    roomCode,
    redWs,
    blackWs,
    redToken: redJoined.playerToken,
    blackToken: blackJoined.playerToken,
    redName,
    blackName,
    redJoined,
    blackJoined
  };
}

export interface TwoPlayerHttpRoomOptions {
  variant?: GameVariant;
  hostClientId?: string;
  guestClientId?: string;
  hostName?: string;
  guestName?: string;
  hostElo?: number;
  guestElo?: number;
  isPublic?: boolean;
  hostIp?: string;
  guestIp?: string;
}

export interface TwoPlayerHttpRoom {
  roomCode: string;
  redClientId: string;
  blackClientId: string;
  redToken: string;
  blackToken: string;
  redName: string;
  blackName: string;
  redIp: string;
  blackIp: string;
  redJoined: Extract<ServerMessage, { type: 'ROOM_JOINED' }>;
  blackJoined: Extract<ServerMessage, { type: 'ROOM_JOINED' }>;
}

export function createTwoPlayerHttpRoom(
  rm: RoomManager,
  opts: TwoPlayerHttpRoomOptions = {}
): TwoPlayerHttpRoom {
  const variant = opts.variant ?? 'standard';
  const hostClientId = opts.hostClientId ?? nextTestClientId('host');
  const guestClientId = opts.guestClientId ?? nextTestClientId('guest');
  const hostName = opts.hostName ?? 'HttpHost';
  const guestName = opts.guestName ?? 'HttpGuest';
  const hostElo = opts.hostElo ?? 1200;
  const guestElo = opts.guestElo ?? 1200;
  const isPublic = opts.isPublic ?? true;
  const hostIp = opts.hostIp ?? '198.51.100.21';
  const guestIp = opts.guestIp ?? '198.51.100.22';

  const hostOut = rm.handleHttpPoll(
    hostClientId,
    [
      {
        type: 'ROOM_CREATE',
        hostName,
        hostColor: 'random',
        timeLimit: 900,
        isPublic,
        isRanked: true,
        playerElo: hostElo,
        variant
      }
    ],
    hostIp
  );

  const hostJoined = findLastMessage(hostOut, 'ROOM_JOINED');
  assert.ok(hostJoined, 'HTTP host must receive ROOM_JOINED after ROOM_CREATE');
  const roomCode = hostJoined.roomCode;

  const guestOut = rm.handleHttpPoll(
    guestClientId,
    [
      {
        type: 'ROOM_JOIN',
        roomCode,
        playerName: guestName,
        asSpectator: false,
        playerElo: guestElo
      }
    ],
    guestIp
  );

  const guestJoined = findLastMessage(guestOut, 'ROOM_JOINED');
  assert.ok(guestJoined, 'HTTP guest must receive ROOM_JOINED after ROOM_JOIN');
  assert.equal(guestJoined.roomState.isGameStarted, true, 'HTTP match must start after second player joins');

  // Drain queued join broadcasts on both sides before returning.
  rm.handleHttpPoll(hostClientId, [], hostIp);
  rm.handleHttpPoll(guestClientId, [], guestIp);

  const hostIsRed = hostJoined.playerColor === 'r';
  return {
    roomCode,
    redClientId: hostIsRed ? hostClientId : guestClientId,
    blackClientId: hostIsRed ? guestClientId : hostClientId,
    redToken: hostIsRed ? hostJoined.playerToken : guestJoined.playerToken,
    blackToken: hostIsRed ? guestJoined.playerToken : hostJoined.playerToken,
    redName: hostIsRed ? hostName : guestName,
    blackName: hostIsRed ? guestName : hostName,
    redIp: hostIsRed ? hostIp : guestIp,
    blackIp: hostIsRed ? guestIp : hostIp,
    redJoined: hostIsRed ? hostJoined : guestJoined,
    blackJoined: hostIsRed ? guestJoined : hostJoined
  };
}
