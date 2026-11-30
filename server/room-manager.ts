import { WebSocket, type RawData } from 'ws';
import {
  INITIAL_BOARD,
  Move,
  MoveRecord,
  PieceColor,
  getRankTier,
  GameVariant
} from '../lib/xiangqi-types';
import {
  getLegalMoves,
  getAllLegalMoves,
  isKingInCheck,
  formatNotation,
  countConsecutiveChecksSamePieceAndPos
} from '../lib/xiangqi-rules';
import {
  createInitialJieqiGame,
  getJieqiLegalMoves,
  getAllJieqiLegalMoves,
  isJieqiKingInCheck,
  executeJieqiMove,
  formatJieqiNotation
} from '../lib/jieqi-rules';
import {
  ClientMessage,
  ServerMessage,
  PublicRoomSummary,
  PlayerInfo,
  ChatMessage,
  LeaderboardEntry
} from '../lib/multiplayer-types';
import {
  type ClientSocket,
  type RateLimitResult,
  MAX_CHAT_MESSAGES,
  MAX_HTTP_BATCH_SIZE,
  MAX_HTTP_CLIENTS,
  MAX_LEADERBOARD_ENTRIES,
  MAX_ROOMS,
  MAX_SPECTATORS_PER_ROOM,
  MAX_WS_PAYLOAD_BYTES,
  ROOM_CODE_MAX_ATTEMPTS,
  RateLimiter,
  clampElo,
  cryptoRandomBool,
  generateChatId,
  generatePlayerId,
  generateRoomCodeCandidate,
  generateSecureToken,
  isValidClientId,
  safeSend,
  validateClientMessage
} from './security';
import { redactMoveRecordFor, toPublicStateFor } from './room-serialization';
import {
  createDefaultFirebaseAdminAdapter,
  type FirebaseAdminAdapter,
  type VerifiedFirebaseUser
} from './firebase-admin';

export type { ClientSocket };

interface InternalPlayer extends PlayerInfo {
  token: string;
  ws: ClientSocket | null;
  disconnectTimeout?: NodeJS.Timeout;
  uid?: string;
  email?: string | null;
  photoURL?: string | null;
  isAnonymous?: boolean;
}

interface InternalRoom {
  roomCode: string;
  isPublic: boolean;
  isRanked: boolean;
  timeLimit: number;
  moveTimeLimit: number;
  hostId: string;
  redPlayer: InternalPlayer | null;
  blackPlayer: InternalPlayer | null;
  spectators: InternalPlayer[];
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
  turnTimer: number;
  lastTimerTick: number;
  drawOffer: PieceColor | null;
  rematchRequested: PieceColor | null;
  chatMessages: ChatMessage[];
  createdAt: number;
  matchStartedAt?: number;
  matchIndex: number;
  eloSettled: boolean;
  redElo: number;
  blackElo: number;
  redEloDelta?: number;
  blackEloDelta?: number;
  variant?: GameVariant;
  hiddenBoard?: (string | null)[][];
}

export interface RoomManagerOptions {
  disableTicker?: boolean;
  firebaseAdmin?: FirebaseAdminAdapter | null;
}

const ROOM_SCOPED_SERVER_MESSAGE_TYPES: ReadonlySet<ServerMessage['type']> = new Set([
  'ROOM_JOINED',
  'ROOM_STATE',
  'MOVE_BROADCAST',
  'CLOCK_TICK',
  'CHAT_BROADCAST',
  'DRAW_OFFERED',
  'DRAW_DECLINED',
  'GAME_OVER',
  'OPPONENT_PRESENCE',
  'ROOM_LEFT'
]);

export class RoomManager {
  private rooms = new Map<string, InternalRoom>();
  private wsToSession = new Map<ClientSocket, { roomCode: string; token: string; isSpectator?: boolean }>();
  private wsToClientKey = new Map<ClientSocket, string>();
  private wsClientSeq = 0;
  private httpClients = new Map<string, { socket: ClientSocket; outbox: ServerMessage[]; lastSeen: number }>();
  private leaderboardStandard = new Map<string, LeaderboardEntry>();
  private leaderboardJieqi = new Map<string, LeaderboardEntry>();
  private rateLimiter = new RateLimiter();
  private tickInterval: NodeJS.Timeout | null = null;
  private firebaseAdmin: FirebaseAdminAdapter | null;
  private wsToAuth = new Map<ClientSocket, VerifiedFirebaseUser>();
  private wsToVerifiedElo = new Map<ClientSocket, Partial<Record<GameVariant, number>>>();
  private httpClientAuth = new Map<string, VerifiedFirebaseUser>();
  private verifiedUidElo = new Map<string, Partial<Record<GameVariant, number>>>();
  private httpSockets = new WeakSet<ClientSocket>();
  private httpSocketToClientId = new WeakMap<ClientSocket, string>();
  private pendingAuth = new Map<ClientSocket, Promise<void>>();
  private wsAuthSeq = new Map<ClientSocket, number>();
  private pendingWrites = new Set<Promise<void>>();

  constructor(options?: RoomManagerOptions) {
    this.firebaseAdmin =
      options?.firebaseAdmin === undefined
        ? createDefaultFirebaseAdminAdapter()
        : options.firebaseAdmin;
    if (!options?.disableTicker) {
      this.startClockTicker();
    }
  }

  public getLeaderboard(variant?: GameVariant): LeaderboardEntry[] {
    const sortEntries = (entries: LeaderboardEntry[], v: GameVariant): LeaderboardEntry[] => {
      const sorted = [...entries].sort((a, b) => b.elo - a.elo || b.wins - a.wins);
      return sorted.slice(0, 15).map((item, idx) => ({ ...item, variant: v, rank: idx + 1 }));
    };

    if (variant === 'jieqi') {
      return sortEntries(Array.from(this.leaderboardJieqi.values()), 'jieqi');
    }
    if (variant === 'standard') {
      return sortEntries(Array.from(this.leaderboardStandard.values()), 'standard');
    }
    // Default: Return sorted top entries for both variants so client can filter by variant
    const listStd = sortEntries(Array.from(this.leaderboardStandard.values()), 'standard');
    const listJq = sortEntries(Array.from(this.leaderboardJieqi.values()), 'jieqi');
    return [...listStd, ...listJq];
  }

  private updatePlayerLeaderboard(
    key: string,
    name: string,
    won: boolean,
    isDraw: boolean,
    eloDelta: number,
    variant: GameVariant = 'standard',
    initialBaseElo: number = 1200
  ) {
    const targetMap = variant === 'jieqi' ? this.leaderboardJieqi : this.leaderboardStandard;
    const baseElo = clampElo(initialBaseElo);
    const existing = targetMap.get(key) || {
      rank: 99,
      name,
      elo: baseElo,
      tier: getRankTier(baseElo).tier,
      wins: 0,
      losses: 0,
      draws: 0,
      winRate: 0,
      variant
    };

    const newElo = clampElo(existing.elo + eloDelta);
    const wins = existing.wins + (won ? 1 : 0);
    const losses = existing.losses + (!won && !isDraw ? 1 : 0);
    const draws = existing.draws + (isDraw ? 1 : 0);
    const total = wins + losses + draws;
    const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;
    const tier = getRankTier(newElo).tier;

    targetMap.set(key, {
      ...existing,
      name,
      elo: newElo,
      tier,
      wins,
      losses,
      draws,
      winRate,
      variant
    });

    while (targetMap.size > MAX_LEADERBOARD_ENTRIES) {
      let lowestKey: string | null = null;
      let lowestEntry: LeaderboardEntry | null = null;
      for (const [key, entry] of targetMap.entries()) {
        if (
          !lowestEntry ||
          entry.elo < lowestEntry.elo ||
          (entry.elo === lowestEntry.elo && entry.wins < lowestEntry.wins)
        ) {
          lowestKey = key;
          lowestEntry = entry;
        }
      }
      if (lowestKey === null) break;
      targetMap.delete(lowestKey);
    }
  }

  private calculateEloDelta(ratingA: number, ratingB: number, scoreA: number): number {
    const K = 32;
    const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
    return Math.round(K * (scoreA - expectedA));
  }

  private clearRoomTimers(room: InternalRoom): void {
    if (room.redPlayer?.disconnectTimeout) {
      clearTimeout(room.redPlayer.disconnectTimeout);
      room.redPlayer.disconnectTimeout = undefined;
    }
    if (room.blackPlayer?.disconnectTimeout) {
      clearTimeout(room.blackPlayer.disconnectTimeout);
      room.blackPlayer.disconnectTimeout = undefined;
    }
  }

  public destroy(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
    for (const room of this.rooms.values()) {
      this.clearRoomTimers(room);
    }
    this.rateLimiter.clear();
    this.wsToAuth.clear();
    this.wsToVerifiedElo.clear();
    this.httpClientAuth.clear();
    this.verifiedUidElo.clear();
    this.pendingAuth.clear();
    this.wsAuthSeq.clear();
    this.wsToSession.clear();
    this.wsToClientKey.clear();
    this.httpClients.clear();
  }

  public async flushPendingWrites(): Promise<void> {
    while (this.pendingWrites.size > 0) {
      await Promise.allSettled(Array.from(this.pendingWrites));
    }
  }

