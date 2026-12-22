import {
  PieceColor,
  Move,
  MoveRecord,
  MoveNotation,
  RankTier,
  GameVariant,
  INITIAL_BOARD,
  cloneBoardMatrix,
  isValidBoardMatrix
} from './xiangqi-types';
import { createInitialJieqiVisibleBoard } from './jieqi-rules';

export interface PlayerInfo {
  id: string;
  uid?: string;
  name: string;
  color: PieceColor;
  connected: boolean;
  isHost: boolean;
  joinedAt: number;
  elo: number;
  rankTier: RankTier;
  isSpectator?: boolean;
}

export type RoomPlayer = PlayerInfo;

export type FriendOnlineStatus = 'offline' | 'online' | 'in_game';

export interface IncomingChallenge {
  challengeId: string;
  fromUid: string;
  fromName: string;
  fromElo: number;
  variant: GameVariant;
  expiresAt: number;
}

export interface ChatMessage {
  id: string;
  senderName: string;
  senderColor?: PieceColor;
  text: string;
  isSpectator: boolean;
  timestamp: number;
  isQuick?: boolean;
}

export interface MatchReactionEvent {
  id: string;
  reactionId: string;
  senderName: string;
  senderColor: PieceColor;
  timestamp: number;
}

export interface PublicRoomSummary {
  roomCode: string;
  hostName: string;
  hostColor: PieceColor;
  timeLimit: number;
  moveTimeLimit?: number;
  openSide: PieceColor | null;
  createdAt: number;
  isRanked: boolean;
  spectatorCount: number;
  hostElo: number;
  variant?: GameVariant;
}

export interface LeaderboardEntry {
  rank: number;
  name: string;
  elo: number;
  tier: RankTier;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  variant?: GameVariant;
}

export interface RoomState {
  roomCode: string;
  isPublic: boolean;
  isRanked: boolean;
  timeLimit: number;
  hostId: string;
  redPlayer: PlayerInfo | null;
  blackPlayer: PlayerInfo | null;
  spectators: PlayerInfo[];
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
  moveTimeLimit?: number;
  drawOffer: PieceColor | null;
  rematchRequested: PieceColor | null;
  chatMessages: ChatMessage[];
  redElo?: number;
  blackElo?: number;
  redEloDelta?: number;
  blackEloDelta?: number;
  variant?: GameVariant;
}

export type ClientMessage =
  | { type: 'AUTH_IDENTIFY'; idToken: string | null }
  | { type: 'LOBBY_LIST' }
  | { type: 'ROOM_CREATE'; hostName: string; hostColor?: 'r' | 'b' | 'random'; timeLimit: number; isPublic: boolean; isRanked?: boolean; playerElo?: number; variant?: GameVariant; matchmake?: boolean; idToken?: string }
  | { type: 'ROOM_JOIN'; roomCode: string; playerName: string; playerToken?: string; asSpectator?: boolean; playerElo?: number; idToken?: string }
  | { type: 'ROOM_LEAVE' }
  | { type: 'MOVE_MAKE'; move: Move }
  | { type: 'DRAW_OFFER' }
  | { type: 'DRAW_RESPOND'; accept: boolean }
  | { type: 'RESIGN' }
  | { type: 'REMATCH_REQUEST' }
  | { type: 'CHAT_SEND'; text: string; isQuick?: boolean }
  | { type: 'REACTION_SEND'; reactionId: string }
  | { type: 'LEADERBOARD_GET' }
  | { type: 'FRIENDS_PRESENCE_QUERY'; friendUids: string[] }
  | { type: 'CHALLENGE_SEND'; targetUid: string; variant: GameVariant }
  | { type: 'CHALLENGE_RESPOND'; challengeId: string; accept: boolean }
  | { type: 'PING' };

