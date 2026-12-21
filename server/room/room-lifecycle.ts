import { type GameVariant, type PieceColor, getRankTier } from '../../lib/xiangqi-types';
import {
  type ClientSocket,
  MAX_SPECTATORS_PER_ROOM,
  clampElo,
  cryptoRandomBool,
  generatePlayerId,
  generateSecureToken,
  safeSend,
  safeTokenEquals
} from '../security';
import { toPublicStateFor } from '../room-serialization';
import type { VerifiedFirebaseUser } from '../firebase-admin';
import {
  MATCH_TOTAL_TIME,
  MOVE_TIME_LIMIT,
  type InternalPlayer,
  type InternalRoom,
  type RoomSession,
  broadcastOpponentPresence,
  broadcastRoomState,
  broadcastToRoom,
  createInitialRoomBoard
} from './room-types';
import {
  createMatchStartedChat,
  createRematchStartedChat,
  createRoomCreatedChat,
  createSpectatorJoinedChat,
  pushRoomChat
} from './room-chat';
import type { RoomAuthManager } from './room-auth';

export function buildNewRoom(params: {
  roomCode: string;
  ws: ClientSocket;
  hostName: string;
  isPublic: boolean;
  isRanked?: boolean;
  roomVariant: GameVariant;
  hostElo: number;
  verifiedAuth?: VerifiedFirebaseUser;
  creatorIp?: string;
}): { room: InternalRoom; assignedColor: PieceColor; token: string } {
  const { roomCode, ws, hostName, isPublic, roomVariant, hostElo, verifiedAuth, creatorIp } = params;
  const effectiveIsRanked = params.isRanked ?? Boolean(isPublic);
  const token = generateSecureToken();
  const playerId = generatePlayerId('p');
  const assignedColor: PieceColor = cryptoRandomBool() ? 'r' : 'b';
  const now = Date.now();

  const hostPlayer: InternalPlayer = {
    id: playerId,
    name: hostName.trim() || (assignedColor === 'r' ? 'Kỳ thủ Đỏ' : 'Kỳ thủ Đen'),
    color: assignedColor,
    connected: true,
    isHost: true,
    joinedAt: now,
    elo: hostElo,
    rankTier: getRankTier(hostElo).tier,
    token,
    ws,
    ...(verifiedAuth
      ? {
          uid: verifiedAuth.uid,
          email: verifiedAuth.email,
          photoURL: verifiedAuth.photoURL,
          isAnonymous: verifiedAuth.isAnonymous
        }
      : {})
  };

  const { board, hiddenBoard } = createInitialRoomBoard(roomVariant);

  const room: InternalRoom = {
    roomCode,
    isPublic,
    isRanked: effectiveIsRanked,
    variant: roomVariant,
    hiddenBoard,
    ...(creatorIp ? { creatorIp } : {}),
    timeLimit: MATCH_TOTAL_TIME,
    moveTimeLimit: MOVE_TIME_LIMIT,
    hostId: playerId,
    redPlayer: assignedColor === 'r' ? hostPlayer : null,
    blackPlayer: assignedColor === 'b' ? hostPlayer : null,
    spectators: [],
    board,
    turn: 'r',
    moveHistory: [],
    lastMove: null,
    inCheck: false,
    isGameStarted: false,
    isGameOver: false,
    winner: null,
    gameOverReason: null,
    redTimer: MATCH_TOTAL_TIME,
    blackTimer: MATCH_TOTAL_TIME,
    turnTimer: MOVE_TIME_LIMIT,
    drawOffer: null,
    rematchRequested: null,
    chatMessages: [createRoomCreatedChat(roomCode, roomVariant, assignedColor, effectiveIsRanked)],
    createdAt: now,
    matchIndex: 1,
    eloSettled: false,
    redElo: assignedColor === 'r' ? hostElo : 1200,
    blackElo: assignedColor === 'b' ? hostElo : 1200
  };

  return { room, assignedColor, token };
}