  public async verifyAuthToken(token: string): Promise<VerifiedFirebaseUser | null> {
    if (!this.firebaseAdmin || typeof token !== 'string') {
      return null;
    }
    try {
      const verified = await this.firebaseAdmin.verifyIdToken(token);
      if (verified?.uid && typeof this.firebaseAdmin.getUserElo === 'function') {
        try {
          const [stdElo, jqElo] = await Promise.all([
            this.firebaseAdmin.getUserElo(verified.uid, 'standard'),
            this.firebaseAdmin.getUserElo(verified.uid, 'jieqi')
          ]);
          const elos: Partial<Record<GameVariant, number>> = {};
          if (typeof stdElo === 'number' && Number.isFinite(stdElo)) {
            elos.standard = clampElo(stdElo);
          }
          if (typeof jqElo === 'number' && Number.isFinite(jqElo)) {
            elos.jieqi = clampElo(jqElo);
          }
          if (elos.standard !== undefined || elos.jieqi !== undefined) {
            if (!this.verifiedUidElo.has(verified.uid) && this.verifiedUidElo.size >= MAX_HTTP_CLIENTS) {
              const oldestUid = this.verifiedUidElo.keys().next().value;
              if (oldestUid !== undefined) this.verifiedUidElo.delete(oldestUid);
            }
            this.verifiedUidElo.set(verified.uid, elos);
          }
        } catch {
          // Ignore optional Elo prefetch errors
        }
      }
      return verified;
    } catch {
      return null;
    }
  }

  public bindVerifiedHttpAuth(
    clientId: string,
    verifiedUser: VerifiedFirebaseUser | null,
    options?: { deferSeatAttach?: boolean }
  ): void {
    if (!isValidClientId(clientId)) return;

    const existingClient = this.httpClients.get(clientId);
    if (verifiedUser && verifiedUser.uid) {
      if (!this.httpClientAuth.has(clientId) && this.httpClientAuth.size >= MAX_HTTP_CLIENTS) {
        const oldestKey = this.httpClientAuth.keys().next().value;
        if (oldestKey !== undefined) {
          this.httpClientAuth.delete(oldestKey);
        }
      }
      this.httpClientAuth.set(clientId, verifiedUser);

      if (existingClient) {
        const prevUid = this.wsToAuth.get(existingClient.socket)?.uid;
        if (prevUid !== verifiedUser.uid) {
          this.wsToVerifiedElo.delete(existingClient.socket);
        }
        this.wsToAuth.set(existingClient.socket, verifiedUser);
        const cachedElos = this.verifiedUidElo.get(verifiedUser.uid);
        if (cachedElos) {
          this.wsToVerifiedElo.set(existingClient.socket, { ...cachedElos });
        }
        if (!options?.deferSeatAttach) {
          this.attachAuthToSeatedPlayer(existingClient.socket, verifiedUser);
        }
      }
    } else {
      this.httpClientAuth.delete(clientId);
      if (existingClient) {
        this.wsToAuth.delete(existingClient.socket);
        this.wsToVerifiedElo.delete(existingClient.socket);
      }
    }
  }

  private attachAuthToSeatedPlayer(
    ws: ClientSocket,
    verified: VerifiedFirebaseUser,
    options?: { broadcast?: boolean }
  ): boolean {
    const session = this.wsToSession.get(ws);
    if (!session || session.isSpectator) return false;
    const room = this.rooms.get(session.roomCode);
    if (!room) return false;
    const player = this.getPlayerByToken(room, session.token);
    if (!player || player.ws !== ws || player.uid) return false;

    player.uid = verified.uid;
    player.email = verified.email;
    player.photoURL = verified.photoURL;
    player.isAnonymous = verified.isAnonymous;

    const variant: GameVariant = room.variant || 'standard';
    const verifiedElo = this.wsToVerifiedElo.get(ws)?.[variant];
    if (verifiedElo === undefined) {
      return false;
    }

    const clamped = clampElo(verifiedElo);
    let eloChanged = false;
    if (player.elo !== clamped) {
      player.elo = clamped;
      player.rankTier = getRankTier(clamped).tier;
      eloChanged = true;
    }
    if (!room.eloSettled) {
      if (player.color === 'r' && room.redElo !== clamped) {
        room.redElo = clamped;
        eloChanged = true;
      } else if (player.color === 'b' && room.blackElo !== clamped) {
        room.blackElo = clamped;
        eloChanged = true;
      }
    }

    if (eloChanged && (options?.broadcast ?? true)) {
      this.broadcastRoomState(room);
    }

    return eloChanged;
  }

  private clearSocketAuth(ws: ClientSocket): void {
    const nextSeq = (this.wsAuthSeq.get(ws) ?? 0) + 1;
    this.wsAuthSeq.set(ws, nextSeq);
    this.wsToAuth.delete(ws);
    this.wsToVerifiedElo.delete(ws);
    this.pendingAuth.delete(ws);
  }

  private startSocketAuth(
    ws: ClientSocket,
    idToken: string | null,
    sendAuthOk: boolean
  ): Promise<void> {
    if (idToken === null || !this.firebaseAdmin) {
      this.clearSocketAuth(ws);
      return Promise.resolve();
    }

    const adapter = this.firebaseAdmin;
    const seq = (this.wsAuthSeq.get(ws) ?? 0) + 1;
    this.wsAuthSeq.set(ws, seq);

    let settled = false;
    const task = (async () => {
      try {
        const verified = await adapter.verifyIdToken(idToken);

        if (this.wsAuthSeq.get(ws) !== seq) return;
        if (typeof ws.readyState === 'number' && ws.readyState !== 1) return;

        if (verified && verified.uid) {
          const prevUid = this.wsToAuth.get(ws)?.uid;
          if (prevUid !== verified.uid) {
            this.wsToVerifiedElo.delete(ws);
          }
          this.wsToAuth.set(ws, verified);
          if (typeof adapter.getUserElo === 'function') {
            try {
              const [stdElo, jqElo] = await Promise.all([
                adapter.getUserElo(verified.uid, 'standard'),
                adapter.getUserElo(verified.uid, 'jieqi')
              ]);
              if (this.wsAuthSeq.get(ws) !== seq) return;
              if (typeof ws.readyState === 'number' && ws.readyState !== 1) return;
              const elos: Partial<Record<GameVariant, number>> = {};
              if (typeof stdElo === 'number' && Number.isFinite(stdElo)) {
                elos.standard = clampElo(stdElo);
              }
              if (typeof jqElo === 'number' && Number.isFinite(jqElo)) {
                elos.jieqi = clampElo(jqElo);
              }
              if (elos.standard !== undefined || elos.jieqi !== undefined) {
                this.wsToVerifiedElo.set(ws, elos);
              } else {
                this.wsToVerifiedElo.delete(ws);
              }
            } catch {
              // Ignore optional Elo lookup failures
            }
          }
          if (this.wsAuthSeq.get(ws) !== seq) return;
          if (typeof ws.readyState === 'number' && ws.readyState !== 1) return;
          this.attachAuthToSeatedPlayer(ws, verified);
          if (sendAuthOk) {
            safeSend(ws, { type: 'AUTH_OK', uid: verified.uid });
          }
        } else {
          this.wsToAuth.delete(ws);
          this.wsToVerifiedElo.delete(ws);
        }
      } catch {
        if (this.wsAuthSeq.get(ws) === seq) {
          this.wsToAuth.delete(ws);
          this.wsToVerifiedElo.delete(ws);
        }
      } finally {
        settled = true;
        if (this.wsAuthSeq.get(ws) === seq) {
          this.pendingAuth.delete(ws);
        }
      }
    })();

    if (!settled) {
      this.pendingAuth.set(ws, task);
    }
    return task;
  }

  private async waitForPendingAuth(ws: ClientSocket): Promise<void> {
    while (true) {
      const pending = this.pendingAuth.get(ws);
      if (!pending) return;
      await pending;
      if (this.pendingAuth.get(ws) === pending) return;
    }
  }

  private updateCachedSocketVerifiedElo(
    ws: ClientSocket | null,
    uid: string | undefined,
    variant: GameVariant,
    newElo: number
  ): void {
    if (!ws || !uid) return;
    if (this.wsToAuth.get(ws)?.uid !== uid) return;
    const clamped = clampElo(newElo);
    const existing = this.wsToVerifiedElo.get(ws);
    this.wsToVerifiedElo.set(ws, {
      ...(existing ?? {}),
      [variant]: clamped
    });
    const existingUidElo = this.verifiedUidElo.get(uid);
    if (existingUidElo) {
      this.verifiedUidElo.set(uid, {
        ...existingUidElo,
        [variant]: clamped
      });
    }
  }

  private resolveEffectiveElo(
    ws: ClientSocket,
    variant: GameVariant,
    clientElo?: number
  ): number {
    const verifiedElo = this.wsToVerifiedElo.get(ws)?.[variant];
    if (verifiedElo !== undefined) {
      return clampElo(verifiedElo);
    }
    return clampElo(clientElo);
  }

  private startClockTicker() {
    this.tickInterval = setInterval(() => {
      this.tickOnce(Date.now());
    }, 1000);
    this.tickInterval.unref?.();
  }

