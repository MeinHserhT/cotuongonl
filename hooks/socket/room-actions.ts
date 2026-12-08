import type { ClientMessage } from '@/lib/multiplayer-types';
import type { GameVariant } from '@/lib/xiangqi-types';
import type { SocketTransportRefs } from './socket-types';
import { isOpenBootstrappedWs } from './transport-helpers';

export interface RoomActionContext {
  refs: SocketTransportRefs;
  send: (msg: ClientMessage) => void;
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
  purgeQueuedRoomOutbound: (opts?: { alsoStripRoomLeave?: boolean }) => void;
  clearLocalRoomState: () => void;
  cancelPendingHttpTokenWait: () => void;
}

export interface CreateRoomParams {
  hostName: string;
  hostColor: 'r' | 'b' | 'random';
  timeLimit: number;
  isPublic: boolean;
  isRanked: boolean;
  playerElo?: number;
  variant?: GameVariant;
  matchmake: boolean;
}

export interface JoinRoomParams {
  roomCode: string;
  playerName: string;
  asSpectator: boolean;
  playerElo?: number;
}

export function executeCreateRoom(params: CreateRoomParams, ctx: RoomActionContext): void {
  const { refs } = ctx;
  void params.hostColor;
  void params.isRanked;

  const trimmedName = params.hostName.trim();
  if (trimmedName) {
    refs.lastKnownPlayerNameRef.current = trimmedName;
  }

  const prevSession = refs.activeSessionRef.current;
  const priorExcluded = prevSession
    ? prevSession.roomCode
    : refs.pendingRoomIntentRef.current.kind === 'create'
      ? refs.pendingRoomIntentRef.current.excludedRoomCode
      : null;

  const replacesActiveRoom = Boolean(
    prevSession || refs.httpOutboxRef.current.some((e) => e.replacesActiveRoom)
  );

  refs.roomSessionSeqRef.current += 1;
  refs.pendingRoomIntentRef.current = { kind: 'create', excludedRoomCode: priorExcluded };
  ctx.purgeQueuedRoomOutbound({ alsoStripRoomLeave: false });

  const hasOpenBootstrappedWs = isOpenBootstrappedWs(refs);
  const isHttp = refs.transportRef.current === 'http';

  let sentUrgentHttpLeave = false;
  if (prevSession) {
    if (hasOpenBootstrappedWs && !refs.wsAuthReadyRef.current && refs.wsRef.current) {
      // Unseat immediately before any pending post-open AUTH_IDENTIFY binds the new uid to the old room.
      refs.wsRef.current.send(JSON.stringify({ type: 'ROOM_LEAVE' } satisfies ClientMessage));
    } else if (hasOpenBootstrappedWs) {
      ctx.send({ type: 'ROOM_LEAVE' });
    } else if (isHttp && refs.httpAuthSyncPendingRef.current && !prevSession.isSpectator) {
      ctx.enqueueHttpMessage({ type: 'ROOM_LEAVE' }, { skipAuthHeader: true, front: true });
      ctx.cancelPendingHttpTokenWait();
      sentUrgentHttpLeave = true;
    }
    ctx.clearLocalRoomState();
  }

  if (isHttp && !refs.httpAuthSyncPendingRef.current) {
    ctx.cancelPendingHttpTokenWait();
  }

  const createMsg: ClientMessage = {
    type: 'ROOM_CREATE',
    hostName: trimmedName,
    hostColor: 'random',
    timeLimit: params.timeLimit,
    isPublic: params.isPublic,
    isRanked: true,
    playerElo: params.playerElo,
    variant: params.variant,
    matchmake: params.matchmake
  };

  if (isHttp) {
    ctx.enqueueHttpMessage(
      createMsg,
      replacesActiveRoom && !sentUrgentHttpLeave ? { replacesActiveRoom: true } : undefined
    );
    void ctx.kickHttpPump();
  } else {
    ctx.send(createMsg);
  }
}

