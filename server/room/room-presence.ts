import type { PieceColor } from '../../lib/xiangqi-types';
import { type ClientSocket, safeSend, safeTokenEquals } from '../security';
import {
  DISCONNECT_GRACE_SECONDS,
  type InternalRoom,
  type RoomSession,
  broadcastOpponentPresence,
  broadcastRoomState,
  broadcastToRoom,
  clearRoomTimers,
  getPlayerByToken
} from './room-types';
import { scheduleDisconnectGraceTimeout } from './room-clock';

export function deleteRoomEntry(
  rooms: Map<string, InternalRoom>,
  wsToSession: Map<ClientSocket, RoomSession>,
  roomCode: string,
  notifySpectatorsReason?: string,
  excludeWs?: ClientSocket
): void {
  const room = rooms.get(roomCode);
  if (!room) return;

  clearRoomTimers(room);

  if (room.redPlayer?.ws && wsToSession.get(room.redPlayer.ws)?.roomCode === roomCode) {
    wsToSession.delete(room.redPlayer.ws);
  }
  if (room.blackPlayer?.ws && wsToSession.get(room.blackPlayer.ws)?.roomCode === roomCode) {
    wsToSession.delete(room.blackPlayer.ws);
  }

  for (const spec of room.spectators) {
    if (!spec.ws) continue;
    if (wsToSession.get(spec.ws)?.roomCode === roomCode) {
      wsToSession.delete(spec.ws);
    }
    if (notifySpectatorsReason && spec.connected && spec.ws !== excludeWs) {
      safeSend(spec.ws, { type: 'ERROR', message: notifySpectatorsReason });
      safeSend(spec.ws, { type: 'ROOM_LEFT', reason: notifySpectatorsReason });
    }
  }

  if (excludeWs && wsToSession.get(excludeWs)?.roomCode === roomCode) {
    wsToSession.delete(excludeWs);
  }

  room.spectators = [];
  rooms.delete(roomCode);
}

export function handleSocketDisconnect(params: {
  ws: ClientSocket;
  rooms: Map<string, InternalRoom>;
  wsToSession: Map<ClientSocket, RoomSession>;
  settleElo: (room: InternalRoom, winner: PieceColor | 'draw') => void;
}): void {
  const { ws, rooms, wsToSession, settleElo } = params;
  const session = wsToSession.get(ws);
  if (!session) return;
  wsToSession.delete(ws);

  const room = rooms.get(session.roomCode);
  if (!room) return;

  if (session.isSpectator) {
    const beforeCount = room.spectators.length;
    room.spectators = room.spectators.filter(
      (s) => !(safeTokenEquals(s.token, session.token) && s.ws === ws)
    );
    if (room.spectators.length !== beforeCount) {
      broadcastRoomState(room);
    }
    return;
  }

  const player = getPlayerByToken(room, session.token);
  if (!player || player.ws !== ws) return;

  player.connected = false;
  player.ws = null;

  if (!room.isGameStarted && !room.redPlayer?.connected && !room.blackPlayer?.connected) {
    deleteRoomEntry(rooms, wsToSession, room.roomCode, 'Chủ phòng đã ngắt kết nối, phòng chờ đã đóng.');
    return;
  }

  if (!room.redPlayer?.connected && !room.blackPlayer?.connected) {
    room.bothDisconnectedAt = Date.now();
  }

  broadcastOpponentPresence(room, player.color, false, DISCONNECT_GRACE_SECONDS);

  scheduleDisconnectGraceTimeout(room, player, rooms, {
    onForfeit: (winner, reason) => {
      room.isGameOver = true;
      room.finishedAt = Date.now();
      room.winner = winner;
      room.gameOverReason = reason;
      clearRoomTimers(room);
      settleElo(room, winner);
      broadcastToRoom(room, {
        type: 'GAME_OVER',
        winner,
        reason: room.gameOverReason,
        redEloDelta: room.redEloDelta,
        blackEloDelta: room.blackEloDelta
      });
    },
    onEmptyRoom: (reason) => {
      deleteRoomEntry(rooms, wsToSession, room.roomCode, reason);
    }
  });
}

export function handleSocketLeaveRoom(params: {
  ws: ClientSocket;
  rooms: Map<string, InternalRoom>;
  wsToSession: Map<ClientSocket, RoomSession>;
  isHttpSocket: boolean;
  pruneHttpOutbox: (ws: ClientSocket) => void;
  onDisconnect: (ws: ClientSocket) => void;
}): void {
  const { ws, rooms, wsToSession, isHttpSocket, pruneHttpOutbox, onDisconnect } = params;
  const session = wsToSession.get(ws);

  if (session && !session.isSpectator) {
    const room = rooms.get(session.roomCode);
    if (room && !room.isGameStarted) {
      const player = getPlayerByToken(room, session.token);
      if (!player || player.ws !== ws) {
        wsToSession.delete(ws);
        if (isHttpSocket) pruneHttpOutbox(ws);
        return;
      }
      deleteRoomEntry(rooms, wsToSession, session.roomCode, 'Chủ phòng đã đóng phòng chờ.', ws);
      if (isHttpSocket) pruneHttpOutbox(ws);
      return;
    }
  }

  onDisconnect(ws);
  if (session && isHttpSocket) {
    pruneHttpOutbox(ws);
  }
}
