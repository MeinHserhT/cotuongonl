import type { PieceColor } from '../../lib/xiangqi-types';
import { type ClientSocket, safeSend } from '../security';
import {
  type InternalRoom,
  type RoomSession,
  broadcastRoomState,
  broadcastToRoom,
  clearRoomTimers,
  getPlayerByToken
} from './room-types';
import type { RoomAuthManager } from './room-auth';
import { applyRematchToRoom } from './room-lifecycle';

type SettleEloFn = (room: InternalRoom, winner: PieceColor | 'draw') => void;

export function handleOfferDraw(room: InternalRoom, session: RoomSession): void {
  if (session.isSpectator || !room.isGameStarted || room.isGameOver) return;

  const player = getPlayerByToken(room, session.token);
  if (!player) return;

  room.drawOffer = player.color;
  const opponent = player.color === 'r' ? room.blackPlayer : room.redPlayer;
  if (opponent?.ws) {
    safeSend(opponent.ws, {
      type: 'DRAW_OFFERED',
      fromColor: player.color
    });
  }
}

export function handleRespondDraw(
  room: InternalRoom,
  session: RoomSession,
  accept: boolean,
  settleElo: SettleEloFn
): void {
  if (session.isSpectator || !room.isGameStarted || room.isGameOver || !room.drawOffer) return;

  const player = getPlayerByToken(room, session.token);
  if (!player || player.color === room.drawOffer) return;

  if (accept) {
    room.isGameOver = true;
    room.finishedAt = Date.now();
    room.winner = 'draw';
    room.gameOverReason = 'Hai bên đã đồng ý hòa cờ!';
    clearRoomTimers(room);
    settleElo(room, 'draw');

    broadcastToRoom(room, {
      type: 'GAME_OVER',
      winner: 'draw',
      reason: room.gameOverReason,
      redEloDelta: room.redEloDelta,
      blackEloDelta: room.blackEloDelta
    });
  } else {
    room.drawOffer = null;
    const proponent = player.color === 'r' ? room.blackPlayer : room.redPlayer;
    if (proponent?.ws) {
      safeSend(proponent.ws, { type: 'DRAW_DECLINED' });
    }
  }
}

export function handleResign(
  room: InternalRoom,
  session: RoomSession,
  settleElo: SettleEloFn
): void {
  if (session.isSpectator || !room.isGameStarted || room.isGameOver) return;

  const player = getPlayerByToken(room, session.token);
  if (!player) return;

  const winner: PieceColor = player.color === 'r' ? 'b' : 'r';
  room.isGameOver = true;
  room.finishedAt = Date.now();
  room.winner = winner;
  const resigningName = player.color === 'r' ? 'Đỏ' : 'Đen';
  const winnerName = winner === 'r' ? 'Đỏ' : 'Đen';
  room.gameOverReason = `Bên ${resigningName} đã xin đầu hàng. Bên ${winnerName} thắng cuộc!`;
  clearRoomTimers(room);
  settleElo(room, winner);

  broadcastToRoom(room, {
    type: 'GAME_OVER',
    winner,
    reason: room.gameOverReason,
    redEloDelta: room.redEloDelta,
    blackEloDelta: room.blackEloDelta
  });
}

export function handleRematchRequest(
  ws: ClientSocket,
  room: InternalRoom,
  session: RoomSession,
  auth: RoomAuthManager
): void {
  if (session.isSpectator || !room.isGameOver) return;

  const player = getPlayerByToken(room, session.token);
  if (!player) return;

  const opponent = player.color === 'r' ? room.blackPlayer : room.redPlayer;
  if (!opponent || !opponent.connected) {
    safeSend(ws, {
      type: 'ERROR',
      message:
        'Đối thủ đã rời khỏi phòng, không thể đấu lại. Hãy tạo phòng mới hoặc tìm đối thủ khác!'
    });
    return;
  }

  if (!room.rematchRequested) {
    room.rematchRequested = player.color;
    broadcastRoomState(room);
  } else if (room.rematchRequested !== player.color) {
    applyRematchToRoom(room, auth);
  }
}
