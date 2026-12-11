import type { GameVariant, Move, MoveRecord, PieceColor } from '../lib/xiangqi-types';
import {
  stripMoveRecordSnapshots,
  type ChatMessage,
  type PlayerInfo,
  type RoomState
} from '../lib/multiplayer-types';

export type SerializablePlayer = PlayerInfo;

export interface SerializableRoom {
  roomCode: string;
  isPublic: boolean;
  isRanked: boolean;
  timeLimit: number;
  moveTimeLimit?: number;
  hostId: string;
  redPlayer: SerializablePlayer | null;
  blackPlayer: SerializablePlayer | null;
  spectators: SerializablePlayer[];
  board: (string | null)[][];
  turn: PieceColor;
  moveHistory: MoveRecord[];
  lastMove: Move | null;
  inCheck: boolean;
  isGameStarted: boolean;
  isGameOver: boolean;
  winner: PieceColor | 'draw' | null;
  gameOverReason: string | null;
  redTimer: number;
  blackTimer: number;
  turnTimer?: number;
  drawOffer: PieceColor | null;
  rematchRequested: PieceColor | null;
  chatMessages: ChatMessage[];
  redElo?: number;
  blackElo?: number;
  redEloDelta?: number;
  blackEloDelta?: number;
  variant?: GameVariant;
}

function toPublicPlayerInfo(
  player: SerializablePlayer,
  isSpectator = false,
  includeUid = true
): PlayerInfo {
  const info: PlayerInfo = {
    id: player.id,
    name: player.name,
    color: player.color,
    connected: player.connected,
    isHost: isSpectator ? false : player.isHost,
    joinedAt: player.joinedAt,
    elo: player.elo,
    rankTier: player.rankTier
  };
  if (isSpectator) {
    info.isSpectator = true;
  } else if (includeUid && player.uid) {
    info.uid = player.uid;
  }
  return info;
}

/**
 * Redacts Jieqi Fog-of-War capture identity for a specific viewer.
 * Only masks capturedActual when the captured piece was still face-down ('r_u' or 'b_u')
 * AND the viewer is not the capturer. Already-revealed captures remain visible to all viewers.
 * Never redacts revealedPiece because flipping a moved piece is public board state.
 */
export function redactMoveRecordFor(
  rec: MoveRecord,
  viewerColor: PieceColor | null,
  isJieqi: boolean
): MoveRecord {
  const stripped = stripMoveRecordSnapshots(rec);
  if (!isJieqi || typeof stripped.captured !== 'string' || !stripped.captured.endsWith('_u')) {
    return stripped;
  }

  let capturerColor: PieceColor | null = null;
  if (typeof stripped.piece === 'string') {
    if (stripped.piece.startsWith('r_')) capturerColor = 'r';
    else if (stripped.piece.startsWith('b_')) capturerColor = 'b';
  }
  if (capturerColor === null) {
    if (stripped.captured.startsWith('r_')) capturerColor = 'b';
    else if (stripped.captured.startsWith('b_')) capturerColor = 'r';
  }

  if (viewerColor !== null && capturerColor !== null && viewerColor === capturerColor) {
    return stripped;
  }

  return {
    ...stripped,
    capturedActual: stripped.captured
  };
}

/**
 * Serializes a room into a viewer-safe public RoomState with per-recipient Jieqi FOW redaction.
 * Explicitly picks only public PlayerInfo fields and never exposes hiddenBoard or secret tokens.
 */
export function toPublicStateFor(
  room: SerializableRoom,
  viewerColor: PieceColor | null
): RoomState {
  const isJieqi = room.variant === 'jieqi';
  const includeUid = viewerColor !== null;
  return {
    roomCode: room.roomCode,
    isPublic: room.isPublic,
    isRanked: room.isRanked,
    timeLimit: room.timeLimit,
    hostId: room.hostId,
    redPlayer: room.redPlayer ? toPublicPlayerInfo(room.redPlayer, false, includeUid) : null,
    blackPlayer: room.blackPlayer ? toPublicPlayerInfo(room.blackPlayer, false, includeUid) : null,
    spectators: room.spectators.map((s) => toPublicPlayerInfo(s, true, false)),
    board: room.board.map((row) => [...row]),
    turn: room.turn,
    moveHistory: room.moveHistory.map((rec) => redactMoveRecordFor(rec, viewerColor, isJieqi)),
    lastMove: room.lastMove
      ? {
          fromR: room.lastMove.fromR,
          fromC: room.lastMove.fromC,
          toR: room.lastMove.toR,
          toC: room.lastMove.toC
        }
      : null,
    inCheck: room.inCheck,
    isGameStarted: room.isGameStarted,
    isGameOver: room.isGameOver,
    winner: room.winner,
    gameOverReason: room.gameOverReason,
    redTimer: room.redTimer,
    blackTimer: room.blackTimer,
    turnTimer: room.turnTimer,
    moveTimeLimit: room.moveTimeLimit || 60,
    drawOffer: room.drawOffer,
    rematchRequested: room.rematchRequested,
    chatMessages: room.chatMessages.map((m) => ({ ...m })),
    redElo: room.redElo,
    blackElo: room.blackElo,
    redEloDelta: room.redEloDelta,
    blackEloDelta: room.blackEloDelta,
    variant: room.variant || 'standard'
  };
}
