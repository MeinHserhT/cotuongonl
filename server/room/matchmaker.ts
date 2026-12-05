import type { GameVariant, PieceColor } from '../../lib/xiangqi-types';
import type { PublicRoomSummary } from '../../lib/multiplayer-types';
import {
  type ClientSocket,
  ROOM_CODE_MAX_ATTEMPTS,
  generateRoomCodeCandidate
} from '../security';
import { MATCH_TOTAL_TIME, MOVE_TIME_LIMIT, type InternalRoom } from './room-types';

export function generateUniqueRoomCode(rooms: ReadonlyMap<string, InternalRoom>): string | null {
  for (let attempt = 0; attempt < ROOM_CODE_MAX_ATTEMPTS; attempt++) {
    const code = generateRoomCodeCandidate(6);
    if (!rooms.has(code)) {
      return code;
    }
  }
  return null;
}

export function findMatchmakeRoom(
  rooms: ReadonlyMap<string, InternalRoom>,
  ws: ClientSocket,
  roomVariant: GameVariant,
  hostElo: number
): InternalRoom | null {
  const candidates: Array<{ room: InternalRoom; eloDiff: number }> = [];
  for (const room of rooms.values()) {
    if (!room.isPublic || room.isGameStarted || room.isGameOver) continue;
    if ((room.variant || 'standard') !== roomVariant) continue;
    const waitingPlayer = room.redPlayer || room.blackPlayer;
    if (!waitingPlayer || !waitingPlayer.connected || waitingPlayer.ws === ws) continue;
    if (room.redPlayer && room.blackPlayer) continue;
    candidates.push({
      room,
      eloDiff: Math.abs(waitingPlayer.elo - hostElo)
    });
  }
  if (candidates.length === 0) return null;

  candidates.sort((a, b) => a.eloDiff - b.eloDiff || a.room.createdAt - b.room.createdAt);
  return candidates[0].room;
}

export function buildPublicRoomSummaries(
  rooms: ReadonlyMap<string, InternalRoom>
): PublicRoomSummary[] {
  const summaries: PublicRoomSummary[] = [];
  for (const room of rooms.values()) {
    if (!room.isPublic) continue;
    const host = room.redPlayer?.isHost ? room.redPlayer : room.blackPlayer;
    if (!host) continue;

    let openSide: PieceColor | null = null;
    if (!room.redPlayer) openSide = 'r';
    else if (!room.blackPlayer) openSide = 'b';

    summaries.push({
      roomCode: room.roomCode,
      hostName: host.name,
      hostColor: host.color,
      timeLimit: room.timeLimit || MATCH_TOTAL_TIME,
      moveTimeLimit: room.moveTimeLimit || MOVE_TIME_LIMIT,
      openSide: room.isGameStarted ? null : openSide,
      createdAt: room.createdAt,
      isRanked: room.isRanked,
      spectatorCount: room.spectators.length,
      hostElo: host.elo,
      variant: room.variant || 'standard'
    });
  }
  return summaries.sort((a, b) => b.createdAt - a.createdAt);
}