export function executeJoinRoom(params: JoinRoomParams, ctx: RoomActionContext): void {
  const { refs } = ctx;
  const trimmedName = params.playerName.trim();
  if (trimmedName) {
    refs.lastKnownPlayerNameRef.current = trimmedName;
  }

  const normalizedCode = params.roomCode.trim().toUpperCase();
  const prevSession = refs.activeSessionRef.current;
  const isSameRoom = prevSession?.roomCode === normalizedCode;

  if (!isSameRoom) {
    const isHttp = refs.transportRef.current === 'http';
    const hadPendingRoomReplace =
      isHttp && refs.httpOutboxRef.current.some((e) => e.replacesActiveRoom);

    refs.roomSessionSeqRef.current += 1;
    refs.pendingRoomIntentRef.current = { kind: 'join', roomCode: normalizedCode };
    ctx.purgeQueuedRoomOutbound({ alsoStripRoomLeave: false });

    const hasOpenBootstrappedWs = isOpenBootstrappedWs(refs);

    if (prevSession || hadPendingRoomReplace) {
      if (hasOpenBootstrappedWs && !refs.wsAuthReadyRef.current && refs.wsRef.current) {
        refs.wsRef.current.send(JSON.stringify({ type: 'ROOM_LEAVE' } satisfies ClientMessage));
      } else if (hasOpenBootstrappedWs) {
        ctx.send({ type: 'ROOM_LEAVE' });
      } else if (isHttp) {
        if (refs.httpAuthSyncPendingRef.current) {
          ctx.enqueueHttpMessage({ type: 'ROOM_LEAVE' }, { skipAuthHeader: true, front: true });
          ctx.cancelPendingHttpTokenWait();
        } else {
          ctx.enqueueHttpMessage({ type: 'ROOM_LEAVE' });
        }
      }
      if (prevSession) {
        ctx.clearLocalRoomState();
      }
    }

    if (isHttp && !refs.httpAuthSyncPendingRef.current) {
      ctx.cancelPendingHttpTokenWait();
    }
  }

  ctx.send({
    type: 'ROOM_JOIN',
    roomCode: normalizedCode,
    playerName: trimmedName,
    asSpectator: params.asSpectator,
    playerElo: params.playerElo
  });
}

export function executeLeaveRoom(ctx: RoomActionContext): void {
  const { refs } = ctx;
  refs.roomSessionSeqRef.current += 1;
  refs.pendingRoomIntentRef.current = { kind: 'none' };

  const hasOpenBootstrappedWs = isOpenBootstrappedWs(refs);
  const isHttp = refs.transportRef.current === 'http';

  ctx.purgeQueuedRoomOutbound({ alsoStripRoomLeave: true });

  if (hasOpenBootstrappedWs && !refs.wsAuthReadyRef.current && refs.wsRef.current) {
    // Unseat immediately before any pending post-open AUTH_IDENTIFY binds the new uid to the left room.
    refs.wsRef.current.send(JSON.stringify({ type: 'ROOM_LEAVE' } satisfies ClientMessage));
  } else if (hasOpenBootstrappedWs) {
    ctx.send({ type: 'ROOM_LEAVE' });
  } else if (isHttp) {
    const shouldSkipAuth = refs.httpAuthSyncPendingRef.current;
    ctx.enqueueHttpMessage(
      { type: 'ROOM_LEAVE' },
      shouldSkipAuth ? { skipAuthHeader: true, front: true } : undefined
    );
  }

  ctx.clearLocalRoomState();

  if (hasOpenBootstrappedWs) {
    ctx.send({ type: 'LOBBY_LIST' });
  } else if (isHttp) {
    ctx.enqueueHttpMessage({ type: 'LOBBY_LIST' });
    ctx.cancelPendingHttpTokenWait();
    void ctx.kickHttpPump();
  }
}

export function executeSendChallenge(
  targetUid: string,
  variant: GameVariant,
  ctx: Pick<RoomActionContext, 'refs' | 'send'>
): void {
  const cleanTargetUid = targetUid.trim();
  if (!cleanTargetUid) return;
  ctx.refs.pendingRoomIntentRef.current = { kind: 'challenge' };
  ctx.send({
    type: 'CHALLENGE_SEND',
    targetUid: cleanTargetUid,
    variant
  });
}

export function executeRespondChallenge(
  challengeId: string,
  accept: boolean,
  ctx: Pick<RoomActionContext, 'refs' | 'send'>
): void {
  const cleanId = challengeId.trim();
  if (!cleanId) return;
  if (accept) {
    ctx.refs.pendingRoomIntentRef.current = { kind: 'challenge' };
  }
  ctx.send({
    type: 'CHALLENGE_RESPOND',
    challengeId: cleanId,
    accept
  });
}
