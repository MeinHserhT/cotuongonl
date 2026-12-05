import type { MutableRefObject } from 'react';
import type { ClientMessage, ServerMessage } from '@/lib/multiplayer-types';
import {
  MAX_HTTP_OUTBOX,
  ROOM_SCOPED_INBOUND_MESSAGE_TYPES,
  ROOM_SCOPED_OUTBOUND_MESSAGE_TYPES,
  type ActiveSession,
  type QueuedHttpMessage,
  type SocketTransportRefs
} from './socket-types';

export interface PruneOutboxState {
  roomSeq: number;
  authUid: string | null;
  authSeq: number;
  hasActiveSession: boolean;
  httpAuthSyncPending: boolean;
}

export function resolveWebSocketUrl(): string | null {
  const envWs = process.env.NEXT_PUBLIC_WS_SERVER_URL?.trim();
  const isServerlessHost =
    typeof window !== 'undefined' && /\.vercel\.app$/i.test(window.location.hostname);

  if (envWs && /^(wss?|https?):\/\//i.test(envWs)) {
    return envWs.replace(/^http:/i, 'ws:').replace(/^https:/i, 'wss:');
  }
  if (!isServerlessHost && typeof window !== 'undefined') {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/api/ws`;
  }
  return null;
}

export function buildSessionRebindMessage(session: ActiveSession): ClientMessage {
  return {
    type: 'ROOM_JOIN',
    roomCode: session.roomCode,
    playerName: session.playerName,
    playerToken: session.playerToken,
    asSpectator: session.isSpectator
  };
}

export function isOpenBootstrappedWs(refs: SocketTransportRefs): boolean {
  return (
    refs.transportRef.current === 'ws' &&
    refs.wsInitialBootstrapFlushedRef.current &&
    refs.wsRef.current !== null &&
    refs.wsRef.current.readyState === WebSocket.OPEN
  );
}

export function awaitTokenOrCancelWithRef(
  tokenPromise: Promise<string | null>,
  cancelRef: MutableRefObject<(() => void) | null>
): Promise<{ cancelled: true } | { cancelled: false; token: string | null }> {
  return new Promise((resolve) => {
    let settled = false;
    const cancel = () => {
      if (settled) return;
      settled = true;
      if (cancelRef.current === cancel) {
        cancelRef.current = null;
      }
      resolve({ cancelled: true });
    };
    cancelRef.current = cancel;

    tokenPromise.then(
      (token) => {
        if (settled) return;
        settled = true;
        if (cancelRef.current === cancel) {
          cancelRef.current = null;
        }
        resolve({ cancelled: false, token: token || null });
      },
      () => {
        if (settled) return;
        settled = true;
        if (cancelRef.current === cancel) {
          cancelRef.current = null;
        }
        resolve({ cancelled: false, token: null });
      }
    );
  });
}

export function pruneHttpOutboxQueue(
  queue: QueuedHttpMessage[],
  state: PruneOutboxState
): void {
  if (queue.length === 0) return;

  const { roomSeq, authUid, authSeq, hasActiveSession, httpAuthSyncPending } = state;

  let writeIdx = 0;
  let needsFallbackLeave = false;
  let hasRoomLeave = false;

  for (let i = 0; i < queue.length; i++) {
    const entry = queue[i];
    const type = entry.msg.type;

    if (ROOM_SCOPED_OUTBOUND_MESSAGE_TYPES.has(type) && entry.roomSeq !== roomSeq) {
      continue;
    }

    if (entry.isSessionRebind && !hasActiveSession) {
      continue;
    }

    if (type === 'ROOM_LEAVE' && entry.roomSeq !== roomSeq && hasActiveSession) {
      continue;
    }

    const authChanged = entry.authUid !== authUid || entry.authSeq !== authSeq;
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

  // Ensure server-side seat release if a room-replacing create was dropped by an auth switch.
  if (needsFallbackLeave && !hasRoomLeave) {
    queue.unshift({
      msg: { type: 'ROOM_LEAVE' },
      roomSeq,
      authSeq,
      authUid,
      ...(httpAuthSyncPending ? { skipAuthHeader: true } : {})
    });
  }
}

export function purgeRoomOutboundQueues(
  wsQueue: ClientMessage[],
  httpQueue: QueuedHttpMessage[],
  alsoStripRoomLeave: boolean
): void {
  if (wsQueue.length > 0) {
    let writeIdx = 0;
    for (let i = 0; i < wsQueue.length; i++) {
      const type = wsQueue[i].type;
      if (
        ROOM_SCOPED_OUTBOUND_MESSAGE_TYPES.has(type) ||
        (alsoStripRoomLeave && type === 'ROOM_LEAVE')
      ) {
        continue;
      }
      wsQueue[writeIdx++] = wsQueue[i];
    }
    wsQueue.length = writeIdx;
  }

  if (httpQueue.length > 0) {
    let writeIdx = 0;
    for (let i = 0; i < httpQueue.length; i++) {
      const type = httpQueue[i].msg.type;
      if (
        ROOM_SCOPED_OUTBOUND_MESSAGE_TYPES.has(type) ||
        (alsoStripRoomLeave && type === 'ROOM_LEAVE')
      ) {
        continue;
      }
      httpQueue[writeIdx++] = httpQueue[i];
    }
    httpQueue.length = writeIdx;
  }
}

export function purgeWsQueueOnAuthChange(wsQueue: ClientMessage[]): void {
  if (wsQueue.length === 0) return;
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

export function enqueueHttpOutboxEntry(
  queue: QueuedHttpMessage[],
  entry: QueuedHttpMessage,
  front: boolean
): void {
  if (entry.msg.type === 'ROOM_LEAVE') {
    for (let i = queue.length - 1; i >= 0; i--) {
      if (queue[i].msg.type === 'ROOM_LEAVE') {
        queue.splice(i, 1);
      }
    }
  }

  if (front) {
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
}

export function dispatchInboundPollMessages(
  messages: unknown,
  isStaleRoomPoll: boolean,
  onMessage: (msg: ServerMessage) => void
): void {
  if (!Array.isArray(messages)) return;
  for (const srvMsg of messages as ServerMessage[]) {
    if (
      isStaleRoomPoll &&
      (ROOM_SCOPED_INBOUND_MESSAGE_TYPES.has(srvMsg.type) || srvMsg.type === 'ERROR')
    ) {
      continue;
    }
    onMessage(srvMsg);
  }
}
