import type { PieceColor } from '../../lib/xiangqi-types';
import type { ServerMessage } from '../../lib/multiplayer-types';
import {
  DISCONNECT_GRACE_MS,
  MOVE_TIME_LIMIT,
  type InternalPlayer,
  type InternalRoom,
  clearRoomTimers
} from './room-types';

const IDLE_ROOM_EXPIRE_MS = 5 * 60 * 1000;
const FINISHED_EMPTY_ROOM_EXPIRE_MS = 60 * 1000;
const FINISHED_ROOM_MAX_AGE_MS = 60 * 60 * 1000;

export type RoomClockTickOutcome =
  | { status: 'skip' }
  | { status: 'tick' }
  | { status: 'timeout'; winner: PieceColor; reasonDetail: string };

export function shouldExpireRoom(room: InternalRoom, now: number): boolean {
  const bothDisconnected =
    (!room.redPlayer || !room.redPlayer.connected) &&
    (!room.blackPlayer || !room.blackPlayer.connected);
  const disconnectedSince = room.bothDisconnectedAt ?? room.createdAt;
  const finishedSince = room.finishedAt ?? room.createdAt;

  if (bothDisconnected) {
    if (now - disconnectedSince > IDLE_ROOM_EXPIRE_MS) {
      return true;
    }
    if (
      room.isGameOver &&
      now - Math.max(disconnectedSince, finishedSince) > FINISHED_EMPTY_ROOM_EXPIRE_MS
    ) {
      return true;
    }
  }

  return room.isGameOver && now - finishedSince > FINISHED_ROOM_MAX_AGE_MS;
}

export function tickActiveRoomClock(room: InternalRoom): RoomClockTickOutcome {
  if (!room.isGameStarted || room.isGameOver) return { status: 'skip' };
  if (!room.redPlayer || !room.blackPlayer) return { status: 'skip' };

  // Before the opening move is played, only count down the per-move turn timer
  // so an inactive first player cannot stall a room indefinitely.
  if (room.moveHistory.length > 0) {
    if (room.turn === 'r') {
      room.redTimer = Math.max(0, room.redTimer - 1);
      if (room.redTimer === 0) {
        return { status: 'timeout', winner: 'b', reasonDetail: 'Hết tổng thời gian 15 phút' };
      }
    } else {
      room.blackTimer = Math.max(0, room.blackTimer - 1);
      if (room.blackTimer === 0) {
        return { status: 'timeout', winner: 'r', reasonDetail: 'Hết tổng thời gian 15 phút' };
      }
    }
  }

  room.turnTimer = Math.max(0, (room.turnTimer ?? MOVE_TIME_LIMIT) - 1);
  if (room.turnTimer === 0) {
    const winner: PieceColor = room.turn === 'r' ? 'b' : 'r';
    return { status: 'timeout', winner, reasonDetail: 'Quá thời gian 60s cho một nước đi' };
  }

  return { status: 'tick' };
}

export function applyTimeoutGameOver(
  room: InternalRoom,
  winner: PieceColor,
  reasonDetail?: string
): void {
  room.isGameOver = true;
  room.finishedAt = Date.now();
  room.winner = winner;
  const loserName = winner === 'r' ? 'Đen' : 'Đỏ';
  const winnerName = winner === 'r' ? 'Đỏ' : 'Đen';
  const detail = reasonDetail ? ` (${reasonDetail})` : '';
  room.gameOverReason = `Bên ${loserName} đã hết thời gian${detail}! Bên ${winnerName} thắng cuộc.`;
  clearRoomTimers(room);
}

export function buildClockTickMessage(room: InternalRoom): ServerMessage {
  return {
    type: 'CLOCK_TICK',
    redTimer: room.redTimer,
    blackTimer: room.blackTimer,
    turnTimer: room.turnTimer
  };
}

export function scheduleDisconnectGraceTimeout(
  room: InternalRoom,
  player: InternalPlayer,
  rooms: ReadonlyMap<string, InternalRoom>,
  callbacks: {
    onForfeit: (winner: PieceColor, reason: string) => void;
    onEmptyRoom: (reason: string) => void;
  }
): void {
  if (player.disconnectTimeout) {
    clearTimeout(player.disconnectTimeout);
    player.disconnectTimeout = undefined;
  }

  player.disconnectTimeout = setTimeout(() => {
    player.disconnectTimeout = undefined;
    if (rooms.get(room.roomCode) !== room) return;

    if (!player.connected && room.isGameStarted && !room.isGameOver) {
      const winner: PieceColor = player.color === 'r' ? 'b' : 'r';
      const colorName = player.color === 'r' ? 'Đỏ' : 'Đen';
      const winName = winner === 'r' ? 'Đỏ' : 'Đen';
      const reason = `Bên ${colorName} mất kết nối quá thời gian quy định (45s). Bên ${winName} thắng cuộc!`;
      callbacks.onForfeit(winner, reason);
    }

    if (!room.redPlayer?.connected && !room.blackPlayer?.connected) {
      callbacks.onEmptyRoom('Cả hai kỳ thủ đã rời phòng, phòng đã đóng.');
    }
  }, DISCONNECT_GRACE_MS);

  // Unref so grace timers never block graceful process shutdown or test exit.
  player.disconnectTimeout.unref?.();
}