export type ServerMessage =
  | { type: 'AUTH_OK'; uid: string }
  | { type: 'ELO_PERSISTED'; roomCode?: string; matchId?: string }
  | { type: 'ROOM_LEFT'; reason?: string }
  | { type: 'LOBBY_ROOMS'; rooms: PublicRoomSummary[] }
  | { type: 'LEADERBOARD_DATA'; leaderboard: LeaderboardEntry[] }
  | { type: 'FRIENDS_PRESENCE_UPDATE'; statuses: Record<string, FriendOnlineStatus> }
  | { type: 'CHALLENGE_RECEIVED'; challenge: IncomingChallenge }
  | { type: 'CHALLENGE_STATUS'; challengeId: string; status: 'sent' | 'declined' | 'expired' | 'unavailable'; message?: string }
  | { type: 'ROOM_JOINED'; roomCode: string; playerToken: string; playerColor: PieceColor; isSpectator: boolean; roomState: RoomState }
  | { type: 'ROOM_STATE'; roomState: RoomState }
  | {
      type: 'MOVE_BROADCAST';
      move: Move;
      notation: MoveNotation;
      board: (string | null)[][];
      turn: PieceColor;
      inCheck: boolean;
      redTimer: number;
      blackTimer: number;
      turnTimer?: number;
      lastMoveRecord: MoveRecord;
      moveCount: number;
      byColor: PieceColor;
      capturedPiece: string | null;
      revealedPiece?: string | null;
      capturedActualPiece?: string | null;
    }
  | { type: 'CLOCK_TICK'; redTimer: number; blackTimer: number; turnTimer?: number }
  | { type: 'CHAT_BROADCAST'; message: ChatMessage }
  | { type: 'REACTION_BROADCAST'; reaction: MatchReactionEvent }
  | { type: 'DRAW_OFFERED'; fromColor: PieceColor }
  | { type: 'DRAW_DECLINED' }
  | { type: 'GAME_OVER'; winner: PieceColor | 'draw'; reason: string; redEloDelta?: number; blackEloDelta?: number }
  | { type: 'OPPONENT_PRESENCE'; connected: boolean; graceSeconds?: number }
  | { type: 'PONG' }
  | { type: 'ERROR'; message: string; code?: string };

export const CLIENT_ID_REGEX = /^[a-zA-Z0-9_-]{8,128}$/;

function isValidBoardCoord(r: unknown, c: unknown): boolean {
  return (
    typeof r === 'number' &&
    typeof c === 'number' &&
    Number.isInteger(r) &&
    Number.isInteger(c) &&
    r >= 0 &&
    r < 10 &&
    c >= 0 &&
    c < 9
  );
}

export function stripMoveRecordSnapshots(record: MoveRecord): MoveRecord {
  const cleanMove: Move = record.move
    ? {
        fromR: record.move.fromR,
        fromC: record.move.fromC,
        toR: record.move.toR,
        toC: record.move.toC
      }
    : record.move;
  const stripped: MoveRecord = {
    move: cleanMove,
    piece: record.piece,
    captured: record.captured,
    notation: record.notation
  };
  if (record.revealedPiece !== undefined) {
    stripped.revealedPiece = record.revealedPiece;
  }
  if (record.capturedActual !== undefined) {
    stripped.capturedActual = record.capturedActual;
  }
  return stripped;
}

export function reconstructMoveHistorySnapshots(
  moveHistory: MoveRecord[],
  variant: GameVariant = 'standard'
): MoveRecord[] {
  if (!Array.isArray(moveHistory) || moveHistory.length === 0) {
    return [];
  }

  let cur: (string | null)[][] =
    variant === 'jieqi'
      ? createInitialJieqiVisibleBoard()
      : cloneBoardMatrix(INITIAL_BOARD);

  return moveHistory.map((rec) => {
    const existing = rec.boardSnapshot || rec.boardAfter;
    if (isValidBoardMatrix(existing)) {
      cur = cloneBoardMatrix(existing);
      return {
        ...rec,
        boardSnapshot: cloneBoardMatrix(cur)
      };
    }

    const move = rec.move;
    if (
      move &&
      isValidBoardCoord(move.fromR, move.fromC) &&
      isValidBoardCoord(move.toR, move.toC)
    ) {
      const revealed = rec.revealedPiece !== undefined ? rec.revealedPiece : move.revealedPiece;
      const moving =
        variant === 'jieqi'
          ? revealed || cur[move.fromR][move.fromC] || rec.piece || null
          : cur[move.fromR][move.fromC] || rec.piece || null;
      cur[move.fromR][move.fromC] = null;
      cur[move.toR][move.toC] = moving;
    }

    return {
      ...rec,
      boardSnapshot: cloneBoardMatrix(cur)
    };
  });
}

export function applyMoveBroadcastRecord(
  prevHistory: MoveRecord[],
  lastMoveRecord: MoveRecord,
  board: (string | null)[][],
  moveCount: number
): MoveRecord[] {
  const recordWithSnapshot: MoveRecord = {
    ...stripMoveRecordSnapshots(lastMoveRecord),
    boardSnapshot: cloneBoardMatrix(board)
  };

  if (Number.isInteger(moveCount) && moveCount >= 1) {
    if (prevHistory.length === moveCount - 1) {
      return [...prevHistory, recordWithSnapshot];
    }
    if (prevHistory.length >= moveCount) {
      return [...prevHistory.slice(0, moveCount - 1), recordWithSnapshot];
    }
  }

  return [...prevHistory, recordWithSnapshot];
}
