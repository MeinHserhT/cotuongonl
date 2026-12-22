import { WebSocket, type RawData } from 'ws';
import type { GameVariant, Move, PieceColor } from '../lib/xiangqi-types';
import { normalizeSafeDisplayName } from '../lib/input-security';
import type {
  ClientMessage,
  LeaderboardEntry,
  PublicRoomSummary,
  ServerMessage
} from '../lib/multiplayer-types';
import {
  type ClientSocket,
  type RateLimitResult,
  MAX_HTTP_BATCH_SIZE,
  MAX_ROOMS,
  MAX_ROOMS_PER_IP,
  MAX_WS_PAYLOAD_BYTES,
  RateLimiter,
  isValidClientId,
  normalizeRemoteIp,
  safeSend,
  validateClientMessage
} from './security';
import { toPublicStateFor } from './room-serialization';
import { LeaderboardStore } from './leaderboard';
import {
  createDefaultFirebaseAdminAdapter,
  type VerifiedFirebaseUser
} from './firebase-admin';
import {
  type InternalRoom,
  type RoomManagerOptions,
  type RoomSession,
  broadcastToRoom,
  clearRoomTimers
} from './room/room-types';
import { RoomAuthManager } from './room/room-auth';
import { HttpClientStore, hasRoomExitInBatch } from './room/http-outbox';
import {
  buildPublicRoomSummaries,
  findMatchmakeRoom,
  generateUniqueRoomCode
} from './room/matchmaker';
import { createPlayerChatMessage, createPlayerReaction, pushRoomChat } from './room/room-chat';
import {
  applyTimeoutGameOver,
  buildClockTickMessage,
  shouldExpireRoom,
  tickActiveRoomClock
} from './room/room-clock';
import { RankedPairRateLimiter, settleRoomMatchElo } from './room/elo-settlement';
import { executeRoomMove } from './room/move-processor';
import {
  buildNewRoom,
  joinRoomAsSpectator,
  joinRoomOpenSeat,
  reconnectSeatedPlayerByToken
} from './room/room-lifecycle';
import {
  handleOfferDraw,
  handleRematchRequest,
  handleResign,
  handleRespondDraw
} from './room/room-actions';
import {
  deleteRoomEntry,
  handleSocketDisconnect,
  handleSocketLeaveRoom
} from './room/room-presence';
import { type AcceptedChallengeMatch, RoomSocialManager } from './room/room-social';
import { logEvent, serializeSafeError } from './logger';

export type { ClientSocket, RoomManagerOptions };

function getRawDataByteLength(data: RawData): number {
  if (typeof data === 'string') return Buffer.byteLength(data, 'utf8');
  if (Buffer.isBuffer(data)) return data.byteLength;
  if (Array.isArray(data)) {
    let total = 0;
    for (const buf of data) total += buf.byteLength;
    return total;
  }
  return data.byteLength;
}

function rawDataToUtf8String(data: RawData): string {
  if (typeof data === 'string') return data;
  if (Buffer.isBuffer(data)) return data.toString('utf8');
  if (Array.isArray(data)) return Buffer.concat(data).toString('utf8');
  return Buffer.from(data).toString('utf8');
}

const RATE_LIMIT_PRUNE_INTERVAL_MS = 15_000;

export class RoomManager {
  private readonly rooms = new Map<string, InternalRoom>();
  private readonly wsToSession = new Map<ClientSocket, RoomSession>();
  private readonly wsToIp = new Map<ClientSocket, string>();
  private wsClientSeq = 0;
  private readonly httpClients = new HttpClientStore();
  private readonly leaderboard = new LeaderboardStore();
  private readonly leaderboardRefreshInFlight = new Set<GameVariant>();
  private readonly friendLookupInFlight = new Map<string, Promise<Set<string> | null>>();
  private readonly social = new RoomSocialManager();
  private readonly rateLimiter = new RateLimiter();
  private readonly rankedPairLimiter = new RankedPairRateLimiter();
  private readonly auth: RoomAuthManager;
  private readonly pendingWrites = new Set<Promise<void>>();
  private tickInterval: NodeJS.Timeout | null = null;
  private lastRateLimitPruneAt = 0;

  constructor(options?: RoomManagerOptions) {
    const firebaseAdmin =
      options?.firebaseAdmin === undefined
        ? createDefaultFirebaseAdminAdapter()
        : options.firebaseAdmin;
    this.auth = new RoomAuthManager(firebaseAdmin);
    if (!options?.disableTicker) {
      this.startClockTicker();
    }
  }

  private normalizeTrackedIp(clientIp?: string): string | undefined {
    if (!clientIp) return undefined;
    const normalized = normalizeRemoteIp(clientIp);
    return normalized !== 'unknown' ? normalized : undefined;
  }

  public getLeaderboard(variant?: GameVariant): LeaderboardEntry[] {
    return this.leaderboard.getLeaderboard(variant);
  }

