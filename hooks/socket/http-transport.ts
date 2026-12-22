import type { Dispatch, SetStateAction } from 'react';
import type { ClientMessage, ServerMessage } from '@/lib/multiplayer-types';
import {
  MAX_CONSECUTIVE_HTTP_AUTH_RESTARTS,
  MAX_QUEUED_MESSAGES,
  type ActiveSession,
  type PendingHttpAuthToken,
  type QueuedHttpMessage,
  type SocketTransportRefs
} from './socket-types';
import {
  awaitTokenOrCancelWithRef,
  buildSessionRebindMessage,
  dispatchInboundPollMessages
} from './transport-helpers';

export interface HttpTransportContext {
  refs: SocketTransportRefs;
  getClientId: () => string;
  pruneHttpOutbox: () => void;
  processServerMessage: (msg: ServerMessage) => void;
  setIsConnected: Dispatch<SetStateAction<boolean>>;
  setErrorMessage?: Dispatch<SetStateAction<string | null>>;
}

function getHttpStatusErrorMessage(status: number): string | null {
  if (status === 401 || status === 403) {
    return 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn. Hãy đăng nhập lại.';
  }
  if (status === 429) {
    return 'Bạn gửi quá nhiều yêu cầu. Vui lòng đợi vài giây rồi thử lại.';
  }
  if (status >= 500) {
    return 'Máy chủ đang tạm bận. Hệ thống sẽ tự động kết nối lại.';
  }
  return null;
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

export interface HttpFallbackContext {
  refs: SocketTransportRefs;
  teardownWebSocket: () => void;
  resetHttpTransportState: () => void;
  readActiveSession: () => ActiveSession | null;
  enqueueHttpMessage: (
    msg: ClientMessage,
    opts?: {
      skipAuthHeader?: boolean;
      isSessionRebind?: boolean;
      front?: boolean;
      replacesActiveRoom?: boolean;
    }
  ) => void;
  kickHttpPump: () => Promise<void>;
}

export function cancelHttpTokenWait(refs: SocketTransportRefs): void {
  const cancel = refs.httpTokenWaitCancelRef.current;
  if (cancel) {
    refs.httpTokenWaitCancelRef.current = null;
    cancel();
  }
}

export function abortKeepalive(refs: SocketTransportRefs): void {
  refs.keepaliveTokenSeqRef.current += 1;
  refs.activeKeepaliveSeqRef.current = null;
  const controller = refs.keepaliveAbortRef.current;
  if (controller) {
    refs.keepaliveAbortRef.current = null;
    try {
      controller.abort();
    } catch {
      // Ignore abort errors on already-completed fetches
    }
  }
}

export function resetHttpState(refs: SocketTransportRefs): void {
  refs.httpTransportGenRef.current += 1;
  refs.httpFailureCountRef.current = 0;
  refs.httpOutboxRef.current = [];
  refs.httpAuthSyncNeededRef.current = null;
  refs.httpAuthSyncPendingRef.current = false;
  refs.pendingHttpAuthTokenRef.current = null;
  abortKeepalive(refs);
  cancelHttpTokenWait(refs);
}

export async function runHttpPump(ctx: HttpTransportContext): Promise<void> {
  const { refs } = ctx;
  if (typeof window === 'undefined' || !refs.isMountedRef.current) return;
  if (refs.transportRef.current !== 'http') return;

  const gen = refs.httpTransportGenRef.current;
  if (refs.activeHttpPumpGenRef.current === gen) return;
  refs.activeHttpPumpGenRef.current = gen;

  const isStaleGeneration = () =>
    !refs.isMountedRef.current ||
    refs.transportRef.current !== 'http' ||
    refs.httpTransportGenRef.current !== gen;

  try {
    let consecutiveAuthRestarts = 0;

    while (!isStaleGeneration()) {
      ctx.pruneHttpOutbox();

      const queue = refs.httpOutboxRef.current;
      const curUid = refs.authUidRef.current;
      const curAuthSeq = refs.clientAuthSyncSeqRef.current;
      const pendingAuthSync = refs.httpAuthSyncNeededRef.current;
      const hasMatchingAuthSync = Boolean(
        pendingAuthSync &&
          pendingAuthSync.seq === curAuthSeq &&
          pendingAuthSync.uid === curUid
      );
      if (pendingAuthSync && !hasMatchingAuthSync) {
        refs.httpAuthSyncNeededRef.current = null;
      }

      if (queue.length === 0 && !hasMatchingAuthSync) {
        break;
      }

      const isUrgentSkipAuth = Boolean(
        queue.length > 0 && queue[0].skipAuthHeader && refs.httpAuthSyncPendingRef.current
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
        let cachedEntry: PendingHttpAuthToken | null = null;

        if (expectedUid && refs.getAuthTokenRef.current) {
          let tokenPromise: Promise<string | null>;

          if (refs.httpAuthSyncPendingRef.current) {
            const existing = refs.pendingHttpAuthTokenRef.current;
            if (
              existing &&
              existing.authSeq === expectedAuthSeq &&
              existing.uid === expectedUid
            ) {
              cachedEntry = existing;
              tokenPromise = existing.promise;
            } else {
              tokenPromise = Promise.resolve()
                .then(() => refs.getAuthTokenRef.current?.() ?? null)
                .catch(() => null);
              cachedEntry = {
                authSeq: expectedAuthSeq,
                uid: expectedUid,
                promise: tokenPromise
              };
              refs.pendingHttpAuthTokenRef.current = cachedEntry;
            }
          } else {
            tokenPromise = Promise.resolve()
              .then(() => refs.getAuthTokenRef.current?.() ?? null)
              .catch(() => null);
          }

          const tokenResult = await awaitTokenOrCancelWithRef(
            tokenPromise,
            refs.httpTokenWaitCancelRef
          );

          if (isStaleGeneration()) {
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
            refs.authUidRef.current !== expectedUid ||
            refs.clientAuthSyncSeqRef.current !== expectedAuthSeq
          ) {
            if (cachedEntry && refs.pendingHttpAuthTokenRef.current === cachedEntry) {
              refs.pendingHttpAuthTokenRef.current = null;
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
        ctx.pruneHttpOutbox();

        if (
          refs.httpOutboxRef.current.length > 0 &&
          refs.httpOutboxRef.current[0].skipAuthHeader &&
          refs.httpAuthSyncPendingRef.current
        ) {
          continue;
        }

        if (cachedEntry && refs.pendingHttpAuthTokenRef.current === cachedEntry) {
          refs.pendingHttpAuthTokenRef.current = null;
        }

        const normalEntries: QueuedHttpMessage[] = [];
        while (
          refs.httpOutboxRef.current.length > 0 &&
          normalEntries.length < MAX_QUEUED_MESSAGES &&
          !(refs.httpOutboxRef.current[0].skipAuthHeader && refs.httpAuthSyncPendingRef.current)
        ) {
          const item = refs.httpOutboxRef.current.shift();
          if (item) normalEntries.push(item);
        }
        batch = normalEntries.map((entry) => entry.msg);

        const latestPendingSync = refs.httpAuthSyncNeededRef.current;
        if (
          latestPendingSync &&
          latestPendingSync.seq === expectedAuthSeq &&
          latestPendingSync.uid === expectedUid
        ) {
          consumedAuthSync = true;
          refs.httpAuthSyncNeededRef.current = null;
        }

        if (batch.length === 0 && !consumedAuthSync) {
          continue;
        }
      }

      const pollRoomSessionSeq = refs.roomSessionSeqRef.current;
      let data: { messages?: unknown };

      const restoreAuthSyncOnFailure = () => {
        if (
          consumedAuthSync &&
          expectedUid !== null &&
          refs.authUidRef.current === expectedUid &&
          refs.clientAuthSyncSeqRef.current === expectedAuthSeq
        ) {
          refs.httpAuthSyncNeededRef.current = { seq: expectedAuthSeq, uid: expectedUid };
        }
        refs.httpFailureCountRef.current += 1;
        if (refs.httpFailureCountRef.current >= 2) {
          ctx.setIsConnected(false);
        }
      };

      try {
        const res = await fetch('/api/mp', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            clientId: ctx.getClientId(),
            messages: batch
          })
        });

        if (isStaleGeneration()) {
          return;
        }

        if (!res.ok) {
          restoreAuthSyncOnFailure();
          const statusMsg = getHttpStatusErrorMessage(res.status);
          if (statusMsg && (res.status === 401 || res.status === 403 || res.status === 429 || refs.httpFailureCountRef.current >= 2)) {
            ctx.setErrorMessage?.(statusMsg);
          }
          break;
        }

        data = (await res.json()) as { messages?: unknown };
      } catch {
        if (isStaleGeneration()) {
          return;
        }
        restoreAuthSyncOnFailure();
        if (isBrowserOffline()) {
          ctx.setErrorMessage?.('Thiết bị đang ngoại tuyến. Kiểm tra kết nối mạng rồi thử lại.');
        } else if (refs.httpFailureCountRef.current >= 2) {
          ctx.setErrorMessage?.('Mất kết nối tới máy chủ. Hệ thống đang thử kết nối lại.');
        }
        break;
      }

      if (isStaleGeneration()) {
        return;
      }

      refs.httpFailureCountRef.current = 0;
      if (
        !isUrgentSkipAuth &&
        refs.authUidRef.current === expectedUid &&
        refs.clientAuthSyncSeqRef.current === expectedAuthSeq
      ) {
        refs.lastSyncedAuthUidRef.current = expectedUid;
        refs.httpAuthSyncPendingRef.current = false;
      }
      ctx.setIsConnected(true);

      const isStaleRoomPoll = pollRoomSessionSeq !== refs.roomSessionSeqRef.current;
      dispatchInboundPollMessages(data?.messages, isStaleRoomPoll, ctx.processServerMessage);
    }
  } finally {
    if (refs.activeHttpPumpGenRef.current === gen) {
      refs.activeHttpPumpGenRef.current = null;
    }
  }
}

export async function runHttpKeepalive(ctx: HttpTransportContext): Promise<void> {
  const { refs } = ctx;
  if (typeof window === 'undefined' || !refs.isMountedRef.current) return;
  if (refs.transportRef.current !== 'http') return;

  const gen = refs.httpTransportGenRef.current;
  if (
    refs.activeHttpPumpGenRef.current === gen ||
    refs.activeKeepaliveSeqRef.current !== null ||
    refs.httpAuthSyncPendingRef.current ||
    refs.httpOutboxRef.current.length > 0
  ) {
    return;
  }

  const seq = ++refs.keepaliveTokenSeqRef.current;
  refs.activeKeepaliveSeqRef.current = seq;
  let controller: AbortController | null = null;

  const isStaleKeepalive = () =>
    !refs.isMountedRef.current ||
    refs.transportRef.current !== 'http' ||
    refs.httpTransportGenRef.current !== gen ||
    refs.keepaliveTokenSeqRef.current !== seq;

  try {
    const expectedUid = refs.authUidRef.current;
    const expectedAuthSeq = refs.clientAuthSyncSeqRef.current;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json'
    };

    if (expectedUid && refs.getAuthTokenRef.current) {
      let idToken: string | null = null;
      try {
        idToken = await refs.getAuthTokenRef.current();
      } catch {
        idToken = null;
      }
      if (isStaleKeepalive()) {
        return;
      }
      if (
        refs.authUidRef.current !== expectedUid ||
        refs.clientAuthSyncSeqRef.current !== expectedAuthSeq
      ) {
        return;
      }
      if (idToken) {
        headers.Authorization = `Bearer ${idToken}`;
      }
    }

    if (
      isStaleKeepalive() ||
      refs.authUidRef.current !== expectedUid ||
      refs.clientAuthSyncSeqRef.current !== expectedAuthSeq ||
      refs.activeHttpPumpGenRef.current === gen ||
      refs.httpAuthSyncPendingRef.current ||
      refs.httpOutboxRef.current.length > 0
    ) {
      return;
    }

    const pollRoomSessionSeq = refs.roomSessionSeqRef.current;
    controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    refs.keepaliveAbortRef.current = controller;

    const res = await fetch('/api/mp', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        clientId: ctx.getClientId(),
        messages: []
      }),
      ...(controller ? { signal: controller.signal } : {})
    });

    if (refs.keepaliveAbortRef.current === controller) {
      refs.keepaliveAbortRef.current = null;
    }

    if (isStaleKeepalive() || controller?.signal.aborted) {
      return;
    }

    if (!res.ok) {
      refs.httpFailureCountRef.current += 1;
      if (refs.httpFailureCountRef.current >= 2) {
        ctx.setIsConnected(false);
      }
      const statusMsg = getHttpStatusErrorMessage(res.status);
      if (statusMsg && (res.status === 401 || res.status === 403 || res.status === 429 || refs.httpFailureCountRef.current >= 2)) {
        ctx.setErrorMessage?.(statusMsg);
      }
      return;
    }

    const data = (await res.json()) as { messages?: unknown };
    if (isStaleKeepalive()) {
      return;
    }

    refs.httpFailureCountRef.current = 0;
    if (
      refs.authUidRef.current === expectedUid &&
      refs.clientAuthSyncSeqRef.current === expectedAuthSeq
    ) {
      refs.lastSyncedAuthUidRef.current = expectedUid;
    }
    ctx.setIsConnected(true);

    const isStaleRoomPoll = pollRoomSessionSeq !== refs.roomSessionSeqRef.current;
    dispatchInboundPollMessages(data?.messages, isStaleRoomPoll, ctx.processServerMessage);
  } catch {
    if (controller?.signal.aborted || isStaleKeepalive()) {
      return;
    }
    refs.httpFailureCountRef.current += 1;
    if (refs.httpFailureCountRef.current >= 2) {
      ctx.setIsConnected(false);
      ctx.setErrorMessage?.(
        isBrowserOffline()
          ? 'Thiết bị đang ngoại tuyến. Kiểm tra kết nối mạng rồi thử lại.'
          : 'Mất kết nối tới máy chủ. Hệ thống đang thử kết nối lại.'
      );
    }
  } finally {
    if (controller && refs.keepaliveAbortRef.current === controller) {
      refs.keepaliveAbortRef.current = null;
    }
    if (refs.activeKeepaliveSeqRef.current === seq) {
      refs.activeKeepaliveSeqRef.current = null;
    }
  }
}