  public tickOnce(now: number = Date.now()): void {
    for (const [clientId, client] of this.httpClients.entries()) {
      if (now - client.lastSeen > 25000) {
        this.httpClients.delete(clientId);
        this.httpClientAuth.delete(clientId);
        this.wsToAuth.delete(client.socket);
        this.wsToVerifiedElo.delete(client.socket);
        this.rateLimiter.deleteClient(`http:${clientId}`);
        this.handleDisconnect(client.socket);
      }
    }

    this.rateLimiter.prune(now);

    for (const [roomCode, room] of this.rooms.entries()) {
      const bothDisconnected =
        (!room.redPlayer || !room.redPlayer.connected) &&
        (!room.blackPlayer || !room.blackPlayer.connected);
      const roomAge = now - room.createdAt;
      if (
        (bothDisconnected && roomAge > 5 * 60 * 1000) ||
        (room.isGameOver && bothDisconnected && roomAge > 60 * 1000) ||
        (room.isGameOver && roomAge > 60 * 60 * 1000)
      ) {
        this.deleteRoom(roomCode, 'Phòng đã hết thời gian lưu trữ và tự động đóng.');
        continue;
      }

      if (!room.isGameStarted || room.isGameOver) continue;
      if (!room.redPlayer || !room.blackPlayer) continue;
      // Chưa đánh nước đầu tiên thì không trừ thời gian
      if (room.moveHistory.length === 0) continue;

      // 1. Trừ tổng thời gian của bên đang tới lượt (cố định 15 phút)
      if (room.turn === 'r') {
        room.redTimer = Math.max(0, room.redTimer - 1);
        if (room.redTimer === 0) {
          this.handleTimeout(room, 'b', 'Hết tổng thời gian 15 phút');
          continue;
        }
      } else {
        room.blackTimer = Math.max(0, room.blackTimer - 1);
        if (room.blackTimer === 0) {
          this.handleTimeout(room, 'r', 'Hết tổng thời gian 15 phút');
          continue;
        }
      }

      // 2. Trừ thời gian cho nước đi hiện tại (cố định 60 giây mỗi nước)
      room.turnTimer = Math.max(0, (room.turnTimer ?? 60) - 1);
      if (room.turnTimer === 0) {
        const timeoutSide = room.turn;
        const winner: PieceColor = timeoutSide === 'r' ? 'b' : 'r';
        this.handleTimeout(room, winner, 'Quá thời gian 60s cho một nước đi');
        continue;
      }

      this.broadcastToRoom(room, {
        type: 'CLOCK_TICK',
        redTimer: room.redTimer,
        blackTimer: room.blackTimer,
        turnTimer: room.turnTimer
      });
    }
  }

  private handleTimeout(room: InternalRoom, winner: PieceColor, reasonDetail?: string) {
    room.isGameOver = true;
    room.winner = winner;
    const loserName = winner === 'r' ? 'Đen' : 'Đỏ';
    const winnerName = winner === 'r' ? 'Đỏ' : 'Đen';
    const detail = reasonDetail ? ` (${reasonDetail})` : '';
    room.gameOverReason = `Bên ${loserName} đã hết thời gian${detail}! Bên ${winnerName} thắng cuộc.`;

    this.clearRoomTimers(room);
    this.settleMatchElo(room, winner);

    this.broadcastToRoom(room, {
      type: 'GAME_OVER',
      winner,
      reason: room.gameOverReason,
      redEloDelta: room.redEloDelta,
      blackEloDelta: room.blackEloDelta
    });
  }

  private settleMatchElo(room: InternalRoom, winner: PieceColor | 'draw') {
    if (!room.isRanked || room.eloSettled) return;
    room.eloSettled = true;

    const redPlayerRef = room.redPlayer;
    const blackPlayerRef = room.blackPlayer;
    const isSameVerifiedUid = Boolean(
      redPlayerRef?.uid &&
      blackPlayerRef?.uid &&
      redPlayerRef.uid === blackPlayerRef.uid
    );
    if (isSameVerifiedUid) {
      room.redEloDelta = 0;
      room.blackEloDelta = 0;
      return;
    }

    const canPersistRanked = Boolean(
      this.firebaseAdmin &&
      redPlayerRef?.uid &&
      blackPlayerRef?.uid
    );

    const variant: GameVariant = room.variant || 'standard';
    const rScore = winner === 'r' ? 1 : winner === 'draw' ? 0.5 : 0;
    const delta = this.calculateEloDelta(room.redElo, room.blackElo, rScore);
    room.redEloDelta = delta;
    room.blackEloDelta = -delta;

    if (room.redPlayer) {
      if (room.redPlayer.uid && !canPersistRanked) {
        room.redEloDelta = 0;
      } else {
        const prevRedElo = clampElo(room.redPlayer.elo);
        room.redPlayer.elo = clampElo(prevRedElo + delta);
        room.redPlayer.rankTier = getRankTier(room.redPlayer.elo).tier;
        if (canPersistRanked) {
          this.updateCachedSocketVerifiedElo(
            room.redPlayer.ws,
            room.redPlayer.uid,
            variant,
            room.redPlayer.elo
          );
        }
        const redKey = room.redPlayer.uid
          ? `uid:${room.redPlayer.uid}`
          : `local:${room.redPlayer.id}`;
        this.updatePlayerLeaderboard(
          redKey,
          room.redPlayer.name,
          winner === 'r',
          winner === 'draw',
          delta,
          variant,
          prevRedElo
        );
      }
    }
    if (room.blackPlayer) {
      if (room.blackPlayer.uid && !canPersistRanked) {
        room.blackEloDelta = 0;
      } else {
        const prevBlackElo = clampElo(room.blackPlayer.elo);
        room.blackPlayer.elo = clampElo(prevBlackElo - delta);
        room.blackPlayer.rankTier = getRankTier(room.blackPlayer.elo).tier;
        if (canPersistRanked) {
          this.updateCachedSocketVerifiedElo(
            room.blackPlayer.ws,
            room.blackPlayer.uid,
            variant,
            room.blackPlayer.elo
          );
        }
        const blackKey = room.blackPlayer.uid
          ? `uid:${room.blackPlayer.uid}`
          : `local:${room.blackPlayer.id}`;
        this.updatePlayerLeaderboard(
          blackKey,
          room.blackPlayer.name,
          winner === 'b',
          winner === 'draw',
          -delta,
          variant,
          prevBlackElo
        );
      }
    }

    if (
      !canPersistRanked ||
      !this.firebaseAdmin ||
      !redPlayerRef?.uid ||
      !blackPlayerRef?.uid
    ) {
      return;
    }

    const roomCode = room.roomCode;
    const matchId = `${roomCode}_${room.matchIndex}_${room.matchStartedAt || room.createdAt}`;
    const durationSeconds = Math.max(
      0,
      Math.round((Date.now() - (room.matchStartedAt || room.createdAt)) / 1000)
    );
    const movesCount = room.moveHistory.length;
    const pgn = room.moveHistory
      .map((rec, idx) => `${idx + 1}. ${rec.notation?.vnShort || rec.notation?.vn || ''}`)
      .join(' ')
      .trim()
      .slice(0, 10000);

    const redInput = {
      uid: redPlayerRef.uid,
      name: redPlayerRef.name,
      email: redPlayerRef.email ?? null,
      photoURL: redPlayerRef.photoURL ?? null,
      isAnonymous: Boolean(redPlayerRef.isAnonymous),
      fallbackElo: room.redElo
    };
    const blackInput = {
      uid: blackPlayerRef.uid,
      name: blackPlayerRef.name,
      email: blackPlayerRef.email ?? null,
      photoURL: blackPlayerRef.photoURL ?? null,
      isAnonymous: Boolean(blackPlayerRef.isAnonymous),
      fallbackElo: room.blackElo
    };

    const settledMatchIndex = room.matchIndex;
    const settledRedElo = redPlayerRef.elo;
    const settledBlackElo = blackPlayerRef.elo;
    const adapter = this.firebaseAdmin;
    const writePromise = (async () => {
      try {
        const persisted = await adapter.persistRankedMatch({
          matchId,
          roomCode,
          variant,
          winner,
          movesCount,
          durationSeconds,
          pgn: pgn || undefined,
          red: redInput,
          black: blackInput,
          playedAt: new Date().toISOString()
        });
        if (persisted) {
          this.verifiedUidElo.delete(redInput.uid);
          this.verifiedUidElo.delete(blackInput.uid);
          if (redPlayerRef.ws && this.wsToAuth.get(redPlayerRef.ws)?.uid === redInput.uid) {
            if (this.httpSockets.has(redPlayerRef.ws)) {
              this.wsToVerifiedElo.delete(redPlayerRef.ws);
            } else if (room.matchIndex === settledMatchIndex) {
              this.updateCachedSocketVerifiedElo(
                redPlayerRef.ws,
                redInput.uid,
                variant,
                settledRedElo
              );
            }
          }
          if (blackPlayerRef.ws && this.wsToAuth.get(blackPlayerRef.ws)?.uid === blackInput.uid) {
            if (this.httpSockets.has(blackPlayerRef.ws)) {
              this.wsToVerifiedElo.delete(blackPlayerRef.ws);
            } else if (room.matchIndex === settledMatchIndex) {
              this.updateCachedSocketVerifiedElo(
                blackPlayerRef.ws,
                blackInput.uid,
                variant,
                settledBlackElo
              );
            }
          }
          const notifyMsg: ServerMessage = {
            type: 'ELO_PERSISTED',
            roomCode,
            matchId
          };
          if (
            redPlayerRef.ws &&
            redPlayerRef.connected &&
            this.wsToAuth.get(redPlayerRef.ws)?.uid === redInput.uid
          ) {
            safeSend(redPlayerRef.ws, notifyMsg);
          }
          if (
            blackPlayerRef.ws &&
            blackPlayerRef.connected &&
            this.wsToAuth.get(blackPlayerRef.ws)?.uid === blackInput.uid
          ) {
            safeSend(blackPlayerRef.ws, notifyMsg);
          }
        }
      } catch {
        console.warn('[RoomManager] Failed to persist ranked match Elo.');
      }
    })();

    this.pendingWrites.add(writePromise);
    void writePromise.finally(() => {
      this.pendingWrites.delete(writePromise);
    });
  }

  private generateRoomCode(): string | null {
    for (let attempt = 0; attempt < ROOM_CODE_MAX_ATTEMPTS; attempt++) {
      const code = generateRoomCodeCandidate(6);
      if (!this.rooms.has(code)) {
        return code;
      }
    }
    return null;
  }

  private generateToken(): string {
    return generateSecureToken();
  }