  public evictUser(uid: string): void {
    const cleanUid = typeof uid === 'string' ? uid.trim() : '';
    if (!cleanUid) return;

    this.leaderboard.removeUser(cleanUid);
    const affected = new Set<ClientSocket>([
      ...this.auth.evictUid(cleanUid),
      ...this.social.evictUser(cleanUid)
    ]);

    for (const ws of affected) {
      this.leaveRoom(ws);
      this.wsToIp.delete(ws);
      if ('close' in ws && typeof ws.close === 'function') {
        try {
          ws.close(1008, 'Account deleted');
        } catch {
          // Ignore already-closed sockets
        }
      }
    }
  }

  public destroy(): void {
    if (this.tickInterval) {
      clearInterval(this.tickInterval);
      this.tickInterval = null;
    }
    for (const room of this.rooms.values()) {
      clearRoomTimers(room);
    }
    this.rateLimiter.clear();
    this.rankedPairLimiter.clear();
    this.lastRateLimitPruneAt = 0;
    this.auth.clear();
    this.social.clear();
    this.leaderboard.clearFirestoreCache();
    this.leaderboardRefreshInFlight.clear();
    this.friendLookupInFlight.clear();
    this.wsToSession.clear();
    this.wsToIp.clear();
    this.httpClients.clear();
  }

  public async flushPendingWrites(): Promise<void> {
    while (this.pendingWrites.size > 0) {
      await Promise.allSettled(Array.from(this.pendingWrites));
    }
  }

  public verifyAuthToken(token: string): Promise<VerifiedFirebaseUser | null> {
    return this.auth.verifyAuthToken(token);
  }

  public bindVerifiedHttpAuth(
    clientId: string,
    verifiedUser: VerifiedFirebaseUser | null,
    options?: { deferSeatAttach?: boolean }
  ): void {
    const existingSocket = this.httpClients.getSocket(clientId);
    this.auth.bindVerifiedHttpAuth(
      clientId,
      existingSocket,
      verifiedUser,
      (ws, verified) => this.attachAuthToSeatedPlayer(ws, verified),
      options
    );
    if (existingSocket) {
      if (verifiedUser?.uid && !verifiedUser.isAnonymous) {
        this.social.registerOnline(existingSocket, verifiedUser.uid);
      } else {
        this.social.unregisterSocket(existingSocket);
      }
    }
  }

  private attachAuthToSeatedPlayer(
    ws: ClientSocket,
    verified: VerifiedFirebaseUser,
    options?: { broadcast?: boolean }
  ): boolean {
    if (verified.uid && !verified.isAnonymous) {
      this.social.registerOnline(ws, verified.uid);
    } else {
      this.social.unregisterSocket(ws);
    }
    return this.auth.attachAuthToSeatedPlayer(
      ws,
      verified,
      this.wsToSession.get(ws),
      this.rooms,
      options
    );
  }

  private startClockTicker(): void {
    this.tickInterval = setInterval(() => {
      this.tickOnce(Date.now());
    }, 1000);
    // Unref so the ticker does not keep the event loop open during shutdown.
    this.tickInterval.unref?.();
  }

  public tickOnce(now: number = Date.now()): void {
    this.httpClients.evictStaleClients(now, (clientId, socket) => {
      this.auth.clearHttpClientAuth(clientId, socket);
      this.social.unregisterSocket(socket);
      this.rateLimiter.deleteClient(`http:${clientId}`);
      this.wsToIp.delete(socket);
      this.handleDisconnect(socket);
    });

    this.social.pruneExpired(now);

    if (now - this.lastRateLimitPruneAt >= RATE_LIMIT_PRUNE_INTERVAL_MS) {
      this.lastRateLimitPruneAt = now;
      this.rateLimiter.prune(now);
      this.rankedPairLimiter.prune(now);
      this.auth.pruneExpiredSocketAuth(Math.floor(now / 1000));
    }

    for (const [roomCode, room] of this.rooms.entries()) {
      if (shouldExpireRoom(room, now)) {
        deleteRoomEntry(
          this.rooms,
          this.wsToSession,
          roomCode,
          'Phòng đã hết thời gian lưu trữ và tự động đóng.'
        );
        continue;
      }

      const tickResult = tickActiveRoomClock(room);
      if (tickResult.status === 'skip') continue;
      if (tickResult.status === 'timeout') {
        this.handleTimeout(room, tickResult.winner, tickResult.reasonDetail);
        continue;
      }

      broadcastToRoom(room, buildClockTickMessage(room));
    }
  }

  private handleTimeout(room: InternalRoom, winner: PieceColor, reasonDetail?: string): void {
    applyTimeoutGameOver(room, winner, reasonDetail);
    this.settleMatchElo(room, winner);
    broadcastToRoom(room, {
      type: 'GAME_OVER',
      winner,
      reason: room.gameOverReason!,
      redEloDelta: room.redEloDelta,
      blackEloDelta: room.blackEloDelta
    });
  }