export function transitionToHttpFallback(ctx: HttpFallbackContext): void {
  const { refs } = ctx;
  ctx.teardownWebSocket();
  ctx.resetHttpTransportState();
  refs.transportRef.current = 'http';

  const allQueued = refs.pendingWsQueueRef.current.splice(0);
  const hasQueuedJoinOrCreate = allQueued.some(
    (m) => m.type === 'ROOM_JOIN' || m.type === 'ROOM_CREATE'
  );
  const session = ctx.readActiveSession();
  const shouldRebindSession = Boolean(session && !hasQueuedJoinOrCreate);

  const reservedSlots = (shouldRebindSession ? 1 : 0) + 2;
  const availableSlots = Math.max(0, MAX_QUEUED_MESSAGES - reservedSlots);
  const firstBatchQueued = allQueued.slice(0, availableSlots);
  const overflowQueued = allQueued.slice(availableSlots);

  if (shouldRebindSession && session) {
    ctx.enqueueHttpMessage(buildSessionRebindMessage(session), { isSessionRebind: true });
  }
  for (const msg of firstBatchQueued) {
    ctx.enqueueHttpMessage(msg);
  }
  ctx.enqueueHttpMessage({ type: 'LOBBY_LIST' });
  ctx.enqueueHttpMessage({ type: 'LEADERBOARD_GET' });
  for (const msg of overflowQueued) {
    ctx.enqueueHttpMessage(msg);
  }

  void ctx.kickHttpPump();
}
