'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  ClientMessage,
  ServerMessage,
  RoomState,
  PublicRoomSummary,
  ChatMessage,
  LeaderboardEntry,
  CLIENT_ID_REGEX,
  reconstructMoveHistorySnapshots,
  applyMoveBroadcastRecord
} from '@/lib/multiplayer-types';
import { Move, PieceColor, MoveNotation, GameVariant } from '@/lib/xiangqi-types';

export { reconstructMoveHistorySnapshots };

const CLIENT_ID_STORAGE_KEY = 'xq_mp_client_id';
let cachedClientId: string | null = null;

function isValidStoredClientId(value: string | null): value is string {
  return (
    typeof value === 'string' &&
    CLIENT_ID_REGEX.test(value) &&
    !value.startsWith('cid_')
  );
}

function generateClientId(): string {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  const timePart = Date.now().toString(36);
  const perfPart =
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? Math.floor(performance.now() * 1000).toString(36)
      : '0';
  return `id_${timePart}_${perfPart}`.padEnd(16, '0');
}

function getOrCreateClientId(): string {
  if (typeof window === 'undefined') {
    return generateClientId();
  }
  if (cachedClientId) {
    return cachedClientId;
  }

  try {
    const existing = window.sessionStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (isValidStoredClientId(existing)) {
      cachedClientId = existing;
      return existing;
    }
  } catch {
    // sessionStorage unavailable in restricted or private browser contexts
  }

  const generated = generateClientId();
  cachedClientId = generated;

  try {
    window.sessionStorage.setItem(CLIENT_ID_STORAGE_KEY, generated);
  } catch {
    // Module-level cache keeps clientId stable for this page session
  }

  return generated;
}

type ActiveTransport = 'ws' | 'http' | 'none';

interface ActiveSession {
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

const WS_CONNECT_TIMEOUT_MS = 4000;
const SESSION_MAX_AGE_MS = 30 * 60 * 1000;
const MAX_QUEUED_MESSAGES = 10;
const MAX_HTTP_OUTBOX = 64;
const MAX_CONSECUTIVE_HTTP_AUTH_RESTARTS = 16;

type PendingRoomIntent =
  | { kind: 'none' }
  | { kind: 'create'; excludedRoomCode: string | null }
  | { kind: 'join'; roomCode: string };

interface QueuedHttpMessage {
  msg: ClientMessage;
  roomSeq: number;
  authSeq: number;
  authUid: string | null;
  skipAuthHeader?: boolean;
  isSessionRebind?: boolean;
  replacesActiveRoom?: boolean;
}

const ROOM_SCOPED_INBOUND_MESSAGE_TYPES: ReadonlySet<ServerMessage['type']> = new Set([
  'ROOM_JOINED',
  'ROOM_STATE',
  'MOVE_BROADCAST',
  'CLOCK_TICK',
  'CHAT_BROADCAST',
  'DRAW_OFFERED',
  'DRAW_DECLINED',
  'GAME_OVER',
  'OPPONENT_PRESENCE',
  'ROOM_LEFT'
]);

const ROOM_SCOPED_OUTBOUND_MESSAGE_TYPES: ReadonlySet<ClientMessage['type']> = new Set([
  'ROOM_CREATE',
  'ROOM_JOIN',
  'MOVE_MAKE',
  'CHAT_SEND',
  'DRAW_OFFER',
  'DRAW_RESPOND',
  'RESIGN',
  'REMATCH_REQUEST'
]);

export function useXiangqiSocket(
  onRemoteMove?: RemoteMoveHandler,
  enabled: boolean = false,
  options?: UseXiangqiSocketOptions
) {
  const wsRef = useRef<WebSocket | null>(null);
  const clientIdRef = useRef<string>('');
  const transportRef = useRef<ActiveTransport>('none');
  const wsAuthReadyRef = useRef<boolean>(false);
  const wsInitialBootstrapFlushedRef = useRef<boolean>(false);
  const roomSessionSeqRef = useRef<number>(0);
  const pendingRoomIntentRef = useRef<PendingRoomIntent>({ kind: 'none' });
  const wsConnectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingWsQueueRef = useRef<ClientMessage[]>([]);
  const httpFailureCountRef = useRef<number>(0);
  const httpTransportGenRef = useRef<number>(0);
  const activeHttpPumpGenRef = useRef<number | null>(null);
  const keepaliveTokenSeqRef = useRef<number>(0);
  const activeKeepaliveSeqRef = useRef<number | null>(null);
  const keepaliveAbortRef = useRef<AbortController | null>(null);
  const httpOutboxRef = useRef<QueuedHttpMessage[]>([]);
  const httpAuthSyncNeededRef = useRef<{ seq: number; uid: string } | null>(null);
  const httpAuthSyncPendingRef = useRef<boolean>(false);
  const pendingHttpAuthTokenRef = useRef<{
    authSeq: number;
    uid: string;
    promise: Promise<string | null>;
  } | null>(null);
  const httpTokenWaitCancelRef = useRef<(() => void) | null>(null);
  const activeSessionRef = useRef<ActiveSession | null>(null);
  const lastKnownPlayerNameRef = useRef<string>('Kỳ thủ');
  const roomStateRef = useRef<RoomState | null>(null);
  const shouldConnectRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);

  const [isConnected, setIsConnected] = useState(false);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [clockState, setClockState] = useState<{
    redTimer: number;
    blackTimer: number;
    turnTimer: number;
  }>({ redTimer: 0, blackTimer: 0, turnTimer: 60 });
  const [myColor, setMyColor] = useState<PieceColor | null>(null);
  const [myToken, setMyToken] = useState<string | null>(null);
  const [isSpectator, setIsSpectator] = useState(false);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [isLoadingRooms, setIsLoadingRooms] = useState(false);
  const [isLoadingLeaderboard, setIsLoadingLeaderboard] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [incomingDrawOffer, setIncomingDrawOffer] = useState(false);
  const [opponentDisconnected, setOpponentDisconnected] = useState(false);
  const [opponentGraceSeconds, setOpponentGraceSeconds] = useState(45);

  useEffect(() => {
    roomStateRef.current = roomState;
  }, [roomState]);

