'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  ClientMessage,
  ServerMessage,
  RoomState,
  PublicRoomSummary,
  ChatMessage,
  MatchReactionEvent,
  LeaderboardEntry,
  FriendOnlineStatus,
  IncomingChallenge,
  reconstructMoveHistorySnapshots
} from '@/lib/multiplayer-types';
import { Move, PieceColor, GameVariant } from '@/lib/xiangqi-types';
import {
  MAX_QUEUED_MESSAGES,
  type ActiveSession,
  type ActiveTransport,
  type ClockState,
  type HttpAuthSyncTarget,
  type PendingHttpAuthToken,
  type PendingRoomIntent,
  type QueuedHttpMessage,
  type RemoteMoveHandler,
  type SocketTransportRefs,
  type UseXiangqiSocketOptions
} from './socket/socket-types';
import {
  clearOnlineSession,
  getOrCreateClientId,
  hasStoredOnlineSessionOrRoomParam,
  readStoredOnlineSession
} from './socket/session-storage';
import {
  enqueueHttpOutboxEntry,
  pruneHttpOutboxQueue,
  purgeRoomOutboundQueues,
  purgeWsQueueOnAuthChange
} from './socket/transport-helpers';
import { handleServerMessage } from './socket/server-message-handler';
import {
  abortKeepalive,
  cancelHttpTokenWait,
  resetHttpState,
  runHttpKeepalive,
  runHttpPump,
  transitionToHttpFallback
} from './socket/http-transport';
import {
  flushWsQueue,
  openWebSocketConnection,
  startAuthTransportSync,
  teardownWs
} from './socket/ws-transport';
import {
  executeCreateRoom,
  executeJoinRoom,
  executeLeaveRoom,
  executeSendChallenge,
  executeRespondChallenge
} from './socket/room-actions';

