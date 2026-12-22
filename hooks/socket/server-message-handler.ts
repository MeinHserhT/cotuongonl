import type { Dispatch, MutableRefObject, SetStateAction } from 'react';
import {
  applyMoveBroadcastRecord,
  reconstructMoveHistorySnapshots,
  type ChatMessage,
  type FriendOnlineStatus,
  type IncomingChallenge,
  type LeaderboardEntry,
  type MatchReactionEvent,
  type PublicRoomSummary,
  type RoomState,
  type ServerMessage
} from '@/lib/multiplayer-types';
import type { PieceColor } from '@/lib/xiangqi-types';
import { clearOnlineSession, saveOnlineSession } from './session-storage';
import type {
  ClockState,
  RemoteMoveHandler,
  SocketTransportRefs
} from './socket-types';

export interface ServerMessageContext {
  refs: SocketTransportRefs;
  onRemoteMoveRef: MutableRefObject<RemoteMoveHandler | undefined>;
  onEloPersistedRef: MutableRefObject<(() => void) | undefined>;
  clearLocalRoomState: () => void;
  purgeQueuedRoomOutbound: (opts?: { alsoStripRoomLeave?: boolean }) => void;
  setRoomState: Dispatch<SetStateAction<RoomState | null>>;
  setClockState: Dispatch<SetStateAction<ClockState>>;
  setMyColor: Dispatch<SetStateAction<PieceColor | null>>;
  setMyToken: Dispatch<SetStateAction<string | null>>;
  setIsSpectator: Dispatch<SetStateAction<boolean>>;
  setPublicRooms: Dispatch<SetStateAction<PublicRoomSummary[]>>;
  setLeaderboard: Dispatch<SetStateAction<LeaderboardEntry[]>>;
  setChatMessages: Dispatch<SetStateAction<ChatMessage[]>>;
  setLatestReaction: Dispatch<SetStateAction<MatchReactionEvent | null>>;
  setIsLoadingRooms: Dispatch<SetStateAction<boolean>>;
  setIsLoadingLeaderboard: Dispatch<SetStateAction<boolean>>;
  setErrorMessage: Dispatch<SetStateAction<string | null>>;
  setIncomingDrawOffer: Dispatch<SetStateAction<boolean>>;
  setOpponentDisconnected: Dispatch<SetStateAction<boolean>>;
  setOpponentGraceSeconds: Dispatch<SetStateAction<number>>;
  setFriendStatuses: Dispatch<SetStateAction<Record<string, FriendOnlineStatus>>>;
  setIncomingChallenge: Dispatch<SetStateAction<IncomingChallenge | null>>;
  setChallengeNotice: Dispatch<SetStateAction<string | null>>;
}

function hydrateRoomState(raw: RoomState): RoomState {
  return {
    ...raw,
    moveHistory: reconstructMoveHistorySnapshots(raw.moveHistory, raw.variant)
  };
}

function extractClockState(room: RoomState): ClockState {
  return {
    redTimer: room.redTimer,
    blackTimer: room.blackTimer,
    turnTimer: room.turnTimer ?? room.moveTimeLimit ?? 60
  };
}