  useEffect(() => {
    if (!opponentDisconnected || roomState?.isGameOver) return;
    const timer = setInterval(() => {
      setOpponentGraceSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [opponentDisconnected, roomState?.isGameOver]);

  const onRemoteMoveRef = useRef(onRemoteMove);
  useEffect(() => {
    onRemoteMoveRef.current = onRemoteMove;
  }, [onRemoteMove]);

  const getAuthTokenRef = useRef(options?.getAuthToken);
  useEffect(() => {
    getAuthTokenRef.current = options?.getAuthToken;
  }, [options?.getAuthToken]);

  const onEloPersistedRef = useRef(options?.onEloPersisted);
  useEffect(() => {
    onEloPersistedRef.current = options?.onEloPersisted;
  }, [options?.onEloPersisted]);

  const authUidRef = useRef<string | null>(options?.authUid ?? null);
  const lastSyncedAuthUidRef = useRef<string | null | undefined>(undefined);
  const clientAuthSyncSeqRef = useRef<number>(0);

  const cancelPendingHttpTokenWait = useCallback(() => {
    const cancel = httpTokenWaitCancelRef.current;
    if (cancel) {
      httpTokenWaitCancelRef.current = null;
      cancel();
    }
  }, []);

  const abortActiveKeepalive = useCallback(() => {
    keepaliveTokenSeqRef.current += 1;
    activeKeepaliveSeqRef.current = null;
    const controller = keepaliveAbortRef.current;
    if (controller) {
      keepaliveAbortRef.current = null;
      try {
        controller.abort();
      } catch {
        // ignore abort errors
      }
    }
  }, []);

  const awaitTokenOrCancel = useCallback(
    (
      tokenPromise: Promise<string | null>
    ): Promise<{ cancelled: true } | { cancelled: false; token: string | null }> => {
      return new Promise((resolve) => {
        let settled = false;
        const cancel = () => {
          if (settled) return;
          settled = true;
          if (httpTokenWaitCancelRef.current === cancel) {
            httpTokenWaitCancelRef.current = null;
          }
          resolve({ cancelled: true });
        };
        httpTokenWaitCancelRef.current = cancel;

        tokenPromise.then(
          (token) => {
            if (settled) return;
            settled = true;
            if (httpTokenWaitCancelRef.current === cancel) {
              httpTokenWaitCancelRef.current = null;
            }
            resolve({ cancelled: false, token: token || null });
          },
          () => {
            if (settled) return;
            settled = true;
            if (httpTokenWaitCancelRef.current === cancel) {
              httpTokenWaitCancelRef.current = null;
            }
            resolve({ cancelled: false, token: null });
          }
        );
      });
    },
    []
  );

  const pruneHttpOutbox = useCallback(() => {
    const queue = httpOutboxRef.current;
    if (queue.length === 0) return;

    const curRoomSeq = roomSessionSeqRef.current;
    const curAuthUid = authUidRef.current;
    const curAuthSeq = clientAuthSyncSeqRef.current;
    const hasActiveSession = activeSessionRef.current !== null;

    let writeIdx = 0;
    let needsFallbackLeave = false;
    let hasRoomLeave = false;
    for (let i = 0; i < queue.length; i++) {
      const entry = queue[i];
      const type = entry.msg.type;

      if (ROOM_SCOPED_OUTBOUND_MESSAGE_TYPES.has(type) && entry.roomSeq !== curRoomSeq) {
        continue;
      }

      if (entry.isSessionRebind && !hasActiveSession) {
        continue;
      }

      if (type === 'ROOM_LEAVE' && entry.roomSeq !== curRoomSeq && hasActiveSession) {
        continue;
      }

      const authChanged = entry.authUid !== curAuthUid || entry.authSeq !== curAuthSeq;
      if (authChanged) {
        if (type === 'AUTH_IDENTIFY') {
          continue;
        }
        if (ROOM_SCOPED_OUTBOUND_MESSAGE_TYPES.has(type) && !entry.isSessionRebind) {
          if (type === 'ROOM_CREATE' && entry.replacesActiveRoom && !hasActiveSession) {
            needsFallbackLeave = true;
          }
          continue;
        }
        if (type === 'ROOM_LEAVE' && hasActiveSession) {
          continue;
        }
      }

      if (type === 'ROOM_LEAVE') {
        hasRoomLeave = true;
      }
      queue[writeIdx++] = entry;
    }
    queue.length = writeIdx;

    if (needsFallbackLeave && !hasRoomLeave) {
      const skipAuth = httpAuthSyncPendingRef.current;
      queue.unshift({
        msg: { type: 'ROOM_LEAVE' },
        roomSeq: curRoomSeq,
        authSeq: curAuthSeq,
        authUid: curAuthUid,
        ...(skipAuth ? { skipAuthHeader: true } : {})
      });
    }
  }, []);

  const purgeQueuedRoomOutbound = useCallback(
    (opts?: { alsoStripRoomLeave?: boolean }) => {
      const stripLeave = Boolean(opts?.alsoStripRoomLeave);

      const wsQueue = pendingWsQueueRef.current;
      if (wsQueue.length > 0) {
        let writeIdx = 0;
        for (let i = 0; i < wsQueue.length; i++) {
          const type = wsQueue[i].type;
          if (
            ROOM_SCOPED_OUTBOUND_MESSAGE_TYPES.has(type) ||
            (stripLeave && type === 'ROOM_LEAVE')
          ) {
            continue;
          }
          wsQueue[writeIdx++] = wsQueue[i];
        }
        wsQueue.length = writeIdx;
      }

      const httpQueue = httpOutboxRef.current;
      if (httpQueue.length > 0) {
        let writeIdx = 0;
        for (let i = 0; i < httpQueue.length; i++) {
          const type = httpQueue[i].msg.type;
          if (
            ROOM_SCOPED_OUTBOUND_MESSAGE_TYPES.has(type) ||
            (stripLeave && type === 'ROOM_LEAVE')
          ) {
            continue;
          }
          httpQueue[writeIdx++] = httpQueue[i];
        }
        httpQueue.length = writeIdx;
      }
    },
    []
  );

  const enqueueHttpMessage = useCallback(
    (
      msg: ClientMessage,
      opts?: {
        skipAuthHeader?: boolean;
        isSessionRebind?: boolean;
        front?: boolean;
        replacesActiveRoom?: boolean;
      }
    ) => {
      pruneHttpOutbox();
      const queue = httpOutboxRef.current;
      if (msg.type === 'ROOM_LEAVE') {
        for (let i = queue.length - 1; i >= 0; i--) {
          if (queue[i].msg.type === 'ROOM_LEAVE') {
            queue.splice(i, 1);
          }
        }
      }
      const entry: QueuedHttpMessage = {
        msg,
        roomSeq: roomSessionSeqRef.current,
        authSeq: clientAuthSyncSeqRef.current,
        authUid: authUidRef.current,
        ...(opts?.skipAuthHeader ? { skipAuthHeader: true } : {}),
        ...(opts?.isSessionRebind ? { isSessionRebind: true } : {}),
        ...(opts?.replacesActiveRoom ? { replacesActiveRoom: true } : {})
      };
      if (opts?.front) {
        queue.unshift(entry);
      } else {
        queue.push(entry);
      }
      while (queue.length > MAX_HTTP_OUTBOX) {
        const dropIdx = queue.findIndex(
          (item) =>
            item.msg.type !== 'ROOM_LEAVE' &&
            item.msg.type !== 'AUTH_IDENTIFY' &&
            !item.isSessionRebind &&
            !item.replacesActiveRoom
        );
        if (dropIdx === -1) {
          queue.shift();
        } else {
          queue.splice(dropIdx, 1);
        }
      }
    },
    [pruneHttpOutbox]
  );

  const resetHttpTransportState = useCallback(() => {
    httpTransportGenRef.current += 1;
    httpFailureCountRef.current = 0;
    httpOutboxRef.current = [];
    httpAuthSyncNeededRef.current = null;
    httpAuthSyncPendingRef.current = false;
    pendingHttpAuthTokenRef.current = null;
    abortActiveKeepalive();
    cancelPendingHttpTokenWait();
  }, [abortActiveKeepalive, cancelPendingHttpTokenWait]);

  const getClientId = useCallback(() => {
    if (clientIdRef.current) return clientIdRef.current;
    const id = getOrCreateClientId();
    clientIdRef.current = id;
    return id;
  }, []);

  const saveSession = useCallback(
    (
      roomCode: string,
      token: string,
      color: PieceColor,
      spectator = false,
      playerName = 'Kỳ thủ'
    ) => {
      try {
        sessionStorage.setItem(
          'xq_online_session',
          JSON.stringify({
            roomCode,
            token,
            color,
            spectator,
            playerName,
            timestamp: Date.now()
          })
        );
      } catch {
        // ignore
      }
    },
    []
  );

  const clearSession = useCallback(() => {
    try {
      sessionStorage.removeItem('xq_online_session');
      localStorage.removeItem('xq_online_session');
    } catch {
      // ignore
    }
  }, []);

  const clearLocalRoomState = useCallback(() => {
    activeSessionRef.current = null;
    roomStateRef.current = null;
    clearSession();
    setRoomState(null);
    setClockState({ redTimer: 0, blackTimer: 0, turnTimer: 60 });
    setMyColor(null);
    setMyToken(null);
    setIsSpectator(false);
    setChatMessages([]);
    setIncomingDrawOffer(false);
    setOpponentDisconnected(false);
    setOpponentGraceSeconds(45);
  }, [clearSession]);

  const readActiveSession = useCallback((): ActiveSession | null => {
    if (activeSessionRef.current) {
      return activeSessionRef.current;
    }
    if (typeof window === 'undefined') return null;

    try {
      const saved = sessionStorage.getItem('xq_online_session');
      if (!saved) return null;
      const parsed = JSON.parse(saved) as {
        roomCode?: unknown;
        token?: unknown;
        spectator?: unknown;
        playerName?: unknown;
        timestamp?: unknown;
      };
      if (
        typeof parsed.roomCode === 'string' &&
        parsed.roomCode.trim().length > 0 &&
        typeof parsed.token === 'string' &&
        parsed.token.trim().length > 0 &&
        typeof parsed.timestamp === 'number' &&
        Date.now() - parsed.timestamp < SESSION_MAX_AGE_MS
      ) {
        const hydrated: ActiveSession = {
          roomCode: parsed.roomCode.trim().toUpperCase(),
          playerToken: parsed.token.trim(),
          isSpectator: Boolean(parsed.spectator),
          playerName:
            typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
              ? parsed.playerName.trim()
              : lastKnownPlayerNameRef.current || 'Kỳ thủ'
        };
        activeSessionRef.current = hydrated;
        return hydrated;
      }
      clearSession();
    } catch {
      // ignore malformed session storage
    }
    return null;
  }, [clearSession]);

  const teardownWebSocket = useCallback(() => {
    if (wsConnectTimeoutRef.current) {
      clearTimeout(wsConnectTimeoutRef.current);
      wsConnectTimeoutRef.current = null;
    }
    wsAuthReadyRef.current = false;
    wsInitialBootstrapFlushedRef.current = false;
    const existing = wsRef.current;
    wsRef.current = null;
    if (existing) {
      existing.onopen = null;
      existing.onmessage = null;
      existing.onclose = null;
      existing.onerror = null;
      try {
        if (
          existing.readyState === WebSocket.OPEN ||
          existing.readyState === WebSocket.CONNECTING
        ) {
          existing.close();
        }
      } catch {
        // ignore close errors
      }
    }
  }, []);

  const processServerMessage = useCallback(
    (msg: ServerMessage) => {
      switch (msg.type) {
        case 'AUTH_OK':
          break;

        case 'ELO_PERSISTED':
          onEloPersistedRef.current?.();
          break;

        case 'ROOM_LEFT': {
          const wasInRoom = activeSessionRef.current !== null;
          roomSessionSeqRef.current += 1;
          if (wasInRoom) {
            pendingRoomIntentRef.current = { kind: 'none' };
            purgeQueuedRoomOutbound();
          }
          clearLocalRoomState();
          if (wasInRoom && msg.reason) {
            setErrorMessage(msg.reason);
          }
          break;
        }

        case 'LOBBY_ROOMS':
          setPublicRooms(msg.rooms);
          setIsLoadingRooms(false);
          break;

        case 'LEADERBOARD_DATA':
          setLeaderboard(msg.leaderboard);
          setIsLoadingLeaderboard(false);
          break;

        case 'ROOM_JOINED': {
          const prevRoomCode = activeSessionRef.current?.roomCode ?? null;
          const intent = pendingRoomIntentRef.current;
          const isAllowedRoomJoined =
            prevRoomCode === msg.roomCode ||
            (intent.kind === 'create' && msg.roomCode !== intent.excludedRoomCode) ||
            (intent.kind === 'join' && intent.roomCode === msg.roomCode);
          if (!isAllowedRoomJoined) {
            break;
          }

          if (prevRoomCode !== null && prevRoomCode !== msg.roomCode) {
            roomSessionSeqRef.current += 1;
          }

          const hydratedRoomState: RoomState = {
            ...msg.roomState,
            moveHistory: reconstructMoveHistorySnapshots(
              msg.roomState.moveHistory,
              msg.roomState.variant
            )
          };
          const resolvedName =
            (!msg.isSpectator
              ? msg.playerColor === 'r'
                ? msg.roomState.redPlayer?.name
                : msg.roomState.blackPlayer?.name
              : undefined) ||
            lastKnownPlayerNameRef.current ||
            (msg.isSpectator ? 'Khán giả' : 'Kỳ thủ');

          activeSessionRef.current = {
            roomCode: msg.roomCode,
            playerToken: msg.playerToken,
            isSpectator: msg.isSpectator,
            playerName: resolvedName
          };
          roomStateRef.current = hydratedRoomState;

          const nextIncomingDrawOffer =
            !msg.isSpectator &&
            Boolean(hydratedRoomState.drawOffer && hydratedRoomState.drawOffer !== msg.playerColor);
          const oppPlayer =
            msg.playerColor === 'r' ? hydratedRoomState.blackPlayer : hydratedRoomState.redPlayer;
          const nextOpponentDisconnected = Boolean(
            !msg.isSpectator &&
              hydratedRoomState.isGameStarted &&
              !hydratedRoomState.isGameOver &&
              oppPlayer &&
              !oppPlayer.connected
          );

          setRoomState(hydratedRoomState);
          setClockState({
            redTimer: hydratedRoomState.redTimer,
            blackTimer: hydratedRoomState.blackTimer,
            turnTimer: hydratedRoomState.turnTimer ?? hydratedRoomState.moveTimeLimit ?? 60
          });
          setMyColor(msg.playerColor);
          setMyToken(msg.playerToken);
          setIsSpectator(msg.isSpectator);
          setChatMessages(hydratedRoomState.chatMessages || []);
          setErrorMessage(null);
          setIncomingDrawOffer(nextIncomingDrawOffer);
          setOpponentDisconnected(nextOpponentDisconnected);
          if (!nextOpponentDisconnected) {
            setOpponentGraceSeconds(45);
          }
          saveSession(
            msg.roomCode,
            msg.playerToken,
            msg.playerColor,
            msg.isSpectator,
            resolvedName
          );
          break;
        }

        case 'ROOM_STATE': {
          if (
            !activeSessionRef.current ||
            activeSessionRef.current.roomCode !== msg.roomState.roomCode
          ) {
            break;
          }
          const hydratedRoomState: RoomState = {
            ...msg.roomState,
            moveHistory: reconstructMoveHistorySnapshots(
              msg.roomState.moveHistory,
              msg.roomState.variant
            )
          };
          roomStateRef.current = hydratedRoomState;
          setRoomState(hydratedRoomState);
          setClockState({
            redTimer: hydratedRoomState.redTimer,
            blackTimer: hydratedRoomState.blackTimer,
            turnTimer: hydratedRoomState.turnTimer ?? hydratedRoomState.moveTimeLimit ?? 60
          });
          if (hydratedRoomState.chatMessages) {
            setChatMessages(hydratedRoomState.chatMessages);
          }
          break;
        }

        case 'MOVE_BROADCAST':
          if (!activeSessionRef.current) break;
          setClockState({
            redTimer: msg.redTimer,
            blackTimer: msg.blackTimer,
            turnTimer: msg.turnTimer !== undefined ? msg.turnTimer : 60
          });
          setRoomState((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              board: msg.board,
              turn: msg.turn,
              inCheck: msg.inCheck,
              lastMove: msg.move,
              redTimer: msg.redTimer,
              blackTimer: msg.blackTimer,
              turnTimer: msg.turnTimer !== undefined ? msg.turnTimer : 60,
              moveHistory: applyMoveBroadcastRecord(
                prev.moveHistory,
                msg.lastMoveRecord,
                msg.board,
                msg.moveCount
              )
            };
          });
          onRemoteMoveRef.current?.(
            msg.move,
            msg.notation,
            msg.board,
            msg.capturedPiece,
            msg.revealedPiece ?? null,
            msg.capturedActualPiece ?? null,
            msg.byColor
          );
          break;

        case 'CLOCK_TICK':
          if (!activeSessionRef.current) break;
          setClockState((prev) => ({
            redTimer: msg.redTimer,
            blackTimer: msg.blackTimer,
            turnTimer: msg.turnTimer !== undefined ? msg.turnTimer : prev.turnTimer
          }));
          break;

        case 'CHAT_BROADCAST':
          if (!activeSessionRef.current) break;
          setChatMessages((prev) => [...prev, msg.message].slice(-50));
          break;

        case 'DRAW_OFFERED':
          if (!activeSessionRef.current) break;
          setIncomingDrawOffer(true);
          break;

        case 'DRAW_DECLINED':
          if (!activeSessionRef.current) break;
          setErrorMessage('Đối thủ đã từ chối lời cầu hòa.');
          break;

        case 'GAME_OVER':
          if (!activeSessionRef.current) break;
          setOpponentDisconnected(false);
          setOpponentGraceSeconds(45);
          setRoomState((prev) => {
            if (!prev) return null;
            return {
              ...prev,
              isGameOver: true,
              winner: msg.winner,
              gameOverReason: msg.reason,
              redEloDelta: msg.redEloDelta,
              blackEloDelta: msg.blackEloDelta
            };
          });
          break;

        case 'OPPONENT_PRESENCE':
          if (!activeSessionRef.current) break;
          setOpponentDisconnected(!msg.connected);
          if (msg.connected) {
            setOpponentGraceSeconds(45);
          } else if (typeof msg.graceSeconds === 'number') {
            setOpponentGraceSeconds(msg.graceSeconds);
          }
          break;

        case 'PONG':
          break;

        case 'ERROR':
          if (
            !roomStateRef.current &&
            activeSessionRef.current &&
            msg.message.includes('Không tìm thấy phòng') &&
            msg.message.includes(activeSessionRef.current.roomCode)
          ) {
            roomSessionSeqRef.current += 1;
            pendingRoomIntentRef.current = { kind: 'none' };
            purgeQueuedRoomOutbound();
            activeSessionRef.current = null;
            clearSession();
          }
          setErrorMessage(msg.message);
          break;
      }
    },
    [clearLocalRoomState, clearSession, purgeQueuedRoomOutbound, saveSession]
  );

  const kickHttpPump = useCallback(async () => {
    if (typeof window === 'undefined' || !isMountedRef.current) return;
    if (transportRef.current !== 'http') return;

    const gen = httpTransportGenRef.current;
    if (activeHttpPumpGenRef.current === gen) return;
    activeHttpPumpGenRef.current = gen;

    try {
      let consecutiveAuthRestarts = 0;

      while (
        isMountedRef.current &&
        transportRef.current === 'http' &&
        httpTransportGenRef.current === gen
      ) {
        pruneHttpOutbox();

        const queue = httpOutboxRef.current;
        const curUid = authUidRef.current;
        const curAuthSeq = clientAuthSyncSeqRef.current;
        const pendingAuthSync = httpAuthSyncNeededRef.current;
        const hasMatchingAuthSync = Boolean(
          pendingAuthSync &&
            pendingAuthSync.seq === curAuthSeq &&
            pendingAuthSync.uid === curUid
        );
        if (pendingAuthSync && !hasMatchingAuthSync) {
          httpAuthSyncNeededRef.current = null;
        }

        if (queue.length === 0 && !hasMatchingAuthSync) {
          break;
        }

        const isUrgentSkipAuth = Boolean(
          queue.length > 0 && queue[0].skipAuthHeader && httpAuthSyncPendingRef.current
        );

        let expectedUid: string | null = curUid;
        let expectedAuthSeq = curAuthSeq;
        const headers: Record<string, string> = {
          'Content-Type': 'application/json'
        };
        let batch: ClientMessage[] = [];
        let consumedAuthSync = false;

        if (isUrgentSkipAuth) {
          const urgentEntries: QueuedHttpMessage[] = [];
          while (
            queue.length > 0 &&
            urgentEntries.length < MAX_QUEUED_MESSAGES &&
            queue[0].skipAuthHeader
          ) {
            const item = queue.shift();
            if (item) urgentEntries.push(item);
          }
          batch = urgentEntries.map((entry) => entry.msg);
          if (batch.length === 0) {
            continue;
          }
          consecutiveAuthRestarts = 0;
        } else {
          expectedUid = curUid;
          expectedAuthSeq = curAuthSeq;
          let cachedEntry: {
            authSeq: number;
            uid: string;
            promise: Promise<string | null>;
          } | null = null;

          if (expectedUid && getAuthTokenRef.current) {
            let tokenPromise: Promise<string | null>;

            if (httpAuthSyncPendingRef.current) {
              const existing = pendingHttpAuthTokenRef.current;
              if (
                existing &&
                existing.authSeq === expectedAuthSeq &&
                existing.uid === expectedUid
              ) {
                cachedEntry = existing;
                tokenPromise = existing.promise;
              } else {
                tokenPromise = Promise.resolve()
                  .then(() => getAuthTokenRef.current?.() ?? null)
                  .catch(() => null);
                cachedEntry = {
                  authSeq: expectedAuthSeq,
                  uid: expectedUid,
                  promise: tokenPromise
                };
                pendingHttpAuthTokenRef.current = cachedEntry;
              }
            } else {
              tokenPromise = Promise.resolve()
                .then(() => getAuthTokenRef.current?.() ?? null)
                .catch(() => null);
            }

            const tokenResult = await awaitTokenOrCancel(tokenPromise);

            if (
              !isMountedRef.current ||
              transportRef.current !== 'http' ||
              httpTransportGenRef.current !== gen
            ) {
              return;
            }

            if (tokenResult.cancelled) {
              consecutiveAuthRestarts += 1;
              if (consecutiveAuthRestarts > MAX_CONSECUTIVE_HTTP_AUTH_RESTARTS) {
                break;
              }
              continue;
            }

            if (
              authUidRef.current !== expectedUid ||
              clientAuthSyncSeqRef.current !== expectedAuthSeq
            ) {
              if (cachedEntry && pendingHttpAuthTokenRef.current === cachedEntry) {
                pendingHttpAuthTokenRef.current = null;
              }
              consecutiveAuthRestarts += 1;
              if (consecutiveAuthRestarts > MAX_CONSECUTIVE_HTTP_AUTH_RESTARTS) {
                break;
              }
              continue;
            }

            if (tokenResult.token) {
              headers.Authorization = `Bearer ${tokenResult.token}`;
            }
          }

          consecutiveAuthRestarts = 0;
          pruneHttpOutbox();

          if (
            httpOutboxRef.current.length > 0 &&
            httpOutboxRef.current[0].skipAuthHeader &&
            httpAuthSyncPendingRef.current
          ) {
            continue;
          }

          if (cachedEntry && pendingHttpAuthTokenRef.current === cachedEntry) {
            pendingHttpAuthTokenRef.current = null;
          }

          const normalEntries: QueuedHttpMessage[] = [];
          while (
            httpOutboxRef.current.length > 0 &&
            normalEntries.length < MAX_QUEUED_MESSAGES &&
            !(httpOutboxRef.current[0].skipAuthHeader && httpAuthSyncPendingRef.current)
          ) {
            const item = httpOutboxRef.current.shift();
            if (item) normalEntries.push(item);
          }
          batch = normalEntries.map((entry) => entry.msg);

          const latestPendingSync = httpAuthSyncNeededRef.current;
          if (
            latestPendingSync &&
            latestPendingSync.seq === expectedAuthSeq &&
            latestPendingSync.uid === expectedUid
          ) {
            consumedAuthSync = true;
            httpAuthSyncNeededRef.current = null;
          }

          if (batch.length === 0 && !consumedAuthSync) {
            continue;
          }
        }

        const pollRoomSessionSeq = roomSessionSeqRef.current;
        let data: { messages?: unknown };

        try {
          const res = await fetch('/api/mp', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              clientId: getClientId(),
              messages: batch
            })
          });

          if (
            !isMountedRef.current ||
            transportRef.current !== 'http' ||
            httpTransportGenRef.current !== gen
          ) {
            return;
          }

          if (!res.ok) {
            if (
              consumedAuthSync &&
              expectedUid !== null &&
              authUidRef.current === expectedUid &&
              clientAuthSyncSeqRef.current === expectedAuthSeq
            ) {
              httpAuthSyncNeededRef.current = { seq: expectedAuthSeq, uid: expectedUid };
            }
            httpFailureCountRef.current += 1;
            if (httpFailureCountRef.current >= 2) {
              setIsConnected(false);
            }
            break;
          }

          data = (await res.json()) as { messages?: unknown };
        } catch {
          if (
            !isMountedRef.current ||
            transportRef.current !== 'http' ||
            httpTransportGenRef.current !== gen
          ) {
            return;
          }
          if (
            consumedAuthSync &&
            expectedUid !== null &&
            authUidRef.current === expectedUid &&
            clientAuthSyncSeqRef.current === expectedAuthSeq
          ) {
            httpAuthSyncNeededRef.current = { seq: expectedAuthSeq, uid: expectedUid };
          }
          httpFailureCountRef.current += 1;
          if (httpFailureCountRef.current >= 2) {
            setIsConnected(false);
          }
          break;
        }

        if (
          !isMountedRef.current ||
          transportRef.current !== 'http' ||
          httpTransportGenRef.current !== gen
        ) {
          return;
        }

        httpFailureCountRef.current = 0;
        if (
          !isUrgentSkipAuth &&
          authUidRef.current === expectedUid &&
          clientAuthSyncSeqRef.current === expectedAuthSeq
        ) {
          lastSyncedAuthUidRef.current = expectedUid;
          httpAuthSyncPendingRef.current = false;
        }
        setIsConnected(true);

        const isStaleRoomPoll = pollRoomSessionSeq !== roomSessionSeqRef.current;
        if (Array.isArray(data?.messages)) {
          for (const srvMsg of data.messages as ServerMessage[]) {
            if (
              isStaleRoomPoll &&
              (ROOM_SCOPED_INBOUND_MESSAGE_TYPES.has(srvMsg.type) || srvMsg.type === 'ERROR')
            ) {
              continue;
            }
            processServerMessage(srvMsg);
          }
        }
      }
    } finally {
      if (activeHttpPumpGenRef.current === gen) {
        activeHttpPumpGenRef.current = null;
      }
    }
  }, [awaitTokenOrCancel, getClientId, processServerMessage, pruneHttpOutbox]);

  const runPeriodicHttpKeepalive = useCallback(async () => {
    if (typeof window === 'undefined' || !isMountedRef.current) return;
    if (transportRef.current !== 'http') return;

    const gen = httpTransportGenRef.current;
    if (
      activeHttpPumpGenRef.current === gen ||
      activeKeepaliveSeqRef.current !== null ||
      httpAuthSyncPendingRef.current ||
      httpOutboxRef.current.length > 0
    ) {
      return;
    }

    const seq = ++keepaliveTokenSeqRef.current;
    activeKeepaliveSeqRef.current = seq;
    let controller: AbortController | null = null;

    try {
      const expectedUid = authUidRef.current;
      const expectedAuthSeq = clientAuthSyncSeqRef.current;
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };

      if (expectedUid && getAuthTokenRef.current) {
        let idToken: string | null = null;
        try {
          idToken = await getAuthTokenRef.current();
        } catch {
          idToken = null;
        }
        if (
          !isMountedRef.current ||
          transportRef.current !== 'http' ||
          httpTransportGenRef.current !== gen ||
          keepaliveTokenSeqRef.current !== seq
        ) {
          return;
        }
        if (
          authUidRef.current !== expectedUid ||
          clientAuthSyncSeqRef.current !== expectedAuthSeq
        ) {
          return;
        }
        if (idToken) {
          headers.Authorization = `Bearer ${idToken}`;
        }
      }

      if (
        !isMountedRef.current ||
        transportRef.current !== 'http' ||
        httpTransportGenRef.current !== gen ||
        keepaliveTokenSeqRef.current !== seq ||
        authUidRef.current !== expectedUid ||
        clientAuthSyncSeqRef.current !== expectedAuthSeq ||
        activeHttpPumpGenRef.current === gen ||
        httpAuthSyncPendingRef.current ||
        httpOutboxRef.current.length > 0
      ) {
        return;
      }

      const pollRoomSessionSeq = roomSessionSeqRef.current;
      controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
      keepaliveAbortRef.current = controller;

      const res = await fetch('/api/mp', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          clientId: getClientId(),
          messages: []
        }),
        ...(controller ? { signal: controller.signal } : {})
      });

      if (keepaliveAbortRef.current === controller) {
        keepaliveAbortRef.current = null;
      }

      if (
        !isMountedRef.current ||
        transportRef.current !== 'http' ||
        httpTransportGenRef.current !== gen ||
        keepaliveTokenSeqRef.current !== seq
      ) {
        return;
      }

      if (controller?.signal.aborted) {
        return;
      }

      if (!res.ok) {
        httpFailureCountRef.current += 1;
        if (httpFailureCountRef.current >= 2) {
          setIsConnected(false);
        }
        return;
      }

      const data = (await res.json()) as { messages?: unknown };
      if (
        !isMountedRef.current ||
        transportRef.current !== 'http' ||
        httpTransportGenRef.current !== gen ||
        keepaliveTokenSeqRef.current !== seq
      ) {
        return;
      }

      httpFailureCountRef.current = 0;
      if (
        authUidRef.current === expectedUid &&
        clientAuthSyncSeqRef.current === expectedAuthSeq
      ) {
        lastSyncedAuthUidRef.current = expectedUid;
      }
      setIsConnected(true);

      const isStaleRoomPoll = pollRoomSessionSeq !== roomSessionSeqRef.current;
      if (Array.isArray(data?.messages)) {
        for (const srvMsg of data.messages as ServerMessage[]) {
          if (
            isStaleRoomPoll &&
            (ROOM_SCOPED_INBOUND_MESSAGE_TYPES.has(srvMsg.type) || srvMsg.type === 'ERROR')
          ) {
            continue;
          }
          processServerMessage(srvMsg);
        }
      }
    } catch {
      if (controller?.signal.aborted) {
        return;
      }
      if (
        !isMountedRef.current ||
        transportRef.current !== 'http' ||
        httpTransportGenRef.current !== gen ||
        keepaliveTokenSeqRef.current !== seq
      ) {
        return;
      }
      httpFailureCountRef.current += 1;
      if (httpFailureCountRef.current >= 2) {
        setIsConnected(false);
      }
    } finally {
      if (controller && keepaliveAbortRef.current === controller) {
        keepaliveAbortRef.current = null;
      }
      if (activeKeepaliveSeqRef.current === seq) {
        activeKeepaliveSeqRef.current = null;
      }
    }
  }, [getClientId, processServerMessage]);

  useEffect(() => {
    const nextUid = options?.authUid ?? null;
    const prevUid = authUidRef.current;
    authUidRef.current = nextUid;
    if (prevUid !== nextUid) {
      clientAuthSyncSeqRef.current += 1;
      httpAuthSyncNeededRef.current = null;
      httpAuthSyncPendingRef.current = false;
      pendingHttpAuthTokenRef.current = null;
      const wsQueue = pendingWsQueueRef.current;
      if (wsQueue.length > 0) {
        let writeIdx = 0;
        for (let i = 0; i < wsQueue.length; i++) {
          const type = wsQueue[i].type;
          if (ROOM_SCOPED_OUTBOUND_MESSAGE_TYPES.has(type) || type === 'AUTH_IDENTIFY') {
            continue;
          }
          wsQueue[writeIdx++] = wsQueue[i];
        }
        wsQueue.length = writeIdx;
      }
      if (!activeSessionRef.current) {
        pendingRoomIntentRef.current = { kind: 'none' };
      }
      abortActiveKeepalive();
      cancelPendingHttpTokenWait();
      if (transportRef.current === 'http' && httpOutboxRef.current.length > 0) {
        void Promise.resolve().then(() => {
          if (
            isMountedRef.current &&
            transportRef.current === 'http' &&
            httpOutboxRef.current.length > 0
          ) {
            void kickHttpPump();
          }
        });
      }
    }
  }, [options?.authUid, abortActiveKeepalive, cancelPendingHttpTokenWait, kickHttpPump]);

  const switchToHttpFallback = useCallback(() => {
    teardownWebSocket();
    resetHttpTransportState();
    transportRef.current = 'http';

    const allQueued = pendingWsQueueRef.current.splice(0);
    const hasQueuedJoinOrCreate = allQueued.some(
      (m) => m.type === 'ROOM_JOIN' || m.type === 'ROOM_CREATE'
    );
    const session = readActiveSession();
    const shouldRebindSession = Boolean(session && !hasQueuedJoinOrCreate);

    const reservedSlots = (shouldRebindSession ? 1 : 0) + 2;
    const availableSlots = Math.max(0, MAX_QUEUED_MESSAGES - reservedSlots);
    const firstBatchQueued = allQueued.slice(0, availableSlots);
    const overflowQueued = allQueued.slice(availableSlots);

    if (shouldRebindSession && session) {
      enqueueHttpMessage(
        {
          type: 'ROOM_JOIN',
          roomCode: session.roomCode,
          playerName: session.playerName,
          playerToken: session.playerToken,
          asSpectator: session.isSpectator
        },
        { isSessionRebind: true }
      );
    }
    for (const msg of firstBatchQueued) {
      enqueueHttpMessage(msg);
    }
    enqueueHttpMessage({ type: 'LOBBY_LIST' });
    enqueueHttpMessage({ type: 'LEADERBOARD_GET' });
    for (const msg of overflowQueued) {
      enqueueHttpMessage(msg);
    }

    void kickHttpPump();
  }, [enqueueHttpMessage, kickHttpPump, readActiveSession, resetHttpTransportState, teardownWebSocket]);

  const flushWsReadyQueue = useCallback(
    (targetWs: WebSocket) => {
      if (wsRef.current !== targetWs || targetWs.readyState !== WebSocket.OPEN) return;
      wsAuthReadyRef.current = true;

      const queued = pendingWsQueueRef.current.splice(0, MAX_QUEUED_MESSAGES);
      if (!wsInitialBootstrapFlushedRef.current) {
        wsInitialBootstrapFlushedRef.current = true;
        const hasQueuedJoinOrCreate = queued.some(
          (m) => m.type === 'ROOM_JOIN' || m.type === 'ROOM_CREATE'
        );
        const session = readActiveSession();
        if (session && !hasQueuedJoinOrCreate) {
          targetWs.send(
            JSON.stringify({
              type: 'ROOM_JOIN',
              roomCode: session.roomCode,
              playerName: session.playerName,
              playerToken: session.playerToken,
              asSpectator: session.isSpectator
            } satisfies ClientMessage)
          );
        }

        targetWs.send(JSON.stringify({ type: 'LOBBY_LIST' } satisfies ClientMessage));
        targetWs.send(JSON.stringify({ type: 'LEADERBOARD_GET' } satisfies ClientMessage));
      }

      for (const qMsg of queued) {
        if (wsRef.current !== targetWs || targetWs.readyState !== WebSocket.OPEN) break;
        targetWs.send(JSON.stringify(qMsg));
      }
    },
    [readActiveSession]
  );

  const send = useCallback(
    (msg: ClientMessage) => {
      if (
        transportRef.current === 'ws' &&
        wsAuthReadyRef.current &&
        wsRef.current &&
        wsRef.current.readyState === WebSocket.OPEN
      ) {
        wsRef.current.send(JSON.stringify(msg));
        return;
      }

      if (transportRef.current === 'http') {
        enqueueHttpMessage(msg);
        void kickHttpPump();
        return;
      }

      pendingWsQueueRef.current.push(msg);
      if (pendingWsQueueRef.current.length > MAX_QUEUED_MESSAGES) {
        pendingWsQueueRef.current.shift();
      }
    },
    [enqueueHttpMessage, kickHttpPump]
  );

  const connect = useCallback(
    (force = false) => {
      if (typeof window === 'undefined' || !isMountedRef.current) return;

      if (force) {
        teardownWebSocket();
        transportRef.current = 'none';
        resetHttpTransportState();
        setIsConnected(false);
      } else if (
        wsRef.current &&
        (wsRef.current.readyState === WebSocket.OPEN ||
          wsRef.current.readyState === WebSocket.CONNECTING)
      ) {
        return;
      }

      const envWs = process.env.NEXT_PUBLIC_WS_SERVER_URL?.trim();
      const isServerlessHost =
        typeof window !== 'undefined' && /\.vercel\.app$/i.test(window.location.hostname);

      let wsUrl: string | null = null;
      if (envWs && /^(wss?|https?):\/\//i.test(envWs)) {
        wsUrl = envWs.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
      } else if (!isServerlessHost) {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = window.location.host;
        wsUrl = `${protocol}//${host}/api/ws`;
      }

      if (!wsUrl) {
        switchToHttpFallback();
        return;
      }

      transportRef.current = 'none';
      wsAuthReadyRef.current = false;
      wsInitialBootstrapFlushedRef.current = false;

      try {
        const ws = new WebSocket(wsUrl);
        wsRef.current = ws;

        wsConnectTimeoutRef.current = setTimeout(() => {
          wsConnectTimeoutRef.current = null;
          if (wsRef.current !== ws) return;
          if (ws.readyState !== WebSocket.OPEN) {
            setIsConnected(false);
            if (shouldConnectRef.current && isMountedRef.current) {
              switchToHttpFallback();
            }
          }
        }, WS_CONNECT_TIMEOUT_MS);

        ws.onopen = () => {
          if (wsRef.current !== ws) return;
          if (wsConnectTimeoutRef.current) {
            clearTimeout(wsConnectTimeoutRef.current);
            wsConnectTimeoutRef.current = null;
          }
          resetHttpTransportState();
          transportRef.current = 'ws';

          const expectedUid = authUidRef.current;
          const openAuthSeq = ++clientAuthSyncSeqRef.current;
          lastSyncedAuthUidRef.current = expectedUid;
          wsAuthReadyRef.current = false;
          wsInitialBootstrapFlushedRef.current = false;

          setIsConnected(true);
          setErrorMessage(null);

          void (async () => {
            let idToken: string | null = null;
            if (expectedUid && getAuthTokenRef.current) {
              try {
                idToken = await getAuthTokenRef.current();
              } catch {
                idToken = null;
              }
            }
            if (wsRef.current !== ws || ws.readyState !== WebSocket.OPEN) return;
            if (
              clientAuthSyncSeqRef.current !== openAuthSeq ||
              authUidRef.current !== expectedUid
            ) {
              return;
            }

            if (idToken) {
              ws.send(
                JSON.stringify({ type: 'AUTH_IDENTIFY', idToken } satisfies ClientMessage)
              );
            }
            flushWsReadyQueue(ws);
          })();
        };

        ws.onmessage = (event) => {
          if (wsRef.current !== ws) return;
          try {
            const msg = JSON.parse(event.data) as ServerMessage;
            processServerMessage(msg);
          } catch (err) {
            console.error('Failed to parse WS server message:', err);
          }
        };

        ws.onclose = () => {
          if (wsRef.current !== ws) return;
          wsRef.current = null;
          wsAuthReadyRef.current = false;
          wsInitialBootstrapFlushedRef.current = false;
          if (wsConnectTimeoutRef.current) {
            clearTimeout(wsConnectTimeoutRef.current);
            wsConnectTimeoutRef.current = null;
          }
          setIsConnected(false);
          if (shouldConnectRef.current && isMountedRef.current) {
            switchToHttpFallback();
          }
        };

        ws.onerror = () => {
          if (wsRef.current !== ws) return;
          // onclose or wsConnectTimeoutRef will transition cleanly to HTTP fallback
        };
      } catch {
        wsRef.current = null;
        wsAuthReadyRef.current = false;
        wsInitialBootstrapFlushedRef.current = false;
        setIsConnected(false);
        if (shouldConnectRef.current && isMountedRef.current) {
          switchToHttpFallback();
        }
      }
    },
    [
      flushWsReadyQueue,
      processServerMessage,
      resetHttpTransportState,
      switchToHttpFallback,
      teardownWebSocket
    ]
  );

  const reconnect = useCallback(() => {
    shouldConnectRef.current = true;
    connect(true);
  }, [connect]);

  useEffect(() => {
    if (!isConnected) return;
    const currentUid = options?.authUid ?? null;
    if (lastSyncedAuthUidRef.current === currentUid) return;
    const prevSyncedUid = lastSyncedAuthUidRef.current;
    lastSyncedAuthUidRef.current = currentUid;
    let cancelled = false;

    if (
      transportRef.current === 'ws' &&
      wsRef.current &&
      wsRef.current.readyState === WebSocket.OPEN
    ) {
      const seq = ++clientAuthSyncSeqRef.current;
      const targetWs = wsRef.current;
      if (!currentUid) {
        targetWs.send(
          JSON.stringify({ type: 'AUTH_IDENTIFY', idToken: null } satisfies ClientMessage)
        );
        flushWsReadyQueue(targetWs);
      } else {
        wsAuthReadyRef.current = false;
        void (async () => {
          let idToken: string | null = null;
          if (getAuthTokenRef.current) {
            try {
              idToken = await getAuthTokenRef.current();
            } catch {
              idToken = null;
            }
          }
          if (
            cancelled ||
            clientAuthSyncSeqRef.current !== seq ||
            authUidRef.current !== currentUid ||
            wsRef.current !== targetWs ||
            targetWs.readyState !== WebSocket.OPEN
          ) {
            return;
          }
          if (idToken) {
            targetWs.send(
              JSON.stringify({ type: 'AUTH_IDENTIFY', idToken } satisfies ClientMessage)
            );
          } else if (prevSyncedUid && wsInitialBootstrapFlushedRef.current) {
            targetWs.send(
              JSON.stringify({ type: 'AUTH_IDENTIFY', idToken: null } satisfies ClientMessage)
            );
          }
          flushWsReadyQueue(targetWs);
        })();
      }
      return () => {
        cancelled = true;
      };
    }

    if (transportRef.current === 'http') {
      const seq = clientAuthSyncSeqRef.current;
      if (currentUid) {
        httpAuthSyncPendingRef.current = true;
        httpAuthSyncNeededRef.current = { seq, uid: currentUid };
      } else {
        httpAuthSyncPendingRef.current = false;
        httpAuthSyncNeededRef.current = null;
      }
      const timer = setTimeout(() => {
        if (
          cancelled ||
          transportRef.current !== 'http' ||
          clientAuthSyncSeqRef.current !== seq ||
          authUidRef.current !== currentUid
        ) {
          if (clientAuthSyncSeqRef.current === seq) {
            httpAuthSyncPendingRef.current = false;
          }
          if (httpAuthSyncNeededRef.current?.seq === seq) {
            httpAuthSyncNeededRef.current = null;
          }
          return;
        }
        if (currentUid) {
          if (
            httpAuthSyncNeededRef.current &&
            httpAuthSyncNeededRef.current.seq === seq &&
            httpAuthSyncNeededRef.current.uid === currentUid
          ) {
            void kickHttpPump();
          }
        } else {
          enqueueHttpMessage({ type: 'AUTH_IDENTIFY', idToken: null });
          void kickHttpPump();
        }
      }, 0);
      return () => {
        cancelled = true;
        clearTimeout(timer);
        if (clientAuthSyncSeqRef.current === seq) {
          httpAuthSyncPendingRef.current = false;
        }
        if (httpAuthSyncNeededRef.current?.seq === seq) {
          httpAuthSyncNeededRef.current = null;
        }
      };
    }

    return () => {
      cancelled = true;
    };
  }, [options?.authUid, isConnected, enqueueHttpMessage, kickHttpPump, flushWsReadyQueue]);

  useEffect(() => {
    let shouldAutoConnect = enabled;
    if (!shouldAutoConnect && typeof window !== 'undefined') {
      try {
        if (
          sessionStorage.getItem('xq_online_session') ||
          window.location.search.includes('room=')
        ) {
          shouldAutoConnect = true;
        }
      } catch {
        // ignore
      }
    }

    if (!shouldAutoConnect) {
      shouldConnectRef.current = false;
      return;
    }

    shouldConnectRef.current = true;

    const initTimer = setTimeout(() => {
      connect(false);
    }, 0);

    const httpPollTimer = setInterval(() => {
      if (transportRef.current !== 'http') return;
      const gen = httpTransportGenRef.current;
      const pendingAuthSync = httpAuthSyncNeededRef.current;
      const hasMatchingAuthSync = Boolean(
        pendingAuthSync &&
          pendingAuthSync.seq === clientAuthSyncSeqRef.current &&
          pendingAuthSync.uid === authUidRef.current
      );
      if (pendingAuthSync && !hasMatchingAuthSync) {
        httpAuthSyncNeededRef.current = null;
      }
      if (httpOutboxRef.current.length > 0 || hasMatchingAuthSync) {
        if (activeHttpPumpGenRef.current !== gen) {
          void kickHttpPump();
        }
        return;
      }
      void runPeriodicHttpKeepalive();
    }, 1200);

    const pingTimer = setInterval(() => {
      if (
        transportRef.current === 'ws' &&
        wsRef.current &&
        wsRef.current.readyState === WebSocket.OPEN
      ) {
        wsRef.current.send(JSON.stringify({ type: 'PING' } satisfies ClientMessage));
      }
    }, 25000);

    return () => {
      shouldConnectRef.current = false;
      clearTimeout(initTimer);
      clearInterval(httpPollTimer);
      clearInterval(pingTimer);
    };
  }, [enabled, connect, kickHttpPump, runPeriodicHttpKeepalive]);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      shouldConnectRef.current = false;
      transportRef.current = 'none';
      resetHttpTransportState();
      teardownWebSocket();
    };
  }, [resetHttpTransportState, teardownWebSocket]);

  const fetchLobbyRooms = useCallback(() => {
    setIsLoadingRooms(true);
    send({ type: 'LOBBY_LIST' });
  }, [send]);

  const fetchLeaderboard = useCallback(() => {
    setIsLoadingLeaderboard(true);
    send({ type: 'LEADERBOARD_GET' });
  }, [send]);

  const createRoom = useCallback(
    (
      hostName: string,
      hostColor: 'r' | 'b' | 'random' = 'random',
      timeLimit = 900,
      isPublic = true,
      isRanked = true,
      playerElo?: number,
      variant?: GameVariant,
      matchmake = false
    ) => {
      void hostColor;
      void isRanked;
      const trimmedName = hostName.trim();
      if (trimmedName) {
        lastKnownPlayerNameRef.current = trimmedName;
      }

      const prevSession = activeSessionRef.current;
      const priorExcluded = prevSession
        ? prevSession.roomCode
        : pendingRoomIntentRef.current.kind === 'create'
          ? pendingRoomIntentRef.current.excludedRoomCode
          : null;

      const replacesActiveRoom = Boolean(
        prevSession || httpOutboxRef.current.some((e) => e.replacesActiveRoom)
      );

      roomSessionSeqRef.current += 1;
      pendingRoomIntentRef.current = { kind: 'create', excludedRoomCode: priorExcluded };
      purgeQueuedRoomOutbound({ alsoStripRoomLeave: false });

      const hasOpenBootstrappedWs =
        transportRef.current === 'ws' &&
        wsInitialBootstrapFlushedRef.current &&
        wsRef.current !== null &&
        wsRef.current.readyState === WebSocket.OPEN;
      const isHttp = transportRef.current === 'http';

      let sentUrgentHttpLeave = false;
      if (prevSession) {
        if (hasOpenBootstrappedWs && !wsAuthReadyRef.current && wsRef.current) {
          // Unseat immediately before any pending post-open AUTH_IDENTIFY binds the new uid to Room A.
          wsRef.current.send(JSON.stringify({ type: 'ROOM_LEAVE' } satisfies ClientMessage));
        } else if (hasOpenBootstrappedWs) {
          send({ type: 'ROOM_LEAVE' });
        } else if (isHttp && httpAuthSyncPendingRef.current && !prevSession.isSpectator) {
          enqueueHttpMessage(
            { type: 'ROOM_LEAVE' },
            { skipAuthHeader: true, front: true }
          );
          cancelPendingHttpTokenWait();
          sentUrgentHttpLeave = true;
        }
        clearLocalRoomState();
      }

      if (isHttp && !httpAuthSyncPendingRef.current) {
        cancelPendingHttpTokenWait();
      }

      const createMsg: ClientMessage = {
        type: 'ROOM_CREATE',
        hostName: trimmedName,
        hostColor: 'random',
        timeLimit,
        isPublic,
        isRanked: true,
        playerElo,
        variant,
        matchmake
      };

      if (isHttp) {
        enqueueHttpMessage(
          createMsg,
          replacesActiveRoom && !sentUrgentHttpLeave
            ? { replacesActiveRoom: true }
            : undefined
        );
        void kickHttpPump();
      } else {
        send(createMsg);
      }
    },
    [
      cancelPendingHttpTokenWait,
      clearLocalRoomState,
      enqueueHttpMessage,
      kickHttpPump,
      purgeQueuedRoomOutbound,
      send
    ]
  );

  const joinRoom = useCallback(
    (
      roomCode: string,
      playerName: string,
      asSpectator = false,
      playerElo?: number
    ) => {
      const trimmedName = playerName.trim();
      if (trimmedName) {
        lastKnownPlayerNameRef.current = trimmedName;
      }
      const normalizedCode = roomCode.trim().toUpperCase();
      const prevSession = activeSessionRef.current;
      const isSameRoom = prevSession?.roomCode === normalizedCode;

      if (!isSameRoom) {
        const isHttp = transportRef.current === 'http';
        const hadPendingRoomReplace =
          isHttp && httpOutboxRef.current.some((e) => e.replacesActiveRoom);

        roomSessionSeqRef.current += 1;
        pendingRoomIntentRef.current = { kind: 'join', roomCode: normalizedCode };
        purgeQueuedRoomOutbound({ alsoStripRoomLeave: false });

        const hasOpenBootstrappedWs =
          transportRef.current === 'ws' &&
          wsInitialBootstrapFlushedRef.current &&
          wsRef.current !== null &&
          wsRef.current.readyState === WebSocket.OPEN;

        if (prevSession || hadPendingRoomReplace) {
          if (hasOpenBootstrappedWs && !wsAuthReadyRef.current && wsRef.current) {
            wsRef.current.send(JSON.stringify({ type: 'ROOM_LEAVE' } satisfies ClientMessage));
          } else if (hasOpenBootstrappedWs) {
            send({ type: 'ROOM_LEAVE' });
          } else if (isHttp) {
            if (httpAuthSyncPendingRef.current) {
              enqueueHttpMessage(
                { type: 'ROOM_LEAVE' },
                { skipAuthHeader: true, front: true }
              );
              cancelPendingHttpTokenWait();
            } else {
              enqueueHttpMessage({ type: 'ROOM_LEAVE' });
            }
          }
          if (prevSession) {
            clearLocalRoomState();
          }
        }

        if (isHttp && !httpAuthSyncPendingRef.current) {
          cancelPendingHttpTokenWait();
        }
      }

      send({
        type: 'ROOM_JOIN',
        roomCode: normalizedCode,
        playerName: trimmedName,
        asSpectator,
        playerElo
      });
    },
    [
      cancelPendingHttpTokenWait,
      clearLocalRoomState,
      enqueueHttpMessage,
      purgeQueuedRoomOutbound,
      send
    ]
  );

  const leaveRoom = useCallback(() => {
    roomSessionSeqRef.current += 1;
    pendingRoomIntentRef.current = { kind: 'none' };

    const hasOpenBootstrappedWs =
      transportRef.current === 'ws' &&
      wsInitialBootstrapFlushedRef.current &&
      wsRef.current !== null &&
      wsRef.current.readyState === WebSocket.OPEN;
    const isHttp = transportRef.current === 'http';

    purgeQueuedRoomOutbound({ alsoStripRoomLeave: true });

    if (hasOpenBootstrappedWs && !wsAuthReadyRef.current && wsRef.current) {
      // Unseat immediately before any pending post-open AUTH_IDENTIFY binds the new uid to the left room.
      wsRef.current.send(JSON.stringify({ type: 'ROOM_LEAVE' } satisfies ClientMessage));
    } else if (hasOpenBootstrappedWs) {
      send({ type: 'ROOM_LEAVE' });
    } else if (isHttp) {
      const shouldSkipAuth = httpAuthSyncPendingRef.current;
      enqueueHttpMessage(
        { type: 'ROOM_LEAVE' },
        shouldSkipAuth ? { skipAuthHeader: true, front: true } : undefined
      );
    }

    clearLocalRoomState();

    if (hasOpenBootstrappedWs) {
      send({ type: 'LOBBY_LIST' });
    } else if (isHttp) {
      enqueueHttpMessage({ type: 'LOBBY_LIST' });
      cancelPendingHttpTokenWait();
      void kickHttpPump();
    }
  }, [
    cancelPendingHttpTokenWait,
    clearLocalRoomState,
    enqueueHttpMessage,
    kickHttpPump,
    purgeQueuedRoomOutbound,
    send
  ]);

  const makeMove = useCallback(
    (move: Move) => {
      send({
        type: 'MOVE_MAKE',
        move: {
          fromR: move.fromR,
          fromC: move.fromC,
          toR: move.toR,
          toC: move.toC
        }
      });
    },
    [send]
  );

  const sendChat = useCallback(
    (text: string, isQuick = false) => {
      send({ type: 'CHAT_SEND', text, isQuick });
    },
    [send]
  );

  const offerDraw = useCallback(() => {
    send({ type: 'DRAW_OFFER' });
  }, [send]);

  const respondDraw = useCallback(
    (accept: boolean) => {
      send({ type: 'DRAW_RESPOND', accept });
      setIncomingDrawOffer(false);
    },
    [send]
  );

  const resign = useCallback(() => {
    send({ type: 'RESIGN' });
  }, [send]);

  const requestRematch = useCallback(() => {
    send({ type: 'REMATCH_REQUEST' });
  }, [send]);

  const clearError = useCallback(() => {
    setErrorMessage(null);
  }, []);

  return useMemo(
    () => ({
      isConnected,
      reconnect,
      isInRoom: roomState !== null,
      roomState,
      redTimer: clockState.redTimer,
      blackTimer: clockState.blackTimer,
      turnTimer: clockState.turnTimer,
      myColor,
      myToken,
      isSpectator,
      publicRooms,
      leaderboard,
      chatMessages,
      isLoadingRooms,
      isLoadingLeaderboard,
      errorMessage,
      incomingDrawOffer,
      opponentDisconnected,
      opponentGraceSeconds,
      fetchLobbyRooms,
      fetchLeaderboard,
      createRoom,
      joinRoom,
      leaveRoom,
      makeMove,
      sendChat,
      offerDraw,
      respondDraw,
      resign,
      requestRematch,
      clearError
    }),
    [
      isConnected,
      reconnect,
      roomState,
      clockState.redTimer,
      clockState.blackTimer,
      clockState.turnTimer,
      myColor,
      myToken,
      isSpectator,
      publicRooms,
      leaderboard,
      chatMessages,
      isLoadingRooms,
      isLoadingLeaderboard,
      errorMessage,
      incomingDrawOffer,
      opponentDisconnected,
      opponentGraceSeconds,
      fetchLobbyRooms,
      fetchLeaderboard,
      createRoom,
      joinRoom,
      leaveRoom,
      makeMove,
      sendChat,
      offerDraw,
      respondDraw,
      resign,
      requestRematch,
      clearError
    ]
  );
}

export type UseXiangqiSocketReturn = ReturnType<typeof useXiangqiSocket>;
