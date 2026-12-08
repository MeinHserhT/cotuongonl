'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type { UseXiangqiSocketReturn } from '@/hooks/useXiangqiSocket';
import type {
  PublicRoomSummary,
  LeaderboardEntry,
  ChatMessage,
  FriendOnlineStatus
} from '@/lib/multiplayer-types';
import type { Move, GameVariant } from '@/lib/xiangqi-types';

const EMPTY_PUBLIC_ROOMS: PublicRoomSummary[] = [];
const EMPTY_LEADERBOARD: LeaderboardEntry[] = [];
const EMPTY_CHAT_MESSAGES: ChatMessage[] = [];
const EMPTY_FRIEND_STATUSES: Record<string, FriendOnlineStatus> = {};

type QueuedSocketCall = (live: UseXiangqiSocketReturn) => void;

/**
 * Lightweight facade around useXiangqiSocket that keeps multiplayer transport code
 * out of the initial client bundle until the user enters online mode, opens the lobby,
 * arrives with ?room=..., or resumes a saved sessionStorage online match.
 */
export function useLazyXiangqiSocket(enabled: boolean) {
  const [activated, setActivated] = useState<boolean>(enabled);
  const [liveState, setLiveState] = useState<UseXiangqiSocketReturn | null>(null);
  const liveRef = useRef<UseXiangqiSocketReturn | null>(null);
  const pendingCallsRef = useRef<QueuedSocketCall[]>([]);

  useEffect(() => {
    if (enabled) {
      setActivated(true);
    }
  }, [enabled]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (
        sessionStorage.getItem('xq_online_session') ||
        window.location.search.includes('room=')
      ) {
        setActivated(true);
      }
    } catch {
      // sessionStorage unavailable
    }
  }, []);

  const shouldMountBridge = enabled || activated;

  const handleBridgeSync = useCallback((live: UseXiangqiSocketReturn) => {
    const wasReady = liveRef.current !== null;
    liveRef.current = live;
    setLiveState(live);
    if (!wasReady && pendingCallsRef.current.length > 0) {
      const queued = pendingCallsRef.current.splice(0);
      for (const fn of queued) {
        fn(live);
      }
    }
  }, []);

  const invokeOrQueue = useCallback((fn: QueuedSocketCall) => {
    if (liveRef.current) {
      fn(liveRef.current);
      return;
    }
    setActivated(true);
    pendingCallsRef.current.push(fn);
  }, []);

  const reconnect = useCallback(() => {
    invokeOrQueue((live) => live.reconnect());
  }, [invokeOrQueue]);

  const fetchLobbyRooms = useCallback(() => {
    invokeOrQueue((live) => live.fetchLobbyRooms());
  }, [invokeOrQueue]);

  const fetchLeaderboard = useCallback(() => {
    invokeOrQueue((live) => live.fetchLeaderboard());
  }, [invokeOrQueue]);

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
      invokeOrQueue((live) =>
        live.createRoom(
          hostName,
          hostColor,
          timeLimit,
          isPublic,
          isRanked,
          playerElo,
          variant,
          matchmake
        )
      );
    },
    [invokeOrQueue]
  );

  const joinRoom = useCallback(
    (
      roomCode: string,
      playerName: string,
      asSpectator = false,
      playerElo?: number
    ) => {
      invokeOrQueue((live) =>
        live.joinRoom(roomCode, playerName, asSpectator, playerElo)
      );
    },
    [invokeOrQueue]
  );

  const leaveRoom = useCallback(() => {
    if (liveRef.current) {
      liveRef.current.leaveRoom();
      return;
    }
    // Discard any pending join/create before the socket bridge even mounted
    pendingCallsRef.current.length = 0;
  }, []);

  const makeMove = useCallback(
    (move: Move) => {
      if (liveRef.current) {
        liveRef.current.makeMove(move);
      }
    },
    []
  );

  const sendChat = useCallback(
    (text: string, isQuick = false) => {
      invokeOrQueue((live) => live.sendChat(text, isQuick));
    },
    [invokeOrQueue]
  );

  const sendReaction = useCallback(
    (reactionId: string) => {
      invokeOrQueue((live) => live.sendReaction(reactionId));
    },
    [invokeOrQueue]
  );

  const offerDraw = useCallback(() => {
    if (liveRef.current) {
      liveRef.current.offerDraw();
    }
  }, []);

  const respondDraw = useCallback((accept: boolean) => {
    if (liveRef.current) {
      liveRef.current.respondDraw(accept);
    }
  }, []);

  const resign = useCallback(() => {
    if (liveRef.current) {
      liveRef.current.resign();
    }
  }, []);

  const requestRematch = useCallback(() => {
    if (liveRef.current) {
      liveRef.current.requestRematch();
    }
  }, []);

  const clearError = useCallback(() => {
    if (liveRef.current) {
      liveRef.current.clearError();
    }
  }, []);

  const queryFriendsPresence = useCallback(
    (friendUids: string[]) => {
      invokeOrQueue((live) => live.queryFriendsPresence(friendUids));
    },
    [invokeOrQueue]
  );

  const sendChallenge = useCallback(
    (targetUid: string, variant: GameVariant) => {
      invokeOrQueue((live) => live.sendChallenge(targetUid, variant));
    },
    [invokeOrQueue]
  );

  const respondChallenge = useCallback(
    (challengeId: string, accept: boolean) => {
      invokeOrQueue((live) => live.respondChallenge(challengeId, accept));
    },
    [invokeOrQueue]
  );

  const clearIncomingChallenge = useCallback(() => {
    if (liveRef.current) {
      liveRef.current.clearIncomingChallenge();
    }
  }, []);

  const clearChallengeNotice = useCallback(() => {
    if (liveRef.current) {
      liveRef.current.clearChallengeNotice();
    }
  }, []);

  const isBootstrapping = shouldMountBridge && liveState === null;

  const socket: UseXiangqiSocketReturn = useMemo(
    () => ({
      isConnected: liveState?.isConnected ?? false,
      reconnect,
      isInRoom: liveState?.isInRoom ?? false,
      roomState: liveState?.roomState ?? null,
      redTimer: liveState?.redTimer ?? 0,
      blackTimer: liveState?.blackTimer ?? 0,
      turnTimer: liveState?.turnTimer ?? 60,
      myColor: liveState?.myColor ?? null,
      myToken: liveState?.myToken ?? null,
      isSpectator: liveState?.isSpectator ?? false,
      publicRooms: liveState?.publicRooms ?? EMPTY_PUBLIC_ROOMS,
      leaderboard: liveState?.leaderboard ?? EMPTY_LEADERBOARD,
      chatMessages: liveState?.chatMessages ?? EMPTY_CHAT_MESSAGES,
      latestReaction: liveState?.latestReaction ?? null,
      isLoadingRooms: liveState?.isLoadingRooms ?? isBootstrapping,
      isLoadingLeaderboard: liveState?.isLoadingLeaderboard ?? isBootstrapping,
      errorMessage: liveState?.errorMessage ?? null,
      incomingDrawOffer: liveState?.incomingDrawOffer ?? false,
      opponentDisconnected: liveState?.opponentDisconnected ?? false,
      opponentGraceSeconds: liveState?.opponentGraceSeconds ?? 45,
      friendStatuses: liveState?.friendStatuses ?? EMPTY_FRIEND_STATUSES,
      incomingChallenge: liveState?.incomingChallenge ?? null,
      challengeNotice: liveState?.challengeNotice ?? null,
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
      liveState,
      isBootstrapping,
      reconnect,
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

  return {
    socket,
    shouldMountBridge,
    handleBridgeSync
  };
}