export { reconstructMoveHistorySnapshots };
export type { RemoteMoveHandler, UseXiangqiSocketOptions };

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
  const httpAuthSyncNeededRef = useRef<HttpAuthSyncTarget | null>(null);
  const httpAuthSyncPendingRef = useRef<boolean>(false);
  const pendingHttpAuthTokenRef = useRef<PendingHttpAuthToken | null>(null);
  const httpTokenWaitCancelRef = useRef<(() => void) | null>(null);
  const activeSessionRef = useRef<ActiveSession | null>(null);
  const lastKnownPlayerNameRef = useRef<string>('Kỳ thủ');
  const roomStateRef = useRef<RoomState | null>(null);
  const shouldConnectRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const authUidRef = useRef<string | null>(options?.authUid ?? null);
  const lastSyncedAuthUidRef = useRef<string | null | undefined>(undefined);
  const clientAuthSyncSeqRef = useRef<number>(0);
  const getAuthTokenRef = useRef(options?.getAuthToken);
  const onRemoteMoveRef = useRef(onRemoteMove);
  const onEloPersistedRef = useRef(options?.onEloPersisted);

  const refs = useMemo<SocketTransportRefs>(
    () => ({
      wsRef,
      clientIdRef,
      transportRef,
      wsAuthReadyRef,
      wsInitialBootstrapFlushedRef,
      roomSessionSeqRef,
      pendingRoomIntentRef,
      wsConnectTimeoutRef,
      pendingWsQueueRef,
      httpFailureCountRef,
      httpTransportGenRef,
      activeHttpPumpGenRef,
      keepaliveTokenSeqRef,
      activeKeepaliveSeqRef,
      keepaliveAbortRef,
      httpOutboxRef,
      httpAuthSyncNeededRef,
      httpAuthSyncPendingRef,
      pendingHttpAuthTokenRef,
      httpTokenWaitCancelRef,
      activeSessionRef,
      lastKnownPlayerNameRef,
      roomStateRef,
      shouldConnectRef,
      isMountedRef,
      authUidRef,
      lastSyncedAuthUidRef,
      clientAuthSyncSeqRef,
      getAuthTokenRef
    }),
    []
  );

  const [isConnected, setIsConnected] = useState(false);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [clockState, setClockState] = useState<ClockState>({
    redTimer: 0,
    blackTimer: 0,
    turnTimer: 60
  });
  const [myColor, setMyColor] = useState<PieceColor | null>(null);
  const [myToken, setMyToken] = useState<string | null>(null);
  const [isSpectator, setIsSpectator] = useState(false);
  const [publicRooms, setPublicRooms] = useState<PublicRoomSummary[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [latestReaction, setLatestReaction] = useState<MatchReactionEvent | null>(null);
  const [isLoadingRooms, setIsLoadingRooms] = useState(false);
  const [isLoadingLeaderboard, setIsLoadingLeaderboard] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [incomingDrawOffer, setIncomingDrawOffer] = useState(false);
  const [opponentDisconnected, setOpponentDisconnected] = useState(false);
  const [opponentGraceSeconds, setOpponentGraceSeconds] = useState(45);
  const [friendStatuses, setFriendStatuses] = useState<Record<string, FriendOnlineStatus>>({});
  const [incomingChallenge, setIncomingChallenge] = useState<IncomingChallenge | null>(null);
  const [challengeNotice, setChallengeNotice] = useState<string | null>(null);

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

  useEffect(() => {
    onRemoteMoveRef.current = onRemoteMove;
  }, [onRemoteMove]);

  useEffect(() => {
    getAuthTokenRef.current = options?.getAuthToken;
  }, [options?.getAuthToken]);

  useEffect(() => {
    onEloPersistedRef.current = options?.onEloPersisted;
  }, [options?.onEloPersisted]);

  const cancelPendingHttpTokenWait = useCallback(() => {
    cancelHttpTokenWait(refs);
  }, [refs]);

  const abortActiveKeepalive = useCallback(() => {
    abortKeepalive(refs);
  }, [refs]);

  const pruneHttpOutbox = useCallback(() => {
    pruneHttpOutboxQueue(httpOutboxRef.current, {
      roomSeq: roomSessionSeqRef.current,
      authUid: authUidRef.current,
      authSeq: clientAuthSyncSeqRef.current,
      hasActiveSession: activeSessionRef.current !== null,
      httpAuthSyncPending: httpAuthSyncPendingRef.current
    });
  }, []);

  const purgeQueuedRoomOutbound = useCallback(
    (opts?: { alsoStripRoomLeave?: boolean }) => {
      purgeRoomOutboundQueues(
        pendingWsQueueRef.current,
        httpOutboxRef.current,
        Boolean(opts?.alsoStripRoomLeave)
      );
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
      enqueueHttpOutboxEntry(
        httpOutboxRef.current,
        {
          msg,
          roomSeq: roomSessionSeqRef.current,
          authSeq: clientAuthSyncSeqRef.current,
          authUid: authUidRef.current,
          ...(opts?.skipAuthHeader ? { skipAuthHeader: true } : {}),
          ...(opts?.isSessionRebind ? { isSessionRebind: true } : {}),
          ...(opts?.replacesActiveRoom ? { replacesActiveRoom: true } : {})
        },
        Boolean(opts?.front)
      );
    },
    [pruneHttpOutbox]
  );

  const resetHttpTransportState = useCallback(() => {
    resetHttpState(refs);
  }, [refs]);

  const getClientId = useCallback(() => {
    if (clientIdRef.current) return clientIdRef.current;
    const id = getOrCreateClientId();
    clientIdRef.current = id;
    return id;
  }, []);

  const clearLocalRoomState = useCallback(() => {
    activeSessionRef.current = null;
    roomStateRef.current = null;
    clearOnlineSession();
    setRoomState(null);
    setClockState({ redTimer: 0, blackTimer: 0, turnTimer: 60 });
    setMyColor(null);
    setMyToken(null);
    setIsSpectator(false);
    setChatMessages([]);
    setLatestReaction(null);
    setIncomingDrawOffer(false);
    setOpponentDisconnected(false);
    setOpponentGraceSeconds(45);
  }, []);

  const readActiveSession = useCallback((): ActiveSession | null => {
    if (activeSessionRef.current) {
      return activeSessionRef.current;
    }
    const hydrated = readStoredOnlineSession(lastKnownPlayerNameRef.current);
    if (hydrated) {
      activeSessionRef.current = hydrated;
    }
    return hydrated;
  }, []);

  const teardownWebSocket = useCallback(() => {
    teardownWs(refs);
  }, [refs]);

  const processServerMessage = useCallback(
    (msg: ServerMessage) => {
      handleServerMessage(msg, {
        refs,
        onRemoteMoveRef,
        onEloPersistedRef,
        clearLocalRoomState,
        purgeQueuedRoomOutbound,
        setRoomState,
        setClockState,
        setMyColor,
        setMyToken,
        setIsSpectator,
        setPublicRooms,
        setLeaderboard,
        setChatMessages,
        setLatestReaction,
        setIsLoadingRooms,
        setIsLoadingLeaderboard,
        setErrorMessage,
        setIncomingDrawOffer,
        setOpponentDisconnected,
        setOpponentGraceSeconds,
        setFriendStatuses,
        setIncomingChallenge,
        setChallengeNotice
      });
    },
    [clearLocalRoomState, purgeQueuedRoomOutbound, refs]
  );

  const kickHttpPump = useCallback(async () => {
    await runHttpPump({
      refs,
      getClientId,
      pruneHttpOutbox,
      processServerMessage,
      setIsConnected,
      setErrorMessage
    });
  }, [getClientId, processServerMessage, pruneHttpOutbox, refs]);

  const runPeriodicHttpKeepalive = useCallback(async () => {
    await runHttpKeepalive({
      refs,
      getClientId,
      pruneHttpOutbox,
      processServerMessage,
      setIsConnected,
      setErrorMessage
    });
  }, [getClientId, processServerMessage, pruneHttpOutbox, refs]);

  useEffect(() => {
    const nextUid = options?.authUid ?? null;
    const prevUid = authUidRef.current;
    authUidRef.current = nextUid;
    if (prevUid !== nextUid) {
      clientAuthSyncSeqRef.current += 1;
      httpAuthSyncNeededRef.current = null;
      httpAuthSyncPendingRef.current = false;
      pendingHttpAuthTokenRef.current = null;
      purgeWsQueueOnAuthChange(pendingWsQueueRef.current);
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
    transitionToHttpFallback({
      refs,
      teardownWebSocket,
      resetHttpTransportState,
      readActiveSession,
      enqueueHttpMessage,
      kickHttpPump
    });
  }, [
    enqueueHttpMessage,
    kickHttpPump,
    readActiveSession,
    refs,
    resetHttpTransportState,
    teardownWebSocket
  ]);

  const flushWsReadyQueue = useCallback(
    (targetWs: WebSocket) => {
      flushWsQueue(targetWs, refs, readActiveSession);
    },
    [readActiveSession, refs]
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
      openWebSocketConnection(force, {
        refs,
        teardownWebSocket,
        resetHttpTransportState,
        switchToHttpFallback,
        flushWsReadyQueue,
        processServerMessage,
        setIsConnected,
        setErrorMessage
      });
    },
    [
      flushWsReadyQueue,
      processServerMessage,
      refs,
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

    return startAuthTransportSync(currentUid, prevSyncedUid, {
      refs,
      flushWsReadyQueue,
      enqueueHttpMessage,
      kickHttpPump
    });
  }, [options?.authUid, isConnected, enqueueHttpMessage, kickHttpPump, flushWsReadyQueue, refs]);

  useEffect(() => {
    const shouldAutoConnect = enabled || hasStoredOnlineSessionOrRoomParam();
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
      executeCreateRoom(
        {
          hostName,
          hostColor,
          timeLimit,
          isPublic,
          isRanked,
          playerElo,
          variant,
          matchmake
        },
        {
          refs,
          send,
          enqueueHttpMessage,
          kickHttpPump,
          purgeQueuedRoomOutbound,
          clearLocalRoomState,
          cancelPendingHttpTokenWait
        }
      );
    },
    [
      cancelPendingHttpTokenWait,
      clearLocalRoomState,
      enqueueHttpMessage,
      kickHttpPump,
      purgeQueuedRoomOutbound,
      refs,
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
      executeJoinRoom(
        {
          roomCode,
          playerName,
          asSpectator,
          playerElo
        },
        {
          refs,
          send,
          enqueueHttpMessage,
          kickHttpPump,
          purgeQueuedRoomOutbound,
          clearLocalRoomState,
          cancelPendingHttpTokenWait
        }
      );
    },
    [
      cancelPendingHttpTokenWait,
      clearLocalRoomState,
      enqueueHttpMessage,
      kickHttpPump,
      purgeQueuedRoomOutbound,
      refs,
      send
    ]
  );

  const leaveRoom = useCallback(() => {
    executeLeaveRoom({
      refs,
      send,
      enqueueHttpMessage,
      kickHttpPump,
      purgeQueuedRoomOutbound,
      clearLocalRoomState,
      cancelPendingHttpTokenWait
    });
  }, [
    cancelPendingHttpTokenWait,
    clearLocalRoomState,
    enqueueHttpMessage,
    kickHttpPump,
    purgeQueuedRoomOutbound,
    refs,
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

  const sendReaction = useCallback(
    (reactionId: string) => {
      send({ type: 'REACTION_SEND', reactionId });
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

  const queryFriendsPresence = useCallback(
    (friendUids: string[]) => {
      const cleanUids = friendUids
        .map((u) => u.trim())
        .filter((u) => u.length > 0)
        .slice(0, 50);
      if (cleanUids.length === 0) return;
      send({ type: 'FRIENDS_PRESENCE_QUERY', friendUids: cleanUids });
    },
    [send]
  );

  const sendChallenge = useCallback(
    (targetUid: string, variant: GameVariant) => {
      setChallengeNotice(null);
      executeSendChallenge(targetUid, variant, { refs, send });
    },
    [refs, send]
  );

  const respondChallenge = useCallback(
    (challengeId: string, accept: boolean) => {
      setIncomingChallenge(null);
      executeRespondChallenge(challengeId, accept, { refs, send });
    },
    [refs, send]
  );

  const clearIncomingChallenge = useCallback(() => {
    setIncomingChallenge(null);
  }, []);

  const clearChallengeNotice = useCallback(() => {
    setChallengeNotice(null);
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
      latestReaction,
      isLoadingRooms,
      isLoadingLeaderboard,
      errorMessage,
      incomingDrawOffer,
      opponentDisconnected,
      opponentGraceSeconds,
      friendStatuses,
      incomingChallenge,
      challengeNotice,
      fetchLobbyRooms,
      fetchLeaderboard,
      createRoom,
      joinRoom,
      leaveRoom,
      makeMove,
      sendChat,
      sendReaction,
      offerDraw,
      respondDraw,
      resign,
      requestRematch,
      clearError,
      queryFriendsPresence,
      sendChallenge,
      respondChallenge,
      clearIncomingChallenge,
      clearChallengeNotice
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
      latestReaction,
      isLoadingRooms,
      isLoadingLeaderboard,
      errorMessage,
      incomingDrawOffer,
      opponentDisconnected,
      opponentGraceSeconds,
      friendStatuses,
      incomingChallenge,
      challengeNotice,
      fetchLobbyRooms,
      fetchLeaderboard,
      createRoom,
      joinRoom,
      leaveRoom,
      makeMove,
      sendChat,
      sendReaction,
      offerDraw,
      respondDraw,
      resign,
      requestRematch,
      clearError,
      queryFriendsPresence,
      sendChallenge,
      respondChallenge,
      clearIncomingChallenge,
      clearChallengeNotice
    ]
  );
}

export type UseXiangqiSocketReturn = ReturnType<typeof useXiangqiSocket>;