  private pushRoomChat(room: InternalRoom, msg: ChatMessage): void {
    room.chatMessages.push(msg);
    if (room.chatMessages.length > MAX_CHAT_MESSAGES) {
      room.chatMessages.splice(0, room.chatMessages.length - MAX_CHAT_MESSAGES);
    }
  }

  private getRawDataByteLength(data: RawData): number {
    if (typeof data === 'string') {
      return Buffer.byteLength(data, 'utf8');
    }
    if (Buffer.isBuffer(data)) {
      return data.byteLength;
    }
    if (Array.isArray(data)) {
      let total = 0;
      for (const buf of data) {
        total += buf.byteLength;
      }
      return total;
    }
    return data.byteLength;
  }

  private rawDataToUtf8String(data: RawData): string {
    if (typeof data === 'string') return data;
    if (Buffer.isBuffer(data)) return data.toString('utf8');
    if (Array.isArray(data)) return Buffer.concat(data).toString('utf8');
    return Buffer.from(data).toString('utf8');
  }

  public getPublicRooms(): PublicRoomSummary[] {
    const summaries: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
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
        timeLimit: room.timeLimit || 900,
        moveTimeLimit: room.moveTimeLimit || 60,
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

  public handleConnection(ws: WebSocket, clientIp?: string) {
    const wsClientKey = `ws:${++this.wsClientSeq}`;
    this.wsToClientKey.set(ws, wsClientKey);

    ws.on('message', (data: RawData) => {
      // 1. Giới hạn kích thước gói tin theo byte UTF-8 (Payload Cap: max 8KB chống tràn buffer)
      if (this.getRawDataByteLength(data) > MAX_WS_PAYLOAD_BYTES) {
        safeSend(ws, { type: 'ERROR', message: 'Kích thước gói tin vượt quá giới hạn 8KB.' });
        return;
      }

      // 2. Chống spam / rate-limiting dùng chung per-client (20/s) và per-IP (60/s)
      const rl = this.rateLimiter.consume(wsClientKey, clientIp, 1);
      if (!rl.allowed) {
        safeSend(ws, { type: 'ERROR', message: 'Thao tác quá nhanh, vui lòng chờ trong giây lát.' });
        return;
      }

      // 3. Kiểm tra cấu trúc JSON hợp lệ và xác thực schema chặt chẽ
      let raw: unknown;
      try {
        const dataStr = this.rawDataToUtf8String(data);
        raw = JSON.parse(dataStr);
      } catch {
        safeSend(ws, { type: 'ERROR', message: 'Định dạng JSON không hợp lệ.' });
        return;
      }

      const validated = validateClientMessage(raw);
      if (!validated.ok) {
        safeSend(ws, { type: 'ERROR', message: validated.error });
        return;
      }
      this.handleMessage(ws, validated.message);
    });

    const cleanupClientKey = () => {
      const key = this.wsToClientKey.get(ws);
      if (key) {
        this.wsToClientKey.delete(ws);
        // Only delete the per-socket client key; preserve IP bucket against rapid reconnect bypass
        this.rateLimiter.deleteClient(key);
      }
    };

    ws.on('close', () => {
      cleanupClientKey();
      this.clearSocketAuth(ws);
      this.wsAuthSeq.delete(ws);
      this.handleDisconnect(ws);
    });

    ws.on('error', (err) => {
      cleanupClientKey();
      this.clearSocketAuth(ws);
      console.error('WS Error:', err);
    });
  }

  public checkHttpRateLimit(
    clientId: string,
    clientIp?: string,
    messageCount: number = 1,
    now: number = Date.now()
  ): RateLimitResult {
    const cost = Math.max(1, Number.isFinite(messageCount) ? Math.floor(messageCount) : 1);
    return this.rateLimiter.consume(`http:${clientId}`, clientIp, cost, now);
  }

  public handleHttpPoll(
    clientId: string,
    messages: ClientMessage[],
    clientIp?: string,
    options?: { skipRateLimit?: boolean }
  ): ServerMessage[] {
    if (!isValidClientId(clientId)) {
      return [{ type: 'ERROR', message: 'Mã phiên clientId không hợp lệ.' }];
    }

    if (!Array.isArray(messages) || messages.length > MAX_HTTP_BATCH_SIZE) {
      return [{ type: 'ERROR', message: 'Số lượng gói tin vượt quá giới hạn cho phép.' }];
    }

    for (const item of messages) {
      if (
        !item ||
        typeof item !== 'object' ||
        Array.isArray(item) ||
        typeof (item as { type?: unknown }).type !== 'string'
      ) {
        return [{ type: 'ERROR', message: 'Định dạng gói tin không hợp lệ.' }];
      }
    }

    if (!options?.skipRateLimit) {
      const rl = this.checkHttpRateLimit(clientId, clientIp, messages.length);
      if (!rl.allowed) {
        return [{ type: 'ERROR', message: 'Thao tác quá nhanh, vui lòng chờ trong giây lát.' }];
      }
    }

    const now = Date.now();
    let client = this.httpClients.get(clientId);
    if (!client) {
      while (this.httpClients.size >= MAX_HTTP_CLIENTS) {
        const oldest = this.httpClients.entries().next().value;
        if (!oldest) break;
        const [oldestId, oldestClient] = oldest;
        this.httpClients.delete(oldestId);
        this.httpClientAuth.delete(oldestId);
        this.wsToAuth.delete(oldestClient.socket);
        this.wsToVerifiedElo.delete(oldestClient.socket);
        this.rateLimiter.deleteClient(`http:${oldestId}`);
        this.handleDisconnect(oldestClient.socket);
      }

      const outbox: ServerMessage[] = [];
      const socket: ClientSocket = {
        send: (data: string) => {
          try {
            const parsed = JSON.parse(data) as ServerMessage;
            outbox.push(parsed);
            if (outbox.length > 100) outbox.shift();
          } catch {
            // ignore malformed internal serialization
          }
        }
      };
      this.httpSockets.add(socket);
      this.httpSocketToClientId.set(socket, clientId);
      client = { socket, outbox, lastSeen: now };
      this.httpClients.set(clientId, client);
    } else {
      client.lastSeen = now;
      // Refresh Map insertion order so entries stay ordered by LRU lastSeen
      this.httpClients.delete(clientId);
      this.httpClients.set(clientId, client);
    }

    const boundAuth = this.httpClientAuth.get(clientId);
    const currentSessionRoomCode = this.wsToSession.get(client.socket)?.roomCode;
    const hasRoomExit = messages.some((m) => {
      if (!m || typeof m !== 'object' || Array.isArray(m)) return false;
      const rec = m as { type?: unknown; roomCode?: unknown };
      if (rec.type === 'ROOM_LEAVE' || rec.type === 'ROOM_CREATE') return true;
      if (rec.type === 'ROOM_JOIN' && currentSessionRoomCode) {
        const targetCode =
          typeof rec.roomCode === 'string' ? rec.roomCode.trim().toUpperCase() : '';
        return targetCode.length > 0 && targetCode !== currentSessionRoomCode;
      }
      return false;
    });
    if (boundAuth) {
      const prevUid = this.wsToAuth.get(client.socket)?.uid;
      if (prevUid !== boundAuth.uid) {
        this.wsToVerifiedElo.delete(client.socket);
      }
      this.wsToAuth.set(client.socket, boundAuth);
      const cachedElos = this.verifiedUidElo.get(boundAuth.uid);
      if (cachedElos) {
        this.wsToVerifiedElo.set(client.socket, { ...cachedElos });
      }
      if (!hasRoomExit) {
        this.attachAuthToSeatedPlayer(client.socket, boundAuth);
      }
    } else {
      this.wsToAuth.delete(client.socket);
      this.wsToVerifiedElo.delete(client.socket);
    }

    for (const rawMsg of messages) {
      const validated = validateClientMessage(rawMsg);
      if (!validated.ok) {
        safeSend(client.socket, { type: 'ERROR', message: validated.error });
        continue;
      }
      this.handleMessage(client.socket, validated.message);
      if (validated.message.type === 'ROOM_LEAVE') {
        this.pruneHttpRoomScopedOutbox(client.socket);
      }
    }

    const drained = [...client.outbox];
    client.outbox.length = 0;
    return drained;
  }

  private handleMessage(ws: ClientSocket, msg: ClientMessage) {
    switch (msg.type) {
      case 'AUTH_IDENTIFY': {
        if (this.httpSockets.has(ws)) {
          if (msg.idToken === null) {
            const cid = this.httpSocketToClientId.get(ws);
            if (cid) this.httpClientAuth.delete(cid);
            this.wsToAuth.delete(ws);
            this.wsToVerifiedElo.delete(ws);
          } else {
            const existing = this.wsToAuth.get(ws);
            if (existing?.uid) {
              safeSend(ws, { type: 'AUTH_OK', uid: existing.uid });
            }
          }
          break;
        }
        void this.startSocketAuth(ws, msg.idToken, true);
        break;
      }

      case 'PING':
        safeSend(ws, { type: 'PONG' });
        break;

      case 'LOBBY_LIST':
        safeSend(ws, {
          type: 'LOBBY_ROOMS',
          rooms: this.getPublicRooms()
        });
        break;

      case 'LEADERBOARD_GET':
        safeSend(ws, {
          type: 'LEADERBOARD_DATA',
          leaderboard: this.getLeaderboard()
        });
        break;

      case 'ROOM_CREATE': {
        if (!this.httpSockets.has(ws) && (msg.idToken || this.pendingAuth.has(ws))) {
          if (this.wsToSession.has(ws)) {
            this.leaveRoom(ws);
          }
          if (msg.idToken) {
            void this.startSocketAuth(ws, msg.idToken, true);
          }
          void this.waitForPendingAuth(ws).then(() => {
            if (typeof ws.readyState === 'number' && ws.readyState !== 1) return;
            this.createRoom(
              ws,
              msg.hostName,
              msg.timeLimit,
              msg.isPublic,
              msg.playerElo,
              msg.variant,
              !!msg.matchmake
            );
          });
        } else {
          this.createRoom(
            ws,
            msg.hostName,
            msg.timeLimit,
            msg.isPublic,
            msg.playerElo,
            msg.variant,
            !!msg.matchmake
          );
        }
        break;
      }

      case 'ROOM_JOIN': {
        const safeRoomCode = typeof msg.roomCode === 'string' ? msg.roomCode.toUpperCase().trim() : '';
        if (!this.httpSockets.has(ws) && (msg.idToken || this.pendingAuth.has(ws))) {
          const prevSession = this.wsToSession.get(ws);
          if (prevSession && prevSession.roomCode !== safeRoomCode && this.rooms.has(safeRoomCode)) {
            this.leaveRoom(ws);
          }
          if (msg.idToken) {
            void this.startSocketAuth(ws, msg.idToken, true);
          }
          void this.waitForPendingAuth(ws).then(() => {
            if (typeof ws.readyState === 'number' && ws.readyState !== 1) return;
            this.joinRoom(
              ws,
              safeRoomCode,
              msg.playerName,
              msg.playerToken,
              !!msg.asSpectator,
              msg.playerElo
            );
          });
        } else {
          this.joinRoom(
            ws,
            safeRoomCode,
            msg.playerName,
            msg.playerToken,
            !!msg.asSpectator,
            msg.playerElo
          );
        }
        break;
      }

      case 'ROOM_LEAVE':
        this.leaveRoom(ws);
        break;

      case 'MOVE_MAKE':
        this.makeMove(ws, msg.move);
        break;

      case 'CHAT_SEND':
        this.handleChat(ws, msg.text, !!msg.isQuick);
        break;

      case 'DRAW_OFFER':
        this.offerDraw(ws);
        break;

      case 'DRAW_RESPOND':
        this.respondDraw(ws, msg.accept);
        break;

      case 'RESIGN':
        this.resign(ws);
        break;

      case 'REMATCH_REQUEST':
        this.requestRematch(ws);
        break;
    }
  }

  private createRoom(
    ws: ClientSocket,
    hostName: string,
    timeLimit: number,
    isPublic: boolean,
    playerElo?: number,
    variant?: GameVariant,
    matchmake = false
  ) {
    const prevSession = this.wsToSession.get(ws);
    if (prevSession) {
      this.leaveRoom(ws);
    }

    const safeHostName = typeof hostName === 'string' ? hostName : '';
    const roomVariant: GameVariant = variant || 'standard';
    const hostElo = this.resolveEffectiveElo(ws, roomVariant, playerElo);
    const verifiedAuth = this.wsToAuth.get(ws);

    // Nếu là tìm trận tự động (matchmake), kiểm tra xem có phòng công khai cùng thể loại đang chờ đối thủ không
    if (matchmake) {
      const candidateRooms: Array<{ room: InternalRoom; eloDiff: number }> = [];
      for (const r of this.rooms.values()) {
        if (!r.isPublic || r.isGameStarted || r.isGameOver) continue;
        if ((r.variant || 'standard') !== roomVariant) continue;
        const waitingPlayer = r.redPlayer || r.blackPlayer;
        if (!waitingPlayer || !waitingPlayer.connected || waitingPlayer.ws === ws) continue;
        if (r.redPlayer && r.blackPlayer) continue;
        candidateRooms.push({
          room: r,
          eloDiff: Math.abs(waitingPlayer.elo - hostElo)
        });
      }
      if (candidateRooms.length > 0) {
        candidateRooms.sort((a, b) => a.eloDiff - b.eloDiff || a.room.createdAt - b.room.createdAt);
        this.joinRoom(ws, candidateRooms[0].room.roomCode, safeHostName, undefined, false, hostElo);
        return;
      }
    }

    if (this.rooms.size >= MAX_ROOMS) {
      safeSend(ws, {
        type: 'ERROR',
        message: 'Hệ thống hiện đã đạt giới hạn số phòng tối đa. Vui lòng thử lại sau!'
      });
      return;
    }

    const roomCode = this.generateRoomCode();
    if (!roomCode) {
      safeSend(ws, {
        type: 'ERROR',
        message: 'Không thể khởi tạo mã phòng lúc này. Vui lòng thử lại!'
      });
      return;
    }

    const token = this.generateToken();
    const playerId = generatePlayerId('p');

    // Luôn chọn quân cờ ngẫu nhiên 50/50 cho các trận đấu online:
    const assignedColor: PieceColor = cryptoRandomBool() ? 'r' : 'b';

    // Cố định tổng thời gian thi đấu là 15 phút (900s) và 60s cho mỗi nước đi
    const MATCH_TOTAL_TIME = 900;
    const MOVE_TIME_LIMIT = 60;

    const hostPlayer: InternalPlayer = {
      id: playerId,
      name: safeHostName.trim() || (assignedColor === 'r' ? 'Kỳ thủ Đỏ' : 'Kỳ thủ Đen'),
      color: assignedColor,
      connected: true,
      isHost: true,
      joinedAt: Date.now(),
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

    let initBoard: (string | null)[][];
    let initHiddenBoard: (string | null)[][] | undefined = undefined;

    if (roomVariant === 'jieqi') {
      const jGame = createInitialJieqiGame();
      initBoard = jGame.board;
      initHiddenBoard = jGame.hiddenBoard;
    } else {
      initBoard = INITIAL_BOARD.map(r => [...r]);
    }

    const room: InternalRoom = {
      roomCode,
      isPublic,
      isRanked: true,
      variant: roomVariant,
      hiddenBoard: initHiddenBoard,
      timeLimit: MATCH_TOTAL_TIME,
      moveTimeLimit: MOVE_TIME_LIMIT,
      hostId: playerId,
      redPlayer: assignedColor === 'r' ? hostPlayer : null,
      blackPlayer: assignedColor === 'b' ? hostPlayer : null,
      spectators: [],
      board: initBoard,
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
      lastTimerTick: Date.now(),
      drawOffer: null,
      rematchRequested: null,
      chatMessages: [
        {
          id: generateChatId('sys'),
          senderName: 'Hệ thống',
          text: `Phòng ${roomCode} đã được khởi tạo (${roomVariant === 'jieqi' ? 'Thể loại: CỜ ÚP (Jieqi)' : 'Thể loại: CỜ TƯỚNG (Sáng)'} · Đấu Xếp Hạng Elo · Bốc thăm quân ngẫu nhiên · Cố định 15 phút, 60s/nước: Bạn cầm ${assignedColor === 'r' ? 'Quân Đỏ' : 'Quân Đen'}). Chúc bạn thi đấu vẻ vang!`,
          isSpectator: false,
          timestamp: Date.now()
        }
      ],
      createdAt: Date.now(),
      matchIndex: 1,
      eloSettled: false,
      redElo: assignedColor === 'r' ? hostElo : 1200,
      blackElo: assignedColor === 'b' ? hostElo : 1200
    };

    this.rooms.set(roomCode, room);
    this.wsToSession.set(ws, { roomCode, token, isSpectator: false });

    safeSend(ws, {
      type: 'ROOM_JOINED',
      roomCode,
      playerToken: token,
      playerColor: assignedColor,
      isSpectator: false,
      roomState: toPublicStateFor(room, assignedColor)
    });
  }

  private joinRoom(
    ws: ClientSocket,
    rawRoomCode: string,
    playerName: string,
    playerToken?: string,
    asSpectator = false,
    playerElo?: number
  ) {
    const roomCode = (typeof rawRoomCode === 'string' ? rawRoomCode : '').trim().toUpperCase();
    const safePlayerName = typeof playerName === 'string' ? playerName : '';
    const room = this.rooms.get(roomCode);
    if (!room) {
      safeSend(ws, {
        type: 'ERROR',
        message: `Không tìm thấy phòng "${roomCode}". Vui lòng kiểm tra lại mã phòng!`
      });
      return;
    }

    const prevSession = this.wsToSession.get(ws);
    if (prevSession && prevSession.roomCode !== roomCode) {
      this.leaveRoom(ws);
    }

    if (asSpectator) {
      if (room.redPlayer?.ws === ws || room.blackPlayer?.ws === ws) {
        safeSend(ws, {
          type: 'ERROR',
          message: 'Bạn đang thi đấu trong phòng này!'
        });
        return;
      }

      const existingSpectator = room.spectators.find(
        (s) => s.ws === ws || (Boolean(playerToken) && s.token === playerToken)
      );
      if (existingSpectator) {
        const prevWs = existingSpectator.ws;
        if (prevWs && prevWs !== ws) {
          this.wsToSession.delete(prevWs);
        }
        existingSpectator.connected = true;
        existingSpectator.ws = ws;
        this.wsToSession.set(ws, {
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

      const spectatorToken = this.generateToken();
      const specId = generatePlayerId('spec');
      const specPlayer: InternalPlayer = {
        id: specId,
        name: safePlayerName.trim() || `Khán giả ${room.spectators.length + 1}`,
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
      this.wsToSession.set(ws, { roomCode, token: spectatorToken, isSpectator: true });

      const welcomeMsg: ChatMessage = {
        id: generateChatId('msg'),
        senderName: 'Hệ thống',
        text: `${specPlayer.name} vừa vào xem trận đấu.`,
        isSpectator: true,
        timestamp: Date.now()
      };
      this.pushRoomChat(room, welcomeMsg);

      safeSend(ws, {
        type: 'ROOM_JOINED',
        roomCode,
        playerToken: spectatorToken,
        playerColor: 'r',
        isSpectator: true,
        roomState: toPublicStateFor(room, null)
      });

      this.broadcastToRoom(room, {
        type: 'CHAT_BROADCAST',
        message: welcomeMsg
      });

      this.broadcastRoomState(room);
      return;
    }

    const verifiedAuth = this.wsToAuth.get(ws);

    if (playerToken) {
      if (room.redPlayer && room.redPlayer.token === playerToken) {
        const existingSpecIdx = room.spectators.findIndex(s => s.ws === ws);
        if (existingSpecIdx !== -1) {
          room.spectators.splice(existingSpecIdx, 1);
        }
        if (room.redPlayer.disconnectTimeout) {
          clearTimeout(room.redPlayer.disconnectTimeout);
          room.redPlayer.disconnectTimeout = undefined;
        }
        const prevWs = room.redPlayer.ws;
        if (prevWs && prevWs !== ws) {
          this.wsToSession.delete(prevWs);
        }
        room.redPlayer.connected = true;
        room.redPlayer.ws = ws;
        this.wsToSession.set(ws, { roomCode, token: playerToken, isSpectator: false });
        const eloReconciled = verifiedAuth
          ? this.attachAuthToSeatedPlayer(ws, verifiedAuth, { broadcast: false })
          : false;

        safeSend(ws, {
          type: 'ROOM_JOINED',
          roomCode,
          playerToken,
          playerColor: 'r',
          isSpectator: false,
          roomState: toPublicStateFor(room, 'r')
        });
        if (existingSpecIdx !== -1 || eloReconciled) {
          this.broadcastRoomState(room);
        }
        this.broadcastOpponentPresence(room, 'r', true);
        return;
      }

      if (room.blackPlayer && room.blackPlayer.token === playerToken) {
        const existingSpecIdx = room.spectators.findIndex(s => s.ws === ws);
        if (existingSpecIdx !== -1) {
          room.spectators.splice(existingSpecIdx, 1);
        }
        if (room.blackPlayer.disconnectTimeout) {
          clearTimeout(room.blackPlayer.disconnectTimeout);
          room.blackPlayer.disconnectTimeout = undefined;
        }
        const prevWs = room.blackPlayer.ws;
        if (prevWs && prevWs !== ws) {
          this.wsToSession.delete(prevWs);
        }
        room.blackPlayer.connected = true;
        room.blackPlayer.ws = ws;
        this.wsToSession.set(ws, { roomCode, token: playerToken, isSpectator: false });
        const eloReconciled = verifiedAuth
          ? this.attachAuthToSeatedPlayer(ws, verifiedAuth, { broadcast: false })
          : false;

        safeSend(ws, {
          type: 'ROOM_JOINED',
          roomCode,
          playerToken,
          playerColor: 'b',
          isSpectator: false,
          roomState: toPublicStateFor(room, 'b')
        });
        if (existingSpecIdx !== -1 || eloReconciled) {
          this.broadcastRoomState(room);
        }
        this.broadcastOpponentPresence(room, 'b', true);
        return;
      }
    }

    if (room.redPlayer?.ws === ws || room.blackPlayer?.ws === ws) {
      safeSend(ws, {
        type: 'ERROR',
        message: 'Bạn đang thi đấu trong phòng này!'
      });
      return;
    }

    if (room.redPlayer && room.blackPlayer) {
      safeSend(ws, {
        type: 'ERROR',
        message: 'Bàn cờ này đã đủ 2 kỳ thủ thi đấu. Bạn có thể chọn "Vào xem trận"!'
      });
      return;
    }

    const existingSpecIdx = room.spectators.findIndex(s => s.ws === ws);
    if (existingSpecIdx !== -1) {
      room.spectators.splice(existingSpecIdx, 1);
    }

    // Phân định quân cờ ngẫu nhiên: Vị trí còn trống đối xứng với chủ phòng
    const assignedColor: PieceColor = room.redPlayer ? 'b' : 'r';
    const token = this.generateToken();
    const playerId = generatePlayerId('p');
    const roomVariant: GameVariant = room.variant || 'standard';
    const guestElo = this.resolveEffectiveElo(ws, roomVariant, playerElo);

    const newPlayer: InternalPlayer = {
      id: playerId,
      name: safePlayerName.trim() || (assignedColor === 'r' ? 'Kỳ thủ Đỏ' : 'Kỳ thủ Đen'),
      color: assignedColor,
      connected: true,
      isHost: false,
      joinedAt: Date.now(),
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

    // Đảm bảo thời gian thi đấu luôn cố định 15 phút tổng và 60s cho mỗi nước đi
    const now = Date.now();
    room.timeLimit = 900;
    room.moveTimeLimit = 60;
    room.redTimer = 900;
    room.blackTimer = 900;
    room.turnTimer = 60;
    room.isRanked = true;
    room.isGameStarted = true;
    room.matchStartedAt = now;
    room.eloSettled = false;
    room.lastTimerTick = now;

    this.wsToSession.set(ws, { roomCode, token, isSpectator: false });

    safeSend(ws, {
      type: 'ROOM_JOINED',
      roomCode,
      playerToken: token,
      playerColor: assignedColor,
      isSpectator: false,
      roomState: toPublicStateFor(room, assignedColor)
    });

    const startMsg: ChatMessage = {
      id: generateChatId('msg'),
      senderName: 'Hệ thống',
      text: `🎲 Bốc thăm quân ngẫu nhiên: ${room.redPlayer?.name} (${room.redPlayer?.elo} Elo) cầm [Quân Đỏ (Tiên)], ${room.blackPlayer?.name} (${room.blackPlayer?.elo} Elo) cầm [Quân Đen]. Trận đấu tính điểm Elo chính thức bắt đầu (Thời gian: 15 phút/bên · 60s/nước)!`,
      isSpectator: false,
      timestamp: Date.now()
    };
    this.pushRoomChat(room, startMsg);

    this.broadcastRoomState(room);
    this.broadcastToRoom(room, {
      type: 'CHAT_BROADCAST',
      message: startMsg
    });
  }

  private handleChat(ws: ClientSocket, text: string, isQuick: boolean) {
    if (typeof text !== 'string') return;
    const session = this.wsToSession.get(ws);
    if (!session) return;
    const room = this.rooms.get(session.roomCode);
    if (!room) return;

    const trimmed = text.trim();
    if (!trimmed) return;

    let senderName = 'Khán giả';
    let senderColor: PieceColor | undefined = undefined;
    let isSpectator = true;

    if (room.redPlayer && room.redPlayer.token === session.token) {
      senderName = room.redPlayer.name;
      senderColor = 'r';
      isSpectator = false;
    } else if (room.blackPlayer && room.blackPlayer.token === session.token) {
      senderName = room.blackPlayer.name;
      senderColor = 'b';
      isSpectator = false;
    } else {
      const spec = room.spectators.find(s => s.token === session.token);
      if (spec) senderName = spec.name;
    }

    const chatMsg: ChatMessage = {
      id: generateChatId('chat'),
      senderName,
      senderColor,
      text: trimmed.slice(0, 160),
      isSpectator,
      timestamp: Date.now(),
      isQuick
    };

    this.pushRoomChat(room, chatMsg);

    this.broadcastToRoom(room, {
      type: 'CHAT_BROADCAST',
      message: chatMsg
    });
  }

  private makeMove(ws: ClientSocket, move: Move) {
    const session = this.wsToSession.get(ws);
    if (!session || session.isSpectator) return;
    const room = this.rooms.get(session.roomCode);
    if (!room || !room.isGameStarted || room.isGameOver) return;

    const player = this.getPlayerByToken(room, session.token);
    if (!player || player.color !== room.turn) {
      safeSend(ws, { type: 'ERROR', message: 'Chưa tới lượt đi của bạn!' });
      return;
    }

    if (
      !move ||
      typeof move !== 'object' ||
      !Number.isInteger(move.fromR) ||
      !Number.isInteger(move.fromC) ||
      !Number.isInteger(move.toR) ||
      !Number.isInteger(move.toC) ||
      move.fromR < 0 ||
      move.fromR > 9 ||
      move.toR < 0 ||
      move.toR > 9 ||
      move.fromC < 0 ||
      move.fromC > 8 ||
      move.toC < 0 ||
      move.toC > 8
    ) {
      safeSend(ws, { type: 'ERROR', message: 'Tọa độ nước đi không hợp lệ!' });
      return;
    }

    const cleanMove: Move = {
      fromR: move.fromR,
      fromC: move.fromC,
      toR: move.toR,
      toC: move.toC
    };

    const movingPiece = room.board[cleanMove.fromR]?.[cleanMove.fromC];
    if (!movingPiece || !movingPiece.startsWith(`${player.color}_`)) {
      safeSend(ws, { type: 'ERROR', message: 'Không thể đi quân của đối thủ!' });
      return;
    }

    const isJieqi = room.variant === 'jieqi';
    let isValid = false;
    if (isJieqi) {
      const legalMoves = getJieqiLegalMoves(room.board, cleanMove.fromR, cleanMove.fromC);
      isValid = legalMoves.some(m => m.toR === cleanMove.toR && m.toC === cleanMove.toC);
    } else {
      const legalMoves = getLegalMoves(room.board, cleanMove.fromR, cleanMove.fromC);
      isValid = legalMoves.some(m => m.toR === cleanMove.toR && m.toC === cleanMove.toC);
    }

    if (!isValid) {
      safeSend(ws, { type: 'ERROR', message: 'Nước đi không hợp lệ!' });
      return;
    }

    const capturedPiece = room.board[cleanMove.toR][cleanMove.toC];
    let nextBoard: (string | null)[][];
    let revealedPiece: string | null = null;
    let capturedActual: string | null = null;

    if (isJieqi && room.hiddenBoard) {
      const res = executeJieqiMove(room.board, room.hiddenBoard, cleanMove);
      nextBoard = res.newBoard;
      room.hiddenBoard = res.newHiddenBoard;
      revealedPiece = res.revealedPiece;
      capturedActual = res.capturedActual;
    } else {
      nextBoard = room.board.map(r => [...r]);
      nextBoard[cleanMove.toR][cleanMove.toC] = movingPiece;
      nextBoard[cleanMove.fromR][cleanMove.fromC] = null;
      capturedActual = capturedPiece;
    }

    const notation = isJieqi
      ? formatJieqiNotation(room.board, cleanMove, revealedPiece)
      : formatNotation(room.board, cleanMove);

    room.board = nextBoard;
    room.lastMove = cleanMove;

    const nextTurn: PieceColor = room.turn === 'r' ? 'b' : 'r';
    room.turn = nextTurn;
    const inCheck = isJieqi
      ? isJieqiKingInCheck(nextBoard, nextTurn)
      : isKingInCheck(nextBoard, nextTurn);
    room.inCheck = inCheck;
    room.drawOffer = null;

    const moveNotation = { ...notation, isCheck: inCheck };
    const moveRecord: MoveRecord = {
      move: cleanMove,
      piece: movingPiece,
      captured: capturedPiece,
      revealedPiece,
      capturedActual,
      notation: moveNotation
    };
    room.moveHistory.push(moveRecord);

    // Kiểm tra luật trường chiếu (Perpetual Check):
    if (inCheck) {
      const historyBeforeThis = room.moveHistory.slice(0, room.moveHistory.length - 1);
      const consecutiveChecks = countConsecutiveChecksSamePieceAndPos(
        historyBeforeThis,
        cleanMove,
        movingPiece,
        true,
        player.color
      );

      if (consecutiveChecks > 3) {
        room.isGameOver = true;
        room.winner = 'draw';
        const sideName = player.color === 'r' ? 'Đỏ' : 'Đen';
        room.gameOverReason = `Hòa cờ (Trường chiếu)! Bên ${sideName} đã chiếu quá 3 lần liên tiếp tại cùng một vị trí bằng một quân cờ (${consecutiveChecks} lần).`;
        this.clearRoomTimers(room);
        this.settleMatchElo(room, 'draw');
      } else if (consecutiveChecks === 3) {
        const sideName = player.color === 'r' ? 'Đỏ' : 'Đen';
        const warnMsg: ChatMessage = {
          id: generateChatId('sys'),
          senderName: 'Hệ Thống',
          senderColor: undefined,
          text: `⚠️ Cảnh báo trường chiếu: Bên ${sideName} đã chiếu lần thứ 3 tại vị trí này! Chiếu quá 3 lần sẽ bị tính Hòa.`,
          isSpectator: false,
          timestamp: Date.now()
        };
        this.pushRoomChat(room, warnMsg);
        this.broadcastToRoom(room, {
          type: 'CHAT_BROADCAST',
          message: warnMsg
        });
      }
    }

    const nextLegalMoves = isJieqi
      ? getAllJieqiLegalMoves(nextBoard, nextTurn)
      : getAllLegalMoves(nextBoard, nextTurn);
    if (nextLegalMoves.length === 0 && !room.isGameOver) {
      room.isGameOver = true;
      room.winner = player.color;
      const winnerName = player.color === 'r' ? 'Đỏ' : 'Đen';
      room.gameOverReason = inCheck
        ? `Chiếu bí! Bên ${winnerName} đã giành chiến thắng.`
        : `Khốn bí (Hết nước đi)! Bên ${winnerName} đã giành chiến thắng.`;
      this.clearRoomTimers(room);
      this.settleMatchElo(room, room.winner);
    }

    // Đổi lượt đi: Đặt lại đồng hồ đếm ngược 60s cho người đi tiếp theo
    room.turnTimer = room.moveTimeLimit || 60;

    this.broadcastPerRecipient(room, (viewerColor) => {
      const redacted = redactMoveRecordFor(moveRecord, viewerColor, isJieqi);
      return {
        type: 'MOVE_BROADCAST',
        move: cleanMove,
        notation: moveNotation,
        board: room.board.map((row) => [...row]),
        turn: room.turn,
        inCheck: room.inCheck,
        redTimer: room.redTimer,
        blackTimer: room.blackTimer,
        turnTimer: room.turnTimer,
        lastMoveRecord: redacted,
        moveCount: room.moveHistory.length,
        byColor: player.color,
        capturedPiece,
        revealedPiece,
        capturedActualPiece: redacted.capturedActual ?? null
      };
    });

    if (room.isGameOver) {
      this.broadcastToRoom(room, {
        type: 'GAME_OVER',
        winner: room.winner!,
        reason: room.gameOverReason!,
        redEloDelta: room.redEloDelta,
        blackEloDelta: room.blackEloDelta
      });
    }
  }

  private offerDraw(ws: ClientSocket) {
    const session = this.wsToSession.get(ws);
    if (!session || session.isSpectator) return;
    const room = this.rooms.get(session.roomCode);
    if (!room || !room.isGameStarted || room.isGameOver) return;

    const player = this.getPlayerByToken(room, session.token);
    if (!player) return;

    room.drawOffer = player.color;
    const opponent = player.color === 'r' ? room.blackPlayer : room.redPlayer;
    if (opponent && opponent.ws) {
      safeSend(opponent.ws, {
        type: 'DRAW_OFFERED',
        fromColor: player.color
      });
    }
  }

  private respondDraw(ws: ClientSocket, accept: boolean) {
    const session = this.wsToSession.get(ws);
    if (!session || session.isSpectator) return;
    const room = this.rooms.get(session.roomCode);
    if (!room || !room.isGameStarted || room.isGameOver || !room.drawOffer) return;

    const player = this.getPlayerByToken(room, session.token);
    if (!player || player.color === room.drawOffer) return;

    if (accept) {
      room.isGameOver = true;
      room.winner = 'draw';
      room.gameOverReason = 'Hai bên đã đồng ý hòa cờ!';
      this.clearRoomTimers(room);
      this.settleMatchElo(room, 'draw');

      this.broadcastToRoom(room, {
        type: 'GAME_OVER',
        winner: 'draw',
        reason: room.gameOverReason,
        redEloDelta: room.redEloDelta,
        blackEloDelta: room.blackEloDelta
      });
    } else {
      room.drawOffer = null;
      const proponent = player.color === 'r' ? room.blackPlayer : room.redPlayer;
      if (proponent && proponent.ws) {
        safeSend(proponent.ws, { type: 'DRAW_DECLINED' });
      }
    }
  }

  private resign(ws: ClientSocket) {
    const session = this.wsToSession.get(ws);
    if (!session || session.isSpectator) return;
    const room = this.rooms.get(session.roomCode);
    if (!room || !room.isGameStarted || room.isGameOver) return;

    const player = this.getPlayerByToken(room, session.token);
    if (!player) return;

    const winner: PieceColor = player.color === 'r' ? 'b' : 'r';
    room.isGameOver = true;
    room.winner = winner;
    const resigningName = player.color === 'r' ? 'Đỏ' : 'Đen';
    const winnerName = winner === 'r' ? 'Đỏ' : 'Đen';
    room.gameOverReason = `Bên ${resigningName} đã xin đầu hàng. Bên ${winnerName} thắng cuộc!`;
    this.clearRoomTimers(room);
    this.settleMatchElo(room, winner);

    this.broadcastToRoom(room, {
      type: 'GAME_OVER',
      winner,
      reason: room.gameOverReason,
      redEloDelta: room.redEloDelta,
      blackEloDelta: room.blackEloDelta
    });
  }

  private requestRematch(ws: ClientSocket) {
    const session = this.wsToSession.get(ws);
    if (!session || session.isSpectator) return;
    const room = this.rooms.get(session.roomCode);
    if (!room || !room.isGameOver) return;

    const player = this.getPlayerByToken(room, session.token);
    if (!player) return;

    const opponent = player.color === 'r' ? room.blackPlayer : room.redPlayer;
    if (!opponent || !opponent.connected) {
      safeSend(ws, {
        type: 'ERROR',
        message: 'Đối thủ đã rời khỏi phòng, không thể đấu lại. Hãy tạo phòng mới hoặc tìm đối thủ khác!'
      });
      return;
    }

    if (!room.rematchRequested) {
      room.rematchRequested = player.color;
      this.broadcastRoomState(room);
    } else if (room.rematchRequested !== player.color) {
      const oldRed = room.redPlayer;
      const oldBlack = room.blackPlayer;

      if (oldRed && oldBlack) {
        const variant: GameVariant = room.variant || 'standard';
        const reconcileRematchPlayerElo = (p: InternalPlayer) => {
          if (p.uid && p.ws && this.wsToAuth.get(p.ws)?.uid === p.uid) {
            const verifiedElo = this.wsToVerifiedElo.get(p.ws)?.[variant];
            if (verifiedElo !== undefined) {
              const clamped = clampElo(verifiedElo);
              if (p.elo !== clamped) {
                p.elo = clamped;
                p.rankTier = getRankTier(clamped).tier;
              }
            }
          }
        };
        reconcileRematchPlayerElo(oldRed);
        reconcileRematchPlayerElo(oldBlack);

        oldRed.color = 'b';
        oldBlack.color = 'r';
        room.redPlayer = oldBlack;
        room.blackPlayer = oldRed;
        room.redElo = clampElo(room.redPlayer.elo);
        room.blackElo = clampElo(room.blackPlayer.elo);
      }

      if (room.variant === 'jieqi') {
        const jieqiInit = createInitialJieqiGame();
        room.board = jieqiInit.board;
        room.hiddenBoard = jieqiInit.hiddenBoard;
      } else {
        room.board = INITIAL_BOARD.map(r => [...r]);
        room.hiddenBoard = undefined;
      }
      const now = Date.now();
      room.turn = 'r';
      room.moveHistory = [];
      room.lastMove = null;
      room.inCheck = false;
      room.isRanked = true;
      room.isGameStarted = true;
      room.isGameOver = false;
      room.winner = null;
      room.gameOverReason = null;
      room.timeLimit = 900;
      room.moveTimeLimit = 60;
      room.redTimer = 900;
      room.blackTimer = 900;
      room.turnTimer = 60;
      room.drawOffer = null;
      room.rematchRequested = null;
      room.redEloDelta = undefined;
      room.blackEloDelta = undefined;
      room.matchIndex += 1;
      room.matchStartedAt = now;
      room.eloSettled = false;
      room.lastTimerTick = now;

      const rematchMsg: ChatMessage = {
        id: generateChatId('msg'),
        senderName: 'Hệ thống',
        text: `🎲 Ván tái đấu Xếp Hạng Elo bắt đầu! Đổi quân cờ: ${room.redPlayer?.name} cầm [Quân Đỏ (Tiên)], ${room.blackPlayer?.name} cầm [Quân Đen]. Tổng thời gian: 15 phút, 60s/nước!`,
        isSpectator: false,
        timestamp: Date.now()
      };
      this.pushRoomChat(room, rematchMsg);

      this.broadcastRoomState(room);
      this.broadcastToRoom(room, {
        type: 'CHAT_BROADCAST',
        message: rematchMsg
      });

      // Gửi ROOM_JOINED cập nhật màu quân mới chuẩn xác cho từng người chơi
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
  }

  private deleteRoom(
    roomCode: string,
    notifySpectatorsReason?: string,
    excludeWs?: ClientSocket
  ): void {
    const room = this.rooms.get(roomCode);
    if (!room) return;

    this.clearRoomTimers(room);

    if (room.redPlayer?.ws && this.wsToSession.get(room.redPlayer.ws)?.roomCode === roomCode) {
      this.wsToSession.delete(room.redPlayer.ws);
    }
    if (room.blackPlayer?.ws && this.wsToSession.get(room.blackPlayer.ws)?.roomCode === roomCode) {
      this.wsToSession.delete(room.blackPlayer.ws);
    }

    for (const spec of room.spectators) {
      if (!spec.ws) continue;
      if (this.wsToSession.get(spec.ws)?.roomCode === roomCode) {
        this.wsToSession.delete(spec.ws);
      }
      if (notifySpectatorsReason && spec.connected && spec.ws !== excludeWs) {
        safeSend(spec.ws, { type: 'ERROR', message: notifySpectatorsReason });
        safeSend(spec.ws, { type: 'ROOM_LEFT', reason: notifySpectatorsReason });
      }
    }

    if (excludeWs && this.wsToSession.get(excludeWs)?.roomCode === roomCode) {
      this.wsToSession.delete(excludeWs);
    }

    room.spectators = [];
    this.rooms.delete(roomCode);
  }

  private handleDisconnect(ws: ClientSocket) {
    const session = this.wsToSession.get(ws);
    if (!session) return;
    this.wsToSession.delete(ws);

    const room = this.rooms.get(session.roomCode);
    if (!room) return;

    if (session.isSpectator) {
      const beforeCount = room.spectators.length;
      room.spectators = room.spectators.filter(
        (s) => !(s.token === session.token && s.ws === ws)
      );
      if (room.spectators.length !== beforeCount) {
        this.broadcastRoomState(room);
      }
      return;
    }

    const player = this.getPlayerByToken(room, session.token);
    if (!player) return;
    if (player.ws !== ws) return;

    player.connected = false;
    player.ws = null;

    if (!room.isGameStarted && !room.redPlayer?.connected && !room.blackPlayer?.connected) {
      this.deleteRoom(room.roomCode, 'Chủ phòng đã ngắt kết nối, phòng chờ đã đóng.');
      return;
    }

    this.broadcastOpponentPresence(room, player.color, false, 45);

    if (player.disconnectTimeout) {
      clearTimeout(player.disconnectTimeout);
      player.disconnectTimeout = undefined;
    }

    player.disconnectTimeout = setTimeout(() => {
      player.disconnectTimeout = undefined;
      if (this.rooms.get(room.roomCode) !== room) return;

      if (!player.connected && room.isGameStarted && !room.isGameOver) {
        const winner: PieceColor = player.color === 'r' ? 'b' : 'r';
        room.isGameOver = true;
        room.winner = winner;
        const colorName = player.color === 'r' ? 'Đỏ' : 'Đen';
        const winName = winner === 'r' ? 'Đỏ' : 'Đen';
        room.gameOverReason = `Bên ${colorName} mất kết nối quá thời gian quy định (45s). Bên ${winName} thắng cuộc!`;
        this.clearRoomTimers(room);
        this.settleMatchElo(room, winner);

        this.broadcastToRoom(room, {
          type: 'GAME_OVER',
          winner,
          reason: room.gameOverReason,
          redEloDelta: room.redEloDelta,
          blackEloDelta: room.blackEloDelta
        });
      }

      if (!room.redPlayer?.connected && !room.blackPlayer?.connected) {
        this.deleteRoom(room.roomCode, 'Cả hai kỳ thủ đã rời phòng, phòng đã đóng.');
      }
    }, 45000);
    player.disconnectTimeout.unref?.();
  }

  private pruneHttpRoomScopedOutbox(ws: ClientSocket): void {
    const clientId = this.httpSocketToClientId.get(ws);
    if (!clientId) return;
    const client = this.httpClients.get(clientId);
    if (!client || client.outbox.length === 0) return;
    let writeIdx = 0;
    for (let i = 0; i < client.outbox.length; i++) {
      if (!ROOM_SCOPED_SERVER_MESSAGE_TYPES.has(client.outbox[i].type)) {
        client.outbox[writeIdx++] = client.outbox[i];
      }
    }
    client.outbox.length = writeIdx;
  }

  private leaveRoom(ws: ClientSocket) {
    const session = this.wsToSession.get(ws);
    if (session && !session.isSpectator) {
      const room = this.rooms.get(session.roomCode);
      if (room && !room.isGameStarted) {
        const player = this.getPlayerByToken(room, session.token);
        if (!player || player.ws !== ws) {
          this.wsToSession.delete(ws);
          if (this.httpSockets.has(ws)) {
            this.pruneHttpRoomScopedOutbox(ws);
          }
          return;
        }
        this.deleteRoom(session.roomCode, 'Chủ phòng đã đóng phòng chờ.', ws);
        if (this.httpSockets.has(ws)) {
          this.pruneHttpRoomScopedOutbox(ws);
        }
        return;
      }
    }
    this.handleDisconnect(ws);
    if (session && this.httpSockets.has(ws)) {
      this.pruneHttpRoomScopedOutbox(ws);
    }
  }

  private broadcastOpponentPresence(
    room: InternalRoom,
    disconnectedSide: PieceColor,
    connected: boolean,
    graceSeconds?: number
  ) {
    const recipient = disconnectedSide === 'r' ? room.blackPlayer : room.redPlayer;
    if (recipient && recipient.ws && recipient.connected) {
      safeSend(recipient.ws, {
        type: 'OPPONENT_PRESENCE',
        connected,
        graceSeconds
      });
    }
  }

  private broadcastPerRecipient(
    room: InternalRoom,
    buildMessage: (viewerColor: PieceColor | null) => ServerMessage
  ): void {
    if (room.redPlayer?.ws && room.redPlayer.connected) {
      safeSend(room.redPlayer.ws, buildMessage('r'));
    }
    if (room.blackPlayer?.ws && room.blackPlayer.connected) {
      safeSend(room.blackPlayer.ws, buildMessage('b'));
    }
    let spectatorJson: string | null = null;
    for (const spec of room.spectators) {
      if (spec.ws && spec.connected) {
        if (spectatorJson === null) {
          spectatorJson = JSON.stringify(buildMessage(null));
        }
        safeSend(spec.ws, spectatorJson);
      }
    }
  }

  private broadcastRoomState(room: InternalRoom): void {
    this.broadcastPerRecipient(room, (viewerColor) => ({
      type: 'ROOM_STATE',
      roomState: toPublicStateFor(room, viewerColor)
    }));
  }

  private broadcastToRoom(room: InternalRoom, msg: ServerMessage) {
    const data = JSON.stringify(msg);
    if (room.redPlayer?.ws && room.redPlayer.connected) {
      safeSend(room.redPlayer.ws, data);
    }
    if (room.blackPlayer?.ws && room.blackPlayer.connected) {
      safeSend(room.blackPlayer.ws, data);
    }
    for (const spec of room.spectators) {
      if (spec.ws && spec.connected) {
        safeSend(spec.ws, data);
      }
    }
  }

  private getPlayerByToken(room: InternalRoom, token: string): InternalPlayer | null {
    if (room.redPlayer && room.redPlayer.token === token) return room.redPlayer;
    if (room.blackPlayer && room.blackPlayer.token === token) return room.blackPlayer;
    return null;
  }
}

const globalForRoomManager = globalThis as unknown as {
  __xiangqiRoomManager?: RoomManager;
};

export function getRoomManager(): RoomManager {
  if (!globalForRoomManager.__xiangqiRoomManager) {
    globalForRoomManager.__xiangqiRoomManager = new RoomManager();
  }
  return globalForRoomManager.__xiangqiRoomManager;
}
