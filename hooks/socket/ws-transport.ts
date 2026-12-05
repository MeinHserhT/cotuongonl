import type { Dispatch, SetStateAction } from 'react';
import type { ClientMessage, ServerMessage } from '@/lib/multiplayer-types';
import {
  MAX_QUEUED_MESSAGES,
  WS_CONNECT_TIMEOUT_MS,
  type ActiveSession,
  type SocketTransportRefs
} from './socket-types';
import { buildSessionRebindMessage, resolveWebSocketUrl } from './transport-helpers';

export interface WsConnectContext {
  refs: SocketTransportRefs;
  teardownWebSocket: () => void;
  resetHttpTransportState: () => void;
  switchToHttpFallback: () => void;
  flushWsReadyQueue: (targetWs: WebSocket) => void;
  processServerMessage: (msg: ServerMessage) => void;
  setIsConnected: Dispatch<SetStateAction<boolean>>;
  setErrorMessage: Dispatch<SetStateAction<string | null>>;
}

export interface AuthTransportSyncContext {
  refs: SocketTransportRefs;
  flushWsReadyQueue: (targetWs: WebSocket) => void;
  enqueueHttpMessage: (msg: ClientMessage) => void;
  kickHttpPump: () => Promise<void>;
}

export function teardownWs(refs: SocketTransportRefs): void {
  if (refs.wsConnectTimeoutRef.current) {
    clearTimeout(refs.wsConnectTimeoutRef.current);
    refs.wsConnectTimeoutRef.current = null;
  }
  refs.wsAuthReadyRef.current = false;
  refs.wsInitialBootstrapFlushedRef.current = false;
  const existing = refs.wsRef.current;
  refs.wsRef.current = null;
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
      // Ignore close errors on already-closing sockets
    }
  }
}

export function flushWsQueue(
  targetWs: WebSocket,
  refs: SocketTransportRefs,
  readActiveSession: () => ActiveSession | null
): void {
  if (refs.wsRef.current !== targetWs || targetWs.readyState !== WebSocket.OPEN) return;
  refs.wsAuthReadyRef.current = true;

  const queued = refs.pendingWsQueueRef.current.splice(0, MAX_QUEUED_MESSAGES);
  if (!refs.wsInitialBootstrapFlushedRef.current) {
    refs.wsInitialBootstrapFlushedRef.current = true;
    const hasQueuedJoinOrCreate = queued.some(
      (m) => m.type === 'ROOM_JOIN' || m.type === 'ROOM_CREATE'
    );
    const session = readActiveSession();
    if (session && !hasQueuedJoinOrCreate) {
      targetWs.send(JSON.stringify(buildSessionRebindMessage(session)));
    }

    targetWs.send(JSON.stringify({ type: 'LOBBY_LIST' } satisfies ClientMessage));
    targetWs.send(JSON.stringify({ type: 'LEADERBOARD_GET' } satisfies ClientMessage));
  }

  for (const qMsg of queued) {
    if (refs.wsRef.current !== targetWs || targetWs.readyState !== WebSocket.OPEN) break;
    targetWs.send(JSON.stringify(qMsg));
  }
}

export function openWebSocketConnection(force: boolean, ctx: WsConnectContext): void {
  const { refs } = ctx;
  if (typeof window === 'undefined' || !refs.isMountedRef.current) return;

  if (force) {
    ctx.teardownWebSocket();
    refs.transportRef.current = 'none';
    ctx.resetHttpTransportState();
    ctx.setIsConnected(false);
  } else if (
    refs.wsRef.current &&
    (refs.wsRef.current.readyState === WebSocket.OPEN ||
      refs.wsRef.current.readyState === WebSocket.CONNECTING)
  ) {
    return;
  }

  const wsUrl = resolveWebSocketUrl();
  if (!wsUrl) {
    ctx.switchToHttpFallback();
    return;
  }

  refs.transportRef.current = 'none';
  refs.wsAuthReadyRef.current = false;
  refs.wsInitialBootstrapFlushedRef.current = false;

  try {
    const ws = new WebSocket(wsUrl);
    refs.wsRef.current = ws;

    refs.wsConnectTimeoutRef.current = setTimeout(() => {
      refs.wsConnectTimeoutRef.current = null;
      if (refs.wsRef.current !== ws) return;
      if (ws.readyState !== WebSocket.OPEN) {
        ctx.setIsConnected(false);
        if (refs.shouldConnectRef.current && refs.isMountedRef.current) {
          ctx.switchToHttpFallback();
        }
      }
    }, WS_CONNECT_TIMEOUT_MS);

    ws.onopen = () => {
      if (refs.wsRef.current !== ws) return;
      if (refs.wsConnectTimeoutRef.current) {
        clearTimeout(refs.wsConnectTimeoutRef.current);
        refs.wsConnectTimeoutRef.current = null;
      }
      ctx.resetHttpTransportState();
      refs.transportRef.current = 'ws';

      const expectedUid = refs.authUidRef.current;
      const openAuthSeq = ++refs.clientAuthSyncSeqRef.current;
      refs.lastSyncedAuthUidRef.current = expectedUid;
      refs.wsAuthReadyRef.current = false;
      refs.wsInitialBootstrapFlushedRef.current = false;

      ctx.setIsConnected(true);
      ctx.setErrorMessage(null);

      void (async () => {
        let idToken: string | null = null;
        if (expectedUid && refs.getAuthTokenRef.current) {
          try {
            idToken = await refs.getAuthTokenRef.current();
          } catch {
            idToken = null;
          }
        }
        if (refs.wsRef.current !== ws || ws.readyState !== WebSocket.OPEN) return;
        if (
          refs.clientAuthSyncSeqRef.current !== openAuthSeq ||
          refs.authUidRef.current !== expectedUid
        ) {
          return;
        }

        if (idToken) {
          ws.send(JSON.stringify({ type: 'AUTH_IDENTIFY', idToken } satisfies ClientMessage));
        }
        ctx.flushWsReadyQueue(ws);
      })();
    };

    ws.onmessage = (event) => {
      if (refs.wsRef.current !== ws) return;
      try {
        const msg = JSON.parse(event.data) as ServerMessage;
        ctx.processServerMessage(msg);
      } catch (err) {
        console.error('Failed to parse WS server message:', err);
      }
    };

    ws.onclose = () => {
      if (refs.wsRef.current !== ws) return;
      refs.wsRef.current = null;
      refs.wsAuthReadyRef.current = false;
      refs.wsInitialBootstrapFlushedRef.current = false;
      if (refs.wsConnectTimeoutRef.current) {
        clearTimeout(refs.wsConnectTimeoutRef.current);
        refs.wsConnectTimeoutRef.current = null;
      }
      ctx.setIsConnected(false);
      if (refs.shouldConnectRef.current && refs.isMountedRef.current) {
        ctx.switchToHttpFallback();
      }
    };

    ws.onerror = () => {
      if (refs.wsRef.current !== ws) return;
      // onclose or wsConnectTimeoutRef transitions cleanly to HTTP fallback
    };
  } catch {
    refs.wsRef.current = null;
    refs.wsAuthReadyRef.current = false;
    refs.wsInitialBootstrapFlushedRef.current = false;
    ctx.setIsConnected(false);
    if (refs.shouldConnectRef.current && refs.isMountedRef.current) {
      ctx.switchToHttpFallback();
    }
  }
}

