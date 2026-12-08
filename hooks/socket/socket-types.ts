import type { MutableRefObject } from 'react';
import type {
  ClientMessage,
  ServerMessage,
  RoomState
} from '@/lib/multiplayer-types';
import type { Move, PieceColor, MoveNotation } from '@/lib/xiangqi-types';

export type ActiveTransport = 'ws' | 'http' | 'none';

export interface ActiveSession {
  roomCode: string;
  playerToken: string;
  isSpectator: boolean;
  playerName: string;
}

export type RemoteMoveHandler = (
  move: Move,
  notation: MoveNotation,
  finalBoard: (string | null)[][],
  capturedPiece: string | null,
  revealedPiece?: string | null,
  capturedActualPiece?: string | null,
  byColor?: PieceColor
) => void;

export interface UseXiangqiSocketOptions {
  getAuthToken?: () => Promise<string | null>;
  authUid?: string | null;
  onEloPersisted?: () => void;
}

export interface ClockState {
  redTimer: number;
  blackTimer: number;
  turnTimer: number;
}

export type PendingRoomIntent =
  | { kind: 'none' }
  | { kind: 'create'; excludedRoomCode: string | null }
  | { kind: 'join'; roomCode: string }
  | { kind: 'challenge' };

export interface QueuedHttpMessage {
  msg: ClientMessage;
  roomSeq: number;
  authSeq: number;
  authUid: string | null;
  skipAuthHeader?: boolean;
  isSessionRebind?: boolean;
  replacesActiveRoom?: boolean;
}

export interface PendingHttpAuthToken {
  authSeq: number;
  uid: string;
  promise: Promise<string | null>;
}

export interface HttpAuthSyncTarget {
  seq: number;
  uid: string;
}

export interface SocketTransportRefs {
  wsRef: MutableRefObject<WebSocket | null>;
  clientIdRef: MutableRefObject<string>;
  transportRef: MutableRefObject<ActiveTransport>;
  wsAuthReadyRef: MutableRefObject<boolean>;
  wsInitialBootstrapFlushedRef: MutableRefObject<boolean>;
  roomSessionSeqRef: MutableRefObject<number>;
  pendingRoomIntentRef: MutableRefObject<PendingRoomIntent>;
  wsConnectTimeoutRef: MutableRefObject<ReturnType<typeof setTimeout> | null>;
  pendingWsQueueRef: MutableRefObject<ClientMessage[]>;
  httpFailureCountRef: MutableRefObject<number>;
  httpTransportGenRef: MutableRefObject<number>;
  activeHttpPumpGenRef: MutableRefObject<number | null>;
  keepaliveTokenSeqRef: MutableRefObject<number>;
  activeKeepaliveSeqRef: MutableRefObject<number | null>;
  keepaliveAbortRef: MutableRefObject<AbortController | null>;
  httpOutboxRef: MutableRefObject<QueuedHttpMessage[]>;
  httpAuthSyncNeededRef: MutableRefObject<HttpAuthSyncTarget | null>;
  httpAuthSyncPendingRef: MutableRefObject<boolean>;
  pendingHttpAuthTokenRef: MutableRefObject<PendingHttpAuthToken | null>;
  httpTokenWaitCancelRef: MutableRefObject<(() => void) | null>;
  activeSessionRef: MutableRefObject<ActiveSession | null>;
  lastKnownPlayerNameRef: MutableRefObject<string>;
  roomStateRef: MutableRefObject<RoomState | null>;
  shouldConnectRef: MutableRefObject<boolean>;
  isMountedRef: MutableRefObject<boolean>;
  authUidRef: MutableRefObject<string | null>;
  lastSyncedAuthUidRef: MutableRefObject<string | null | undefined>;
  clientAuthSyncSeqRef: MutableRefObject<number>;
  getAuthTokenRef: MutableRefObject<(() => Promise<string | null>) | undefined>;
}

export const CLIENT_ID_STORAGE_KEY = 'xq_mp_client_id';
export const ONLINE_SESSION_STORAGE_KEY = 'xq_online_session';
export const WS_CONNECT_TIMEOUT_MS = 4000;
export const SESSION_MAX_AGE_MS = 30 * 60 * 1000;
export const MAX_QUEUED_MESSAGES = 10;
export const MAX_HTTP_OUTBOX = 64;
export const MAX_CONSECUTIVE_HTTP_AUTH_RESTARTS = 16;

export const ROOM_SCOPED_INBOUND_MESSAGE_TYPES: ReadonlySet<ServerMessage['type']> = new Set([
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

export const ROOM_SCOPED_OUTBOUND_MESSAGE_TYPES: ReadonlySet<ClientMessage['type']> = new Set([
  'ROOM_CREATE',
  'ROOM_JOIN',
  'MOVE_MAKE',
  'CHAT_SEND',
  'REACTION_SEND',
  'DRAW_OFFER',
  'DRAW_RESPOND',
  'RESIGN',
  'REMATCH_REQUEST'
]);