  private settleMatchElo(
    room: InternalRoom,
    winner: PieceColor | 'draw',
    options?: { isDecisiveBoardResult?: boolean }
  ): void {
    settleRoomMatchElo({
      room,
      winner,
      auth: this.auth,
      leaderboard: this.leaderboard,
      pendingWrites: this.pendingWrites,
      isHttpSocket: (ws) => this.httpClients.isHttpSocket(ws),
      isDecisiveBoardResult: options?.isDecisiveBoardResult,
      pairLimiter: this.rankedPairLimiter
    });
  }

  public getPublicRooms(): PublicRoomSummary[] {
    return buildPublicRoomSummaries(this.rooms);
  }

  public handleConnection(ws: WebSocket, clientIp?: string): void {
    const wsClientKey = `ws:${++this.wsClientSeq}`;
    const trackedIp = this.normalizeTrackedIp(clientIp);
    if (trackedIp) {
      this.wsToIp.set(ws, trackedIp);
    }

    ws.on('message', (data: RawData) => {
      if (getRawDataByteLength(data) > MAX_WS_PAYLOAD_BYTES) {
        safeSend(ws, {
          type: 'ERROR',
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Kích thước gói tin vượt quá giới hạn 8KB.'
        });
        return;
      }

      const rl = this.rateLimiter.consume(wsClientKey, clientIp, 1);
      if (!rl.allowed) {
        safeSend(ws, {
          type: 'ERROR',
          code: 'RATE_LIMITED',
          message: 'Thao tác quá nhanh, vui lòng chờ trong giây lát.'
        });
        return;
      }

      let raw: unknown;
      try {
        raw = JSON.parse(rawDataToUtf8String(data));
      } catch {
        safeSend(ws, {
          type: 'ERROR',
          code: 'INVALID_JSON',
          message: 'Định dạng JSON không hợp lệ.'
        });
        return;
      }

      const validated = validateClientMessage(raw);
      if (!validated.ok) {
        safeSend(ws, {
          type: 'ERROR',
          code: 'INVALID_MESSAGE',
          message: validated.error
        });
        return;
      }
      this.handleMessage(ws, validated.message);
    });

    let cleanedUp = false;
    const cleanupClientKey = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      // Keep the IP bucket intact so rapid reconnects cannot bypass per-IP rate limits.
      this.rateLimiter.deleteClient(wsClientKey);
    };

    ws.on('close', () => {
      cleanupClientKey();
      this.wsToIp.delete(ws);
      this.auth.clearSocketAuth(ws);
      this.auth.deleteSocketAuthSeq(ws);
      this.social.unregisterSocket(ws);
      this.handleDisconnect(ws);
    });

    ws.on('error', (err) => {
      cleanupClientKey();
      this.wsToIp.delete(ws);
      this.auth.clearSocketAuth(ws);
      this.social.unregisterSocket(ws);
      logEvent('warn', 'ws.socket_error', serializeSafeError(err), 'cotuongonl-ws');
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
      return [{ type: 'ERROR', code: 'INVALID_CLIENT_ID', message: 'Mã phiên clientId không hợp lệ.' }];
    }

    if (!Array.isArray(messages) || messages.length > MAX_HTTP_BATCH_SIZE) {
      return [{ type: 'ERROR', code: 'INVALID_BATCH', message: 'Số lượng gói tin vượt quá giới hạn cho phép.' }];
    }

    for (const item of messages) {
      if (
        !item ||
        typeof item !== 'object' ||
        Array.isArray(item) ||
        typeof (item as { type?: unknown }).type !== 'string'
      ) {
        return [{ type: 'ERROR', code: 'INVALID_MESSAGE', message: 'Định dạng gói tin không hợp lệ.' }];
      }
    }

    if (!options?.skipRateLimit) {
      const rl = this.checkHttpRateLimit(clientId, clientIp, messages.length);
      if (!rl.allowed) {
        return [
          {
            type: 'ERROR',
            code: 'RATE_LIMITED',
            message: 'Thao tác quá nhanh, vui lòng chờ trong giây lát.'
          }
        ];
      }
    }

    const client = this.httpClients.getOrCreateClient(
      clientId,
      Date.now(),
      (evictedId, evictedSocket) => {
        this.auth.clearHttpClientAuth(evictedId, evictedSocket);
        this.social.unregisterSocket(evictedSocket);
        this.rateLimiter.deleteClient(`http:${evictedId}`);
        this.wsToIp.delete(evictedSocket);
        this.handleDisconnect(evictedSocket);
      },
      clientIp
    );

    const trackedIp = this.normalizeTrackedIp(clientIp);
    if (trackedIp) {
      this.wsToIp.set(client.socket, trackedIp);
    }

    const currentSessionRoomCode = this.wsToSession.get(client.socket)?.roomCode;
    const hasRoomExit = hasRoomExitInBatch(messages, currentSessionRoomCode);
    this.auth.syncHttpPollAuth(clientId, client.socket, hasRoomExit, (ws, verified) =>
      this.attachAuthToSeatedPlayer(ws, verified)
    );
    const syncedAuth = this.auth.getVerifiedAuth(client.socket);
    if (syncedAuth?.uid && !syncedAuth.isAnonymous) {
      this.social.registerOnline(client.socket, syncedAuth.uid);
    } else {
      this.social.unregisterSocket(client.socket);
    }

    for (const rawMsg of messages) {
      const validated = validateClientMessage(rawMsg);
      if (!validated.ok) {
        safeSend(client.socket, {
          type: 'ERROR',
          code: 'INVALID_MESSAGE',
          message: validated.error
        });
        continue;
      }
      this.handleMessage(client.socket, validated.message);
      if (validated.message.type === 'ROOM_LEAVE') {
        this.httpClients.pruneRoomScopedOutbox(client.socket);
      }
    }

    return this.httpClients.drainOutbox(client);
  }