export function startAuthTransportSync(
  currentUid: string | null,
  prevSyncedUid: string | null | undefined,
  ctx: AuthTransportSyncContext
): () => void {
  const { refs } = ctx;
  let cancelled = false;

  if (
    refs.transportRef.current === 'ws' &&
    refs.wsRef.current &&
    refs.wsRef.current.readyState === WebSocket.OPEN
  ) {
    const seq = ++refs.clientAuthSyncSeqRef.current;
    const targetWs = refs.wsRef.current;
    if (!currentUid) {
      targetWs.send(
        JSON.stringify({ type: 'AUTH_IDENTIFY', idToken: null } satisfies ClientMessage)
      );
      ctx.flushWsReadyQueue(targetWs);
    } else {
      refs.wsAuthReadyRef.current = false;
      void (async () => {
        let idToken: string | null = null;
        if (refs.getAuthTokenRef.current) {
          try {
            idToken = await refs.getAuthTokenRef.current();
          } catch {
            idToken = null;
          }
        }
        if (
          cancelled ||
          refs.clientAuthSyncSeqRef.current !== seq ||
          refs.authUidRef.current !== currentUid ||
          refs.wsRef.current !== targetWs ||
          targetWs.readyState !== WebSocket.OPEN
        ) {
          return;
        }
        if (idToken) {
          targetWs.send(
            JSON.stringify({ type: 'AUTH_IDENTIFY', idToken } satisfies ClientMessage)
          );
        } else if (prevSyncedUid && refs.wsInitialBootstrapFlushedRef.current) {
          targetWs.send(
            JSON.stringify({ type: 'AUTH_IDENTIFY', idToken: null } satisfies ClientMessage)
          );
        }
        ctx.flushWsReadyQueue(targetWs);
      })();
    }
    return () => {
      cancelled = true;
    };
  }

  if (refs.transportRef.current === 'http') {
    const seq = refs.clientAuthSyncSeqRef.current;
    if (currentUid) {
      refs.httpAuthSyncPendingRef.current = true;
      refs.httpAuthSyncNeededRef.current = { seq, uid: currentUid };
    } else {
      refs.httpAuthSyncPendingRef.current = false;
      refs.httpAuthSyncNeededRef.current = null;
    }
    const timer = setTimeout(() => {
      if (
        cancelled ||
        refs.transportRef.current !== 'http' ||
        refs.clientAuthSyncSeqRef.current !== seq ||
        refs.authUidRef.current !== currentUid
      ) {
        if (refs.clientAuthSyncSeqRef.current === seq) {
          refs.httpAuthSyncPendingRef.current = false;
        }
        if (refs.httpAuthSyncNeededRef.current?.seq === seq) {
          refs.httpAuthSyncNeededRef.current = null;
        }
        return;
      }
      if (currentUid) {
        if (
          refs.httpAuthSyncNeededRef.current &&
          refs.httpAuthSyncNeededRef.current.seq === seq &&
          refs.httpAuthSyncNeededRef.current.uid === currentUid
        ) {
          void ctx.kickHttpPump();
        }
      } else {
        ctx.enqueueHttpMessage({ type: 'AUTH_IDENTIFY', idToken: null });
        void ctx.kickHttpPump();
      }
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (refs.clientAuthSyncSeqRef.current === seq) {
        refs.httpAuthSyncPendingRef.current = false;
      }
      if (refs.httpAuthSyncNeededRef.current?.seq === seq) {
        refs.httpAuthSyncNeededRef.current = null;
      }
    };
  }

  return () => {
    cancelled = true;
  };
}
