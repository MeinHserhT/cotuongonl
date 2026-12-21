import {
  INITIAL_BOARD,
  type GameVariant,
  type Move,
  type MoveRecord,
  type PieceColor
} from '../../lib/xiangqi-types';
import { createInitialJieqiGame } from '../../lib/jieqi-rules';
import type { ChatMessage, PlayerInfo, ServerMessage } from '../../lib/multiplayer-types';
import { type ClientSocket, safeSend, safeTokenEquals } from '../security';
import { toPublicStateFor } from '../room-serialization';
import type { FirebaseAdminAdapter } from '../firebase-admin';

export const MATCH_TOTAL_TIME = 900;
export const MOVE_TIME_LIMIT = 60;
export const DISCONNECT_GRACE_MS = 45000;
export const DISCONNECT_GRACE_SECONDS = 45;
export const HTTP_CLIENT_TTL_MS = 25000;
export const HTTP_OUTBOX_MAX_LENGTH = 100;

export const ROOM_SCOPED_SERVER_MESSAGE_TYPES: ReadonlySet<ServerMessage['type']> = new Set([
  'ROOM_JOINED',
  'ROOM_STATE',
  'MOVE_BROADCAST',
  'CLOCK_TICK',
  'CHAT_BROADCAST',
  'REACTION_BROADCAST',
  'DRAW_OFFERED',
  'DRAW_DECLINED',
  'GAME_OVER',
  'OPPONENT_PRESENCE',
  'ROOM_LEFT'
]);

export interface InternalPlayer extends PlayerInfo {
  token: string;
  ws: ClientSocket | null;
  disconnectTimeout?: NodeJS.Timeout;
  lastReactionAt?: number;
  uid?: string;
  email?: string | null;
  photoURL?: string | null;
  isAnonymous?: boolean;
}

export interface InternalRoom {
  roomCode: string;
  isPublic: boolean;
  isRanked: boolean;
  timeLimit: number;
  moveTimeLimit: number;
  hostId: string;
  redPlayer: InternalPlayer | null;
  blackPlayer: InternalPlayer | null;
  spectators: InternalPlayer[];
  board: (string | null)[][];
  turn: PieceColor;
  moveHistory: MoveRecord[];
  lastMove: Move | null;
  inCheck: boolean;
  isGameStarted: boolean;
  isGameOver: boolean;
  winner: PieceColor | 'draw' | null;
  gameOverReason: string | null;
  redTimer: number;
  blackTimer: number;
  turnTimer: number;
  drawOffer: PieceColor | null;
  rematchRequested: PieceColor | null;
  chatMessages: ChatMessage[];
  createdAt: number;
  matchStartedAt?: number;
  finishedAt?: number;
  bothDisconnectedAt?: number;
  matchIndex: number;
  eloSettled: boolean;
  redElo: number;
  blackElo: number;
  redEloDelta?: number;
  blackEloDelta?: number;
  variant?: GameVariant;
  hiddenBoard?: (string | null)[][];
  creatorIp?: string;
}

export interface RoomSession {
  roomCode: string;
  token: string;
  isSpectator?: boolean;
}

export interface RoomManagerOptions {
  disableTicker?: boolean;
  firebaseAdmin?: FirebaseAdminAdapter | null;
}

export function getPlayerByToken(room: InternalRoom, token: string): InternalPlayer | null {
  if (room.redPlayer && safeTokenEquals(room.redPlayer.token, token)) return room.redPlayer;
  if (room.blackPlayer && safeTokenEquals(room.blackPlayer.token, token)) return room.blackPlayer;
  return null;
}

export function clearRoomTimers(room: InternalRoom): void {
  if (room.redPlayer?.disconnectTimeout) {
    clearTimeout(room.redPlayer.disconnectTimeout);
    room.redPlayer.disconnectTimeout = undefined;
  }
  if (room.blackPlayer?.disconnectTimeout) {
    clearTimeout(room.blackPlayer.disconnectTimeout);
    room.blackPlayer.disconnectTimeout = undefined;
  }
}

export function createInitialRoomBoard(variant: GameVariant): {
  board: (string | null)[][];
  hiddenBoard?: (string | null)[][];
} {
  if (variant === 'jieqi') {
    const jieqiInit = createInitialJieqiGame();
    return {
      board: jieqiInit.board,
      hiddenBoard: jieqiInit.hiddenBoard
    };
  }
  return {
    board: INITIAL_BOARD.map((row) => [...row]),
    hiddenBoard: undefined
  };
}

export function broadcastOpponentPresence(
  room: InternalRoom,
  disconnectedSide: PieceColor,
  connected: boolean,
  graceSeconds?: number
): void {
  const recipient = disconnectedSide === 'r' ? room.blackPlayer : room.redPlayer;
  if (recipient && recipient.ws && recipient.connected) {
    safeSend(recipient.ws, {
      type: 'OPPONENT_PRESENCE',
      connected,
      graceSeconds
    });
  }
}

function sendBroadcastRecipient(
  ws: ClientSocket,
  msg: ServerMessage,
  getSerialized: () => string
): void {
  if (typeof ws.sendObject === 'function') {
    safeSend(ws, msg);
  } else {
    safeSend(ws, getSerialized());
  }
}

export function broadcastPerRecipient(
  room: InternalRoom,
  buildMessage: (viewerColor: PieceColor | null) => ServerMessage
): void {
  if (room.redPlayer?.ws && room.redPlayer.connected) {
    safeSend(room.redPlayer.ws, buildMessage('r'));
  }
  if (room.blackPlayer?.ws && room.blackPlayer.connected) {
    safeSend(room.blackPlayer.ws, buildMessage('b'));
  }
  // Spectators share one identical redacted payload, so build & serialize it lazily once.
  let spectatorMsg: ServerMessage | null = null;
  let spectatorJson: string | null = null;
  const getSpectatorJson = (): string => {
    if (spectatorJson === null) {
      spectatorJson = JSON.stringify(spectatorMsg);
    }
    return spectatorJson;
  };
  for (const spec of room.spectators) {
    if (spec.ws && spec.connected) {
      if (spectatorMsg === null) {
        spectatorMsg = buildMessage(null);
      }
      sendBroadcastRecipient(spec.ws, spectatorMsg, getSpectatorJson);
    }
  }
}

export function broadcastRoomState(room: InternalRoom): void {
  broadcastPerRecipient(room, (viewerColor) => ({
    type: 'ROOM_STATE',
    roomState: toPublicStateFor(room, viewerColor)
  }));
}

export function broadcastToRoom(room: InternalRoom, msg: ServerMessage): void {
  let serialized: string | null = null;
  const getSerialized = (): string => {
    if (serialized === null) {
      serialized = JSON.stringify(msg);
    }
    return serialized;
  };
  if (room.redPlayer?.ws && room.redPlayer.connected) {
    sendBroadcastRecipient(room.redPlayer.ws, msg, getSerialized);
  }
  if (room.blackPlayer?.ws && room.blackPlayer.connected) {
    sendBroadcastRecipient(room.blackPlayer.ws, msg, getSerialized);
  }
  for (const spec of room.spectators) {
    if (spec.ws && spec.connected) {
      sendBroadcastRecipient(spec.ws, msg, getSerialized);
    }
  }
}