  private runAfterWsAuth(ws: ClientSocket, idToken: string | undefined, action: () => void): void {
    if (idToken) {
      void this.auth.startSocketAuth(ws, idToken, true, (s, v) =>
        this.attachAuthToSeatedPlayer(s, v)
      );
    }
    void this.auth.waitForPendingAuth(ws).then(() => {
      if (typeof ws.readyState === 'number' && ws.readyState !== 1) return;
      action();
    });
  }

  private loadAcceptedFriends(
    uid: string,
    fetchFn: (targetUid: string) => Promise<Set<string> | null>
  ): Promise<Set<string> | null> {
    const existing = this.friendLookupInFlight.get(uid);
    if (existing) return existing;

    let result: Set<string> | null = null;
    const trackedTask: Promise<void> = (async () => {
      try {
        const fetched = await fetchFn(uid);
        if (fetched) {
          this.social.setCachedAcceptedFriends(uid, fetched);
        }
        result = fetched;
      } catch {
        result = null;
      }
    })();

    const resultPromise = trackedTask.then(() => result);
    this.friendLookupInFlight.set(uid, resultPromise);
    this.pendingWrites.add(trackedTask);
    void trackedTask.finally(() => {
      this.friendLookupInFlight.delete(uid);
      this.pendingWrites.delete(trackedTask);
    });
    return resultPromise;
  }