export function joinRoomAsSpectator(params: {
  ws: ClientSocket;
  room: InternalRoom;
  playerName: string;
  playerToken?: string;
  wsToSession: Map<ClientSocket, RoomSession>;
}): void {
  const { ws, room, playerName, playerToken, wsToSession } = params;
  const roomCode = room.roomCode;

  if (room.redPlayer?.ws === ws || room.blackPlayer?.ws === ws) {
    safeSend(ws, {
      type: 'ERROR',
      message: 'Bạn đang thi đấu trong phòng này!'
    });
    return;
  }

  const existingSpectator = room.spectators.find(
    (s) => s.ws === ws || safeTokenEquals(s.token, playerToken)
  );
  if (existingSpectator) {
    const prevWs = existingSpectator.ws;
    if (prevWs && prevWs !== ws) {
      wsToSession.delete(prevWs);
    }
    existingSpectator.connected = true;
    existingSpectator.ws = ws;
    wsToSession.set(ws, {
      roomCode,
      token: existingSpectator.token,
      isSpectator: true
    });
    safeSend(ws, {
      type: 'ROOM_JOINED',
      roomCode,
      playerToken: existingSpectator.token,
      playerColor: 'r',
      isSpectator: true,
      roomState: toPublicStateFor(room, null)
    });
    return;
  }

  if (room.spectators.length >= MAX_SPECTATORS_PER_ROOM) {
    safeSend(ws, {
      type: 'ERROR',
      message: 'Phòng này đã đạt giới hạn số khán giả tối đa!'
    });
    return;
  }

  const spectatorToken = generateSecureToken();
  const specPlayer: InternalPlayer = {
    id: generatePlayerId('spec'),
    name: playerName.trim() || `Khán giả ${room.spectators.length + 1}`,
    color: 'r',
    connected: true,
    isHost: false,
    joinedAt: Date.now(),
    elo: 1200,
    rankTier: 'Tập Sự',
    isSpectator: true,
    token: spectatorToken,
    ws
  };

  room.spectators.push(specPlayer);
  wsToSession.set(ws, { roomCode, token: spectatorToken, isSpectator: true });

  const welcomeMsg = createSpectatorJoinedChat(specPlayer.name);
  pushRoomChat(room, welcomeMsg);

  safeSend(ws, {
    type: 'ROOM_JOINED',
    roomCode,
    playerToken: spectatorToken,
    playerColor: 'r',
    isSpectator: true,
    roomState: toPublicStateFor(room, null)
  });

  broadcastToRoom(room, {
    type: 'CHAT_BROADCAST',
    message: welcomeMsg
  });
  broadcastRoomState(room);
}

export function reconnectSeatedPlayerByToken(params: {
  ws: ClientSocket;
  room: InternalRoom;
  playerToken: string;
  verifiedAuth?: VerifiedFirebaseUser;
  wsToSession: Map<ClientSocket, RoomSession>;
  attachSeat: (
    ws: ClientSocket,
    verified: VerifiedFirebaseUser,
    options?: { broadcast?: boolean }
  ) => boolean;
}): boolean {
  const { ws, room, playerToken, verifiedAuth, wsToSession, attachSeat } = params;
  const targetPlayer = safeTokenEquals(room.redPlayer?.token, playerToken)
    ? room.redPlayer
    : safeTokenEquals(room.blackPlayer?.token, playerToken)
      ? room.blackPlayer
      : null;

  if (!targetPlayer) return false;

  const existingSpecIdx = room.spectators.findIndex((s) => s.ws === ws);
  if (existingSpecIdx !== -1) {
    room.spectators.splice(existingSpecIdx, 1);
  }
  if (targetPlayer.disconnectTimeout) {
    clearTimeout(targetPlayer.disconnectTimeout);
    targetPlayer.disconnectTimeout = undefined;
  }
  const prevWs = targetPlayer.ws;
  if (prevWs && prevWs !== ws) {
    wsToSession.delete(prevWs);
  }

  targetPlayer.connected = true;
  targetPlayer.ws = ws;
  room.bothDisconnectedAt = undefined;
  wsToSession.set(ws, { roomCode: room.roomCode, token: playerToken, isSpectator: false });

  const eloReconciled = verifiedAuth ? attachSeat(ws, verifiedAuth, { broadcast: false }) : false;

  safeSend(ws, {
    type: 'ROOM_JOINED',
    roomCode: room.roomCode,
    playerToken,
    playerColor: targetPlayer.color,
    isSpectator: false,
    roomState: toPublicStateFor(room, targetPlayer.color)
  });

  if (existingSpecIdx !== -1 || eloReconciled) {
    broadcastRoomState(room);
  }
  broadcastOpponentPresence(room, targetPlayer.color, true);
  return true;
}