export function handleServerMessage(msg: ServerMessage, ctx: ServerMessageContext): void {
  const { refs } = ctx;

  switch (msg.type) {
    case 'AUTH_OK':
      break;

    case 'ELO_PERSISTED':
      ctx.onEloPersistedRef.current?.();
      break;

    case 'ROOM_LEFT': {
      const wasInRoom = refs.activeSessionRef.current !== null;
      refs.roomSessionSeqRef.current += 1;
      if (wasInRoom) {
        refs.pendingRoomIntentRef.current = { kind: 'none' };
        ctx.purgeQueuedRoomOutbound();
      }
      ctx.clearLocalRoomState();
      if (wasInRoom && msg.reason) {
        ctx.setErrorMessage(msg.reason);
      }
      break;
    }

    case 'LOBBY_ROOMS':
      ctx.setPublicRooms(msg.rooms);
      ctx.setIsLoadingRooms(false);
      break;

    case 'LEADERBOARD_DATA':
      ctx.setLeaderboard(msg.leaderboard);
      ctx.setIsLoadingLeaderboard(false);
      break;

    case 'ROOM_JOINED': {
      const prevRoomCode = refs.activeSessionRef.current?.roomCode ?? null;
      const intent = refs.pendingRoomIntentRef.current;
      const isAllowedRoomJoined =
        prevRoomCode === msg.roomCode ||
        (intent.kind === 'create' && msg.roomCode !== intent.excludedRoomCode) ||
        (intent.kind === 'join' && intent.roomCode === msg.roomCode) ||
        intent.kind === 'challenge';
      if (!isAllowedRoomJoined) {
        break;
      }

      if (intent.kind === 'challenge') {
        refs.pendingRoomIntentRef.current = { kind: 'none' };
      }

      if (prevRoomCode !== null && prevRoomCode !== msg.roomCode) {
        refs.roomSessionSeqRef.current += 1;
      }

      const hydratedRoomState = hydrateRoomState(msg.roomState);
      const resolvedName =
        (!msg.isSpectator
          ? msg.playerColor === 'r'
            ? msg.roomState.redPlayer?.name
            : msg.roomState.blackPlayer?.name
          : undefined) ||
        refs.lastKnownPlayerNameRef.current ||
        (msg.isSpectator ? 'Khán giả' : 'Kỳ thủ');

      refs.activeSessionRef.current = {
        roomCode: msg.roomCode,
        playerToken: msg.playerToken,
        isSpectator: msg.isSpectator,
        playerName: resolvedName
      };
      refs.roomStateRef.current = hydratedRoomState;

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

      ctx.setRoomState(hydratedRoomState);
      ctx.setClockState(extractClockState(hydratedRoomState));
      ctx.setMyColor(msg.playerColor);
      ctx.setMyToken(msg.playerToken);
      ctx.setIsSpectator(msg.isSpectator);
      ctx.setChatMessages(hydratedRoomState.chatMessages || []);
      ctx.setLatestReaction(null);
      ctx.setErrorMessage(null);
      ctx.setIncomingChallenge(null);
      ctx.setChallengeNotice(null);
      ctx.setIncomingDrawOffer(nextIncomingDrawOffer);
      ctx.setOpponentDisconnected(nextOpponentDisconnected);
      if (!nextOpponentDisconnected) {
        ctx.setOpponentGraceSeconds(45);
      }
      saveOnlineSession(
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
        !refs.activeSessionRef.current ||
        refs.activeSessionRef.current.roomCode !== msg.roomState.roomCode
      ) {
        break;
      }
      const hydratedRoomState = hydrateRoomState(msg.roomState);
      refs.roomStateRef.current = hydratedRoomState;
      ctx.setRoomState(hydratedRoomState);
      ctx.setClockState(extractClockState(hydratedRoomState));
      if (hydratedRoomState.chatMessages) {
        ctx.setChatMessages(hydratedRoomState.chatMessages);
      }
      break;
    }

    case 'MOVE_BROADCAST':
      if (!refs.activeSessionRef.current) break;
      ctx.setClockState({
        redTimer: msg.redTimer,
        blackTimer: msg.blackTimer,
        turnTimer: msg.turnTimer !== undefined ? msg.turnTimer : 60
      });
      ctx.setRoomState((prev) => {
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
      ctx.onRemoteMoveRef.current?.(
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
      if (!refs.activeSessionRef.current) break;
      ctx.setClockState((prev) => ({
        redTimer: msg.redTimer,
        blackTimer: msg.blackTimer,
        turnTimer: msg.turnTimer !== undefined ? msg.turnTimer : prev.turnTimer
      }));
      break;

    case 'CHAT_BROADCAST':
      if (!refs.activeSessionRef.current) break;
      ctx.setChatMessages((prev) => [...prev, msg.message].slice(-50));
      break;

    case 'REACTION_BROADCAST':
      if (!refs.activeSessionRef.current) break;
      ctx.setLatestReaction(msg.reaction);
      break;

    case 'DRAW_OFFERED':
      if (!refs.activeSessionRef.current) break;
      ctx.setIncomingDrawOffer(true);
      break;

    case 'DRAW_DECLINED':
      if (!refs.activeSessionRef.current) break;
      ctx.setErrorMessage('Đối thủ đã từ chối lời cầu hòa.');
      break;

    case 'GAME_OVER':
      if (!refs.activeSessionRef.current) break;
      ctx.setOpponentDisconnected(false);
      ctx.setOpponentGraceSeconds(45);
      ctx.setRoomState((prev) => {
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
      if (!refs.activeSessionRef.current) break;
      ctx.setOpponentDisconnected(!msg.connected);
      if (msg.connected) {
        ctx.setOpponentGraceSeconds(45);
      } else if (typeof msg.graceSeconds === 'number') {
        ctx.setOpponentGraceSeconds(msg.graceSeconds);
      }
      break;

    case 'FRIENDS_PRESENCE_UPDATE':
      ctx.setFriendStatuses((prev) => ({ ...prev, ...msg.statuses }));
      break;

    case 'CHALLENGE_RECEIVED':
      ctx.setIncomingChallenge(msg.challenge);
      break;

    case 'CHALLENGE_STATUS': {
      if (
        msg.status !== 'sent' &&
        refs.pendingRoomIntentRef.current.kind === 'challenge'
      ) {
        refs.pendingRoomIntentRef.current = { kind: 'none' };
      }
      const defaultNotice =
        msg.status === 'sent'
          ? 'Đã gửi lời thách đấu! Đang chờ đối thủ phản hồi...'
          : msg.status === 'declined'
            ? 'Đối thủ đã từ chối lời thách đấu.'
            : msg.status === 'expired'
              ? 'Lời thách đấu đã hết hạn.'
              : 'Đối thủ hiện không trực tuyến hoặc đang trong ván đấu.';
      ctx.setChallengeNotice(msg.message || defaultNotice);
      break;
    }

    case 'PONG':
      break;

    case 'ERROR': {
      const isRoomNotFound =
        msg.code === 'ROOM_NOT_FOUND' ||
        (refs.activeSessionRef.current !== null &&
          msg.message.includes('Không tìm thấy phòng') &&
          msg.message.includes(refs.activeSessionRef.current.roomCode));
      if (!refs.roomStateRef.current && refs.activeSessionRef.current && isRoomNotFound) {
        refs.roomSessionSeqRef.current += 1;
        refs.pendingRoomIntentRef.current = { kind: 'none' };
        ctx.purgeQueuedRoomOutbound();
        refs.activeSessionRef.current = null;
        clearOnlineSession();
      }
      ctx.setErrorMessage(msg.message);
      break;
    }
  }
}