  private handleMessage(ws: ClientSocket, msg: ClientMessage): void {
    switch (msg.type) {
      case 'AUTH_IDENTIFY': {
        if (this.httpClients.isHttpSocket(ws)) {
          if (msg.idToken === null) {
            this.auth.clearHttpClientAuth(this.httpClients.getClientId(ws), ws);
            this.social.unregisterSocket(ws);
          } else {
            const existing = this.auth.getVerifiedAuth(ws);
            if (existing?.uid) {
              if (!existing.isAnonymous) {
                this.social.registerOnline(ws, existing.uid);
              } else {
                this.social.unregisterSocket(ws);
              }
              safeSend(ws, { type: 'AUTH_OK', uid: existing.uid });
            }
          }
          break;
        }
        if (msg.idToken === null) {
          this.social.unregisterSocket(ws);
        }
        void this.auth.startSocketAuth(ws, msg.idToken, true, (s, v) =>
          this.attachAuthToSeatedPlayer(s, v)
        );
        break;
      }

      case 'PING':
        safeSend(ws, { type: 'PONG' });
        break;

      case 'LOBBY_LIST':
        safeSend(ws, { type: 'LOBBY_ROOMS', rooms: this.getPublicRooms() });
        break;

      case 'LEADERBOARD_GET':
        safeSend(ws, { type: 'LEADERBOARD_DATA', leaderboard: this.getLeaderboard() });
        this.refreshFirestoreLeaderboardIfStale(ws);
        break;

      case 'FRIENDS_PRESENCE_QUERY': {
        const verifiedAuth = this.auth.getVerifiedAuth(ws);
        if (!verifiedAuth?.uid || verifiedAuth.isAnonymous || msg.friendUids.length === 0) {
          safeSend(ws, { type: 'FRIENDS_PRESENCE_UPDATE', statuses: {} });
          break;
        }

        const adapter = this.auth.getAdapter();
        if (!adapter || typeof adapter.getAcceptedFriendUids !== 'function') {
          // Fail closed: never expose arbitrary UID online presence when friendship cannot be verified.
          safeSend(ws, { type: 'FRIENDS_PRESENCE_UPDATE', statuses: {} });
          break;
        }

        const callerUid = verifiedAuth.uid;
        const respondFiltered = (acceptedFriends: Set<string> | null) => {
          if (typeof ws.readyState === 'number' && ws.readyState !== 1) return;
          const currentAuth = this.auth.getVerifiedAuth(ws);
          if (!currentAuth?.uid || currentAuth.uid !== callerUid || currentAuth.isAnonymous) return;
          if (!acceptedFriends || acceptedFriends.size === 0) {
            safeSend(ws, { type: 'FRIENDS_PRESENCE_UPDATE', statuses: {} });
            return;
          }
          const allowedUids = msg.friendUids.filter((uid) => acceptedFriends.has(uid));
          const statuses = this.social.queryPresence(allowedUids, (socket) =>
            this.isSocketInActiveRoom(socket)
          );
          safeSend(ws, { type: 'FRIENDS_PRESENCE_UPDATE', statuses });
        };

        const cachedFriends = this.social.getCachedAcceptedFriends(callerUid);
        if (cachedFriends !== undefined) {
          respondFiltered(cachedFriends);
          break;
        }

        const doneTask: Promise<void> = this.loadAcceptedFriends(callerUid, (u) =>
          adapter.getAcceptedFriendUids!(u)
        ).then((fetched) => {
          respondFiltered(fetched);
        });
        this.pendingWrites.add(doneTask);
        void doneTask.finally(() => {
          this.pendingWrites.delete(doneTask);
        });
        break;
      }

      case 'CHALLENGE_SEND': {
        const verifiedAuth = this.auth.getVerifiedAuth(ws);
        if (!verifiedAuth?.uid || verifiedAuth.isAnonymous) {
          safeSend(ws, {
            type: 'CHALLENGE_STATUS',
            challengeId: '',
            status: 'unavailable',
            message: 'Vui lòng đăng nhập để thách đấu bạn bè.'
          });
          break;
        }
        if (this.isSocketInActiveRoom(ws)) {
          safeSend(ws, {
            type: 'CHALLENGE_STATUS',
            challengeId: '',
            status: 'unavailable',
            message: 'Bạn đang trong một ván đấu khác.'
          });
          break;
        }

        const callerUid = verifiedAuth.uid;
        const dispatchChallenge = () => {
          if (typeof ws.readyState === 'number' && ws.readyState !== 1) return;
          const currentAuth = this.auth.getVerifiedAuth(ws);
          if (!currentAuth?.uid || currentAuth.uid !== callerUid || currentAuth.isAnonymous) return;
          if (this.isSocketInActiveRoom(ws)) {
            safeSend(ws, {
              type: 'CHALLENGE_STATUS',
              challengeId: '',
              status: 'unavailable',
              message: 'Bạn đang trong một ván đấu khác.'
            });
            return;
          }
          const fromElo = this.auth.resolveEffectiveElo(ws, msg.variant);
          const fromName = normalizeSafeDisplayName(currentAuth.displayName, 'Kỳ thủ');
          this.social.createChallenge({
            fromSocket: ws,
            fromAuth: currentAuth,
            fromName,
            fromElo,
            targetUid: msg.targetUid,
            variant: msg.variant,
            isSocketInActiveRoom: (socket) => this.isSocketInActiveRoom(socket)
          });
        };

        const adapter = this.auth.getAdapter();
        if (!adapter || typeof adapter.getAcceptedFriendUids !== 'function') {
          // Fail closed: require verified accepted friendship before dispatching direct challenges.
          safeSend(ws, {
            type: 'CHALLENGE_STATUS',
            challengeId: '',
            status: 'unavailable',
            message: 'Không thể xác minh danh sách bạn bè lúc này.'
          });
          break;
        }

        const verifyAndDispatch = (acceptedFriends: Set<string> | null) => {
          if (typeof ws.readyState === 'number' && ws.readyState !== 1) return;
          const currentAuth = this.auth.getVerifiedAuth(ws);
          if (!currentAuth?.uid || currentAuth.uid !== callerUid || currentAuth.isAnonymous) return;
          if (!acceptedFriends || !acceptedFriends.has(msg.targetUid)) {
            safeSend(ws, {
              type: 'CHALLENGE_STATUS',
              challengeId: '',
              status: 'unavailable',
              message: 'Chỉ có thể thách đấu người đã kết bạn.'
            });
            return;
          }
          dispatchChallenge();
        };

        const cachedFriends = this.social.getCachedAcceptedFriends(callerUid);
        if (cachedFriends !== undefined) {
          verifyAndDispatch(cachedFriends);
          break;
        }

        const doneTask: Promise<void> = this.loadAcceptedFriends(callerUid, (u) =>
          adapter.getAcceptedFriendUids!(u)
        ).then((fetched) => {
          verifyAndDispatch(fetched);
        });
        this.pendingWrites.add(doneTask);
        void doneTask.finally(() => {
          this.pendingWrites.delete(doneTask);
        });
        break;
      }

      case 'CHALLENGE_RESPOND': {
        const verifiedAuth = this.auth.getVerifiedAuth(ws);
        if (!verifiedAuth?.uid || verifiedAuth.isAnonymous) {
          safeSend(ws, {
            type: 'CHALLENGE_STATUS',
            challengeId: msg.challengeId,
            status: 'unavailable',
            message: 'Vui lòng đăng nhập để phản hồi lời thách đấu.'
          });
          break;
        }
        const accepted = this.social.respondChallenge({
          targetSocket: ws,
          targetAuth: verifiedAuth,
          challengeId: msg.challengeId,
          accept: msg.accept
        });
        if (accepted) {
          this.startChallengeMatch(accepted);
        }
        break;
      }

      case 'ROOM_CREATE': {
        const executeCreate = () =>
          this.createRoom(
            ws,
            msg.hostName,
            msg.timeLimit,
            msg.isPublic,
            msg.playerElo,
            msg.variant,
            !!msg.matchmake
          );
        if (!this.httpClients.isHttpSocket(ws) && (msg.idToken || this.auth.hasPendingAuth(ws))) {
          if (this.wsToSession.has(ws)) this.leaveRoom(ws);
          this.runAfterWsAuth(ws, msg.idToken, executeCreate);
        } else {
          executeCreate();
        }
        break;
      }

      case 'ROOM_JOIN': {
        const safeRoomCode = typeof msg.roomCode === 'string' ? msg.roomCode.toUpperCase().trim() : '';
        const executeJoin = () =>
          this.joinRoom(
            ws,
            safeRoomCode,
            msg.playerName,
            msg.playerToken,
            !!msg.asSpectator,
            msg.playerElo
          );
        if (!this.httpClients.isHttpSocket(ws) && (msg.idToken || this.auth.hasPendingAuth(ws))) {
          const prevSession = this.wsToSession.get(ws);
          if (prevSession && prevSession.roomCode !== safeRoomCode && this.rooms.has(safeRoomCode)) {
            this.leaveRoom(ws);
          }
          this.runAfterWsAuth(ws, msg.idToken, executeJoin);
        } else {
          executeJoin();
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

      case 'REACTION_SEND':
        this.handleReaction(ws, msg.reactionId);
        break;

      case 'DRAW_OFFER': {
        const ctx = this.getActiveRoomContext(ws);
        if (ctx) handleOfferDraw(ctx.room, ctx.session);
        break;
      }

      case 'DRAW_RESPOND': {
        const ctx = this.getActiveRoomContext(ws);
        if (ctx) {
          handleRespondDraw(ctx.room, ctx.session, msg.accept, (room, winner) =>
            this.settleMatchElo(room, winner)
          );
        }
        break;
      }

      case 'RESIGN': {
        const ctx = this.getActiveRoomContext(ws);
        if (ctx) {
          handleResign(ctx.room, ctx.session, (room, winner) =>
            this.settleMatchElo(room, winner)
          );
        }
        break;
      }

      case 'REMATCH_REQUEST': {
        const ctx = this.getActiveRoomContext(ws);
        if (ctx) handleRematchRequest(ws, ctx.room, ctx.session, this.auth);
        break;
      }
    }
  }

  private getActiveRoomContext(ws: ClientSocket): { room: InternalRoom; session: RoomSession } | null {
    const session = this.wsToSession.get(ws);
    if (!session) return null;
    const room = this.rooms.get(session.roomCode);
    if (!room) return null;
    return { room, session };
  }

  private createRoom(
    ws: ClientSocket,
    hostName: string,
    _timeLimit: number,
    isPublic: boolean,
    playerElo?: number,
    variant?: GameVariant,
    matchmake = false
  ): void {
    if (this.wsToSession.has(ws)) {
      this.leaveRoom(ws);
    }

    const safeHostName = typeof hostName === 'string' ? hostName : '';
    const roomVariant: GameVariant = variant || 'standard';
    const hostElo = this.auth.resolveEffectiveElo(ws, roomVariant, playerElo);
    const verifiedAuth = this.auth.getVerifiedAuth(ws);

    if (matchmake) {
      const candidate = findMatchmakeRoom(this.rooms, ws, roomVariant, hostElo);
      if (candidate) {
        this.joinRoom(ws, candidate.roomCode, safeHostName, undefined, false, hostElo);
        return;
      }
    }

    if (this.rooms.size >= MAX_ROOMS) {
      safeSend(ws, {
        type: 'ERROR',
        code: 'MAX_ROOMS_REACHED',
        message: 'Hệ thống hiện đã đạt giới hạn số phòng tối đa. Vui lòng thử lại sau.'
      });
      return;
    }

    const creatorIp = this.wsToIp.get(ws);
    if (creatorIp) {
      let activeRoomsForIp = 0;
      for (const existingRoom of this.rooms.values()) {
        if (!existingRoom.isGameOver && existingRoom.creatorIp === creatorIp) {
          activeRoomsForIp += 1;
          if (activeRoomsForIp >= MAX_ROOMS_PER_IP) break;
        }
      }
      if (activeRoomsForIp >= MAX_ROOMS_PER_IP) {
        safeSend(ws, {
          type: 'ERROR',
          code: 'MAX_ROOMS_PER_IP',
          message:
            'Bạn đã tạo quá nhiều phòng đang hoạt động. Vui lòng đóng bớt phòng trước khi tạo mới.'
        });
        return;
      }
    }

    const roomCode = generateUniqueRoomCode(this.rooms);
    if (!roomCode) {
      safeSend(ws, {
        type: 'ERROR',
        code: 'ROOM_CODE_UNAVAILABLE',
        message: 'Không thể khởi tạo mã phòng lúc này. Vui lòng thử lại.'
      });
      return;
    }

    const { room, assignedColor, token } = buildNewRoom({
      roomCode,
      ws,
      hostName: safeHostName,
      isPublic,
      isRanked: Boolean(isPublic),
      roomVariant,
      hostElo,
      verifiedAuth,
      creatorIp
    });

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
  ): void {
    const roomCode = (typeof rawRoomCode === 'string' ? rawRoomCode : '').trim().toUpperCase();
    const safePlayerName = typeof playerName === 'string' ? playerName : '';
    const room = this.rooms.get(roomCode);
    if (!room) {
      safeSend(ws, {
        type: 'ERROR',
        code: 'ROOM_NOT_FOUND',
        message: `Không tìm thấy phòng "${roomCode}". Vui lòng kiểm tra lại mã phòng.`
      });
      return;
    }

    const prevSession = this.wsToSession.get(ws);
    if (prevSession && prevSession.roomCode !== roomCode) {
      this.leaveRoom(ws);
    }

    if (asSpectator) {
      joinRoomAsSpectator({
        ws,
        room,
        playerName: safePlayerName,
        playerToken,
        wsToSession: this.wsToSession
      });
      return;
    }

    const verifiedAuth = this.auth.getVerifiedAuth(ws);

    if (
      playerToken &&
      reconnectSeatedPlayerByToken({
        ws,
        room,
        playerToken,
        verifiedAuth,
        wsToSession: this.wsToSession,
        attachSeat: (socket, verified, opts) => this.attachAuthToSeatedPlayer(socket, verified, opts)
      })
    ) {
      return;
    }

    if (room.redPlayer?.ws === ws || room.blackPlayer?.ws === ws) {
      safeSend(ws, {
        type: 'ERROR',
        code: 'ALREADY_IN_ROOM',
        message: 'Bạn đang thi đấu trong phòng này.'
      });
      return;
    }

    if (room.redPlayer && room.blackPlayer) {
      safeSend(ws, {
        type: 'ERROR',
        code: 'ROOM_FULL',
        message: 'Bàn cờ này đã đủ 2 kỳ thủ thi đấu. Bạn có thể chọn "Vào xem trận".'
      });
      return;
    }

    const roomVariant: GameVariant = room.variant || 'standard';
    const guestElo = this.auth.resolveEffectiveElo(ws, roomVariant, playerElo);
    joinRoomOpenSeat({
      ws,
      room,
      playerName: safePlayerName,
      guestElo,
      verifiedAuth,
      wsToSession: this.wsToSession
    });
  }

  private handleChat(ws: ClientSocket, text: string, isQuick: boolean): void {
    const ctx = this.getActiveRoomContext(ws);
    if (!ctx) return;

    const chatMsg = createPlayerChatMessage(ctx.room, ctx.session.token, text, isQuick);
    if (!chatMsg) return;

    pushRoomChat(ctx.room, chatMsg);
    broadcastToRoom(ctx.room, { type: 'CHAT_BROADCAST', message: chatMsg });
  }

  private handleReaction(ws: ClientSocket, reactionId: string): void {
    const ctx = this.getActiveRoomContext(ws);
    if (!ctx || ctx.session.isSpectator) return;

    const payload = createPlayerReaction(ctx.room, ctx.session.token, reactionId);
    if (!payload) return;

    broadcastToRoom(ctx.room, { type: 'REACTION_BROADCAST', reaction: payload.reaction });
    pushRoomChat(ctx.room, payload.chatMessage);
    broadcastToRoom(ctx.room, { type: 'CHAT_BROADCAST', message: payload.chatMessage });
  }

  private makeMove(ws: ClientSocket, move: Move): void {
    const ctx = this.getActiveRoomContext(ws);
    if (!ctx) return;

    executeRoomMove({
      ws,
      move,
      session: ctx.session,
      room: ctx.room,
      settleElo: (targetRoom, winner, opts) => this.settleMatchElo(targetRoom, winner, opts)
    });
  }

  private handleDisconnect(ws: ClientSocket): void {
    handleSocketDisconnect({
      ws,
      rooms: this.rooms,
      wsToSession: this.wsToSession,
      settleElo: (room, winner) => this.settleMatchElo(room, winner)
    });
  }

  private isSocketInActiveRoom(ws: ClientSocket): boolean {
    const session = this.wsToSession.get(ws);
    if (!session || session.isSpectator) return false;
    const room = this.rooms.get(session.roomCode);
    return Boolean(room && !room.isGameOver);
  }

  private refreshFirestoreLeaderboardIfStale(notifySocket?: ClientSocket): void {
    const adapter = this.auth.getAdapter();
    if (!adapter || typeof adapter.fetchLeaderboard !== 'function') return;

    const variantsToRefresh: GameVariant[] = (['standard', 'jieqi'] as const).filter(
      (v) => this.leaderboard.isFirestoreCacheStale(v) && !this.leaderboardRefreshInFlight.has(v)
    );
    if (variantsToRefresh.length === 0) return;

    const beforeJson = notifySocket ? JSON.stringify(this.getLeaderboard()) : null;
    for (const v of variantsToRefresh) {
      this.leaderboardRefreshInFlight.add(v);
    }

    const refreshTask = (async () => {
      let updated = false;
      try {
        await Promise.all(
          variantsToRefresh.map(async (v) => {
            try {
              const entries = await adapter.fetchLeaderboard!(v, 20);
              if (entries) {
                this.leaderboard.setFirestoreLeaderboard(v, entries);
                updated = true;
              }
            } catch {
              // Fall back cleanly to in-memory leaderboard when Firestore is unavailable.
            } finally {
              this.leaderboardRefreshInFlight.delete(v);
            }
          })
        );

        if (updated && notifySocket) {
          const nextLeaderboard = this.getLeaderboard();
          if (JSON.stringify(nextLeaderboard) !== beforeJson) {
            safeSend(notifySocket, {
              type: 'LEADERBOARD_DATA',
              leaderboard: nextLeaderboard
            });
          }
        }
      } finally {
        for (const v of variantsToRefresh) {
          this.leaderboardRefreshInFlight.delete(v);
        }
      }
    })();

    this.pendingWrites.add(refreshTask);
    void refreshTask.finally(() => {
      this.pendingWrites.delete(refreshTask);
    });
  }

  private startChallengeMatch(accepted: AcceptedChallengeMatch): void {
    const {
      challengeId,
      challengerSocket,
      challengerAuth,
      challengerName,
      challengerElo,
      targetSocket,
      targetAuth,
      variant
    } = accepted;

    const isInOngoingMatch = (socket: ClientSocket): boolean => {
      const session = this.wsToSession.get(socket);
      if (!session || session.isSpectator) return false;
      const room = this.rooms.get(session.roomCode);
      return Boolean(room && room.isGameStarted && !room.isGameOver);
    };

    if (isInOngoingMatch(challengerSocket) || isInOngoingMatch(targetSocket)) {
      const unavailableMsg: ServerMessage = {
        type: 'CHALLENGE_STATUS',
        challengeId,
        status: 'unavailable',
        message: 'Một trong hai kỳ thủ đang trong ván đấu khác.'
      };
      safeSend(challengerSocket, unavailableMsg);
      safeSend(targetSocket, unavailableMsg);
      return;
    }

    if (this.wsToSession.has(challengerSocket)) {
      this.leaveRoom(challengerSocket);
    }
    if (this.wsToSession.has(targetSocket)) {
      this.leaveRoom(targetSocket);
    }

    if (this.rooms.size >= MAX_ROOMS) {
      const fullMsg: ServerMessage = {
        type: 'CHALLENGE_STATUS',
        challengeId,
        status: 'unavailable',
        message: 'Hệ thống hiện đã đạt giới hạn số phòng tối đa. Vui lòng thử lại sau!'
      };
      safeSend(challengerSocket, fullMsg);
      safeSend(targetSocket, fullMsg);
      return;
    }

    const roomCode = generateUniqueRoomCode(this.rooms);
    if (!roomCode) {
      const errMsg: ServerMessage = {
        type: 'CHALLENGE_STATUS',
        challengeId,
        status: 'unavailable',
        message: 'Không thể khởi tạo phòng thách đấu lúc này. Vui lòng thử lại!'
      };
      safeSend(challengerSocket, errMsg);
      safeSend(targetSocket, errMsg);
      return;
    }

    const effectiveChallengerElo = this.auth.resolveEffectiveElo(
      challengerSocket,
      variant,
      challengerElo
    );
    const { room, assignedColor, token } = buildNewRoom({
      roomCode,
      ws: challengerSocket,
      hostName: challengerName,
      isPublic: false,
      isRanked: false,
      roomVariant: variant,
      hostElo: effectiveChallengerElo,
      verifiedAuth: challengerAuth,
      creatorIp: this.wsToIp.get(challengerSocket)
    });

    this.rooms.set(roomCode, room);
    this.wsToSession.set(challengerSocket, { roomCode, token, isSpectator: false });

    safeSend(challengerSocket, {
      type: 'ROOM_JOINED',
      roomCode,
      playerToken: token,
      playerColor: assignedColor,
      isSpectator: false,
      roomState: toPublicStateFor(room, assignedColor)
    });

    const targetName = normalizeSafeDisplayName(targetAuth.displayName, 'Kỳ thủ');
    const effectiveTargetElo = this.auth.resolveEffectiveElo(targetSocket, variant);

    joinRoomOpenSeat({
      ws: targetSocket,
      room,
      playerName: targetName,
      guestElo: effectiveTargetElo,
      verifiedAuth: targetAuth,
      wsToSession: this.wsToSession
    });
  }

  private leaveRoom(ws: ClientSocket): void {
    handleSocketLeaveRoom({
      ws,
      rooms: this.rooms,
      wsToSession: this.wsToSession,
      isHttpSocket: this.httpClients.isHttpSocket(ws),
      pruneHttpOutbox: (socket) => this.httpClients.pruneRoomScopedOutbox(socket),
      onDisconnect: (socket) => this.handleDisconnect(socket)
    });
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