export function joinRoomOpenSeat(params: {
  ws: ClientSocket;
  room: InternalRoom;
  playerName: string;
  guestElo: number;
  verifiedAuth?: VerifiedFirebaseUser;
  wsToSession: Map<ClientSocket, RoomSession>;
}): void {
  const { ws, room, playerName, guestElo, verifiedAuth, wsToSession } = params;
  const roomCode = room.roomCode;

  const existingSpecIdx = room.spectators.findIndex((s) => s.ws === ws);
  if (existingSpecIdx !== -1) {
    room.spectators.splice(existingSpecIdx, 1);
  }

  const assignedColor: PieceColor = room.redPlayer ? 'b' : 'r';
  const token = generateSecureToken();
  const now = Date.now();

  const newPlayer: InternalPlayer = {
    id: generatePlayerId('p'),
    name: playerName.trim() || (assignedColor === 'r' ? 'Kỳ thủ Đỏ' : 'Kỳ thủ Đen'),
    color: assignedColor,
    connected: true,
    isHost: false,
    joinedAt: now,
    elo: guestElo,
    rankTier: getRankTier(guestElo).tier,
    token,
    ws,
    ...(verifiedAuth
      ? {
          uid: verifiedAuth.uid,
          email: verifiedAuth.email,
          photoURL: verifiedAuth.photoURL,
          isAnonymous: verifiedAuth.isAnonymous
        }
      : {})
  };

  if (assignedColor === 'r') {
    room.redPlayer = newPlayer;
    room.redElo = guestElo;
  } else {
    room.blackPlayer = newPlayer;
    room.blackElo = guestElo;
  }

  room.timeLimit = MATCH_TOTAL_TIME;
  room.moveTimeLimit = MOVE_TIME_LIMIT;
  room.redTimer = MATCH_TOTAL_TIME;
  room.blackTimer = MATCH_TOTAL_TIME;
  room.turnTimer = MOVE_TIME_LIMIT;
  room.isGameStarted = true;
  room.matchStartedAt = now;
  room.bothDisconnectedAt = undefined;
  room.eloSettled = false;

  wsToSession.set(ws, { roomCode, token, isSpectator: false });

  safeSend(ws, {
    type: 'ROOM_JOINED',
    roomCode,
    playerToken: token,
    playerColor: assignedColor,
    isSpectator: false,
    roomState: toPublicStateFor(room, assignedColor)
  });

  const startMsg = createMatchStartedChat(room.redPlayer, room.blackPlayer, room.isRanked);
  pushRoomChat(room, startMsg);

  broadcastRoomState(room);
  broadcastToRoom(room, {
    type: 'CHAT_BROADCAST',
    message: startMsg
  });
}

export function applyRematchToRoom(room: InternalRoom, auth: RoomAuthManager): void {
  const oldRed = room.redPlayer;
  const oldBlack = room.blackPlayer;
  const variant: GameVariant = room.variant || 'standard';

  if (oldRed && oldBlack) {
    auth.reconcilePlayerEloForRematch(oldRed, variant);
    auth.reconcilePlayerEloForRematch(oldBlack, variant);

    oldRed.color = 'b';
    oldBlack.color = 'r';
    room.redPlayer = oldBlack;
    room.blackPlayer = oldRed;
    room.redElo = clampElo(room.redPlayer.elo);
    room.blackElo = clampElo(room.blackPlayer.elo);
  }

  const { board, hiddenBoard } = createInitialRoomBoard(variant);
  const now = Date.now();
  room.board = board;
  room.hiddenBoard = hiddenBoard;
  room.turn = 'r';
  room.moveHistory = [];
  room.lastMove = null;
  room.inCheck = false;
  room.isGameStarted = true;
  room.isGameOver = false;
  room.winner = null;
  room.gameOverReason = null;
  room.timeLimit = MATCH_TOTAL_TIME;
  room.moveTimeLimit = MOVE_TIME_LIMIT;
  room.redTimer = MATCH_TOTAL_TIME;
  room.blackTimer = MATCH_TOTAL_TIME;
  room.turnTimer = MOVE_TIME_LIMIT;
  room.drawOffer = null;
  room.rematchRequested = null;
  room.redEloDelta = undefined;
  room.blackEloDelta = undefined;
  room.matchIndex += 1;
  room.createdAt = now;
  room.matchStartedAt = now;
  room.finishedAt = undefined;
  room.bothDisconnectedAt = undefined;
  room.eloSettled = false;

  const rematchMsg = createRematchStartedChat(room.redPlayer, room.blackPlayer, room.isRanked);
  pushRoomChat(room, rematchMsg);

  broadcastRoomState(room);
  broadcastToRoom(room, {
    type: 'CHAT_BROADCAST',
    message: rematchMsg
  });

  // Re-emit ROOM_JOINED so both clients update their swapped side assignment.
  if (room.redPlayer?.ws) {
    safeSend(room.redPlayer.ws, {
      type: 'ROOM_JOINED',
      roomCode: room.roomCode,
      playerToken: room.redPlayer.token,
      playerColor: 'r',
      isSpectator: false,
      roomState: toPublicStateFor(room, 'r')
    });
  }
  if (room.blackPlayer?.ws) {
    safeSend(room.blackPlayer.ws, {
      type: 'ROOM_JOINED',
      roomCode: room.roomCode,
      playerToken: room.blackPlayer.token,
      playerColor: 'b',
      isSpectator: false,
      roomState: toPublicStateFor(room, 'b')
    });
  }
}
