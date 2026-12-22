import { type GameVariant, getRankTier } from '../../lib/xiangqi-types';
import {
  type ClientSocket,
  DEFAULT_PLAYER_ELO,
  MAX_HTTP_CLIENTS,
  clampElo,
  isValidClientId,
  safeSend
} from '../security';
import type { FirebaseAdminAdapter, VerifiedFirebaseUser } from '../firebase-admin';
import {
  type InternalPlayer,
  type InternalRoom,
  type RoomSession,
  broadcastRoomState,
  getPlayerByToken
} from './room-types';

export class RoomAuthManager {
  private readonly wsToAuth = new Map<ClientSocket, VerifiedFirebaseUser>();
  private readonly wsToVerifiedElo = new Map<ClientSocket, Partial<Record<GameVariant, number>>>();
  private readonly httpClientAuth = new Map<string, VerifiedFirebaseUser>();
  private readonly verifiedUidElo = new Map<string, Partial<Record<GameVariant, number>>>();
  private readonly pendingAuth = new Map<ClientSocket, Promise<void>>();
  private wsAuthSeq = new WeakMap<ClientSocket, number>();

  constructor(private readonly firebaseAdmin: FirebaseAdminAdapter | null) {}

  public getAdapter(): FirebaseAdminAdapter | null {
    return this.firebaseAdmin;
  }

  public getVerifiedAuth(
    ws: ClientSocket,
    nowSec: number = Math.floor(Date.now() / 1000)
  ): VerifiedFirebaseUser | undefined {
    const auth = this.wsToAuth.get(ws);
    if (!auth) return undefined;
    if (typeof auth.exp === 'number' && Number.isFinite(auth.exp) && nowSec >= auth.exp) {
      this.wsToAuth.delete(ws);
      this.wsToVerifiedElo.delete(ws);
      return undefined;
    }
    return auth;
  }

  public pruneExpiredSocketAuth(nowSec: number = Math.floor(Date.now() / 1000)): void {
    for (const [ws, auth] of this.wsToAuth.entries()) {
      if (typeof auth.exp === 'number' && Number.isFinite(auth.exp) && nowSec >= auth.exp) {
        this.wsToAuth.delete(ws);
        this.wsToVerifiedElo.delete(ws);
      }
    }
    for (const [clientId, auth] of this.httpClientAuth.entries()) {
      if (typeof auth.exp === 'number' && Number.isFinite(auth.exp) && nowSec >= auth.exp) {
        this.httpClientAuth.delete(clientId);
      }
    }
  }

  public evictUid(uid: string): ClientSocket[] {
    const affected: ClientSocket[] = [];
    this.verifiedUidElo.delete(uid);
    for (const [clientId, auth] of this.httpClientAuth.entries()) {
      if (auth.uid === uid) {
        this.httpClientAuth.delete(clientId);
      }
    }
    for (const [ws, auth] of this.wsToAuth.entries()) {
      if (auth.uid === uid) {
        affected.push(ws);
        this.clearSocketAuth(ws);
      }
    }
    return affected;
  }

  public hasPendingAuth(ws: ClientSocket): boolean {
    return this.pendingAuth.has(ws);
  }

  private async prefetchVerifiedUidElos(
    uid: string
  ): Promise<Partial<Record<GameVariant, number>> | null> {
    const cached = this.verifiedUidElo.get(uid);
    if (cached) {
      return cached;
    }

    const adapter = this.firebaseAdmin;
    if (!adapter) return null;

    const elos: Partial<Record<GameVariant, number>> = {};
    if (typeof adapter.getUserElos === 'function') {
      const fetched = await adapter.getUserElos(uid);
      if (fetched) {
        if (typeof fetched.standard === 'number' && Number.isFinite(fetched.standard)) {
          elos.standard = clampElo(fetched.standard);
        }
        if (typeof fetched.jieqi === 'number' && Number.isFinite(fetched.jieqi)) {
          elos.jieqi = clampElo(fetched.jieqi);
        }
      }
    } else if (typeof adapter.getUserElo === 'function') {
      const [stdElo, jqElo] = await Promise.all([
        adapter.getUserElo(uid, 'standard'),
        adapter.getUserElo(uid, 'jieqi')
      ]);
      if (typeof stdElo === 'number' && Number.isFinite(stdElo)) {
        elos.standard = clampElo(stdElo);
      }
      if (typeof jqElo === 'number' && Number.isFinite(jqElo)) {
        elos.jieqi = clampElo(jqElo);
      }
    } else {
      return null;
    }

    if (elos.standard === undefined && elos.jieqi === undefined) {
      return null;
    }

    if (!this.verifiedUidElo.has(uid) && this.verifiedUidElo.size >= MAX_HTTP_CLIENTS) {
      const oldestUid = this.verifiedUidElo.keys().next().value;
      if (oldestUid !== undefined) this.verifiedUidElo.delete(oldestUid);
    }
    this.verifiedUidElo.set(uid, elos);
    return elos;
  }

  private applyVerifiedAuthToSocket(
    socket: ClientSocket,
    verified: VerifiedFirebaseUser | null
  ): void {
    if (verified && verified.uid) {
      const prevUid = this.wsToAuth.get(socket)?.uid;
      if (prevUid !== verified.uid) {
        this.wsToVerifiedElo.delete(socket);
      }
      this.wsToAuth.set(socket, verified);
      const cachedElos = this.verifiedUidElo.get(verified.uid);
      if (cachedElos) {
        this.wsToVerifiedElo.set(socket, { ...cachedElos });
      }
    } else {
      this.wsToAuth.delete(socket);
      this.wsToVerifiedElo.delete(socket);
    }
  }

  public async verifyAuthToken(token: string): Promise<VerifiedFirebaseUser | null> {
    if (!this.firebaseAdmin || typeof token !== 'string') {
      return null;
    }
    try {
      const verified = await this.firebaseAdmin.verifyIdToken(token);
      if (verified?.uid) {
        try {
          await this.prefetchVerifiedUidElos(verified.uid);
        } catch {
          // Optional Elo prefetch failures fall back to DEFAULT_PLAYER_ELO.
        }
      }
      return verified;
    } catch {
      return null;
    }
  }

  public bindVerifiedHttpAuth(
    clientId: string,
    existingSocket: ClientSocket | undefined,
    verifiedUser: VerifiedFirebaseUser | null,
    onAttachSeat: (ws: ClientSocket, verified: VerifiedFirebaseUser) => void,
    options?: { deferSeatAttach?: boolean }
  ): void {
    if (!isValidClientId(clientId)) return;

    if (verifiedUser && verifiedUser.uid) {
      if (!this.httpClientAuth.has(clientId) && this.httpClientAuth.size >= MAX_HTTP_CLIENTS) {
        const oldestKey = this.httpClientAuth.keys().next().value;
        if (oldestKey !== undefined) {
          this.httpClientAuth.delete(oldestKey);
        }
      }
      this.httpClientAuth.set(clientId, verifiedUser);

      if (existingSocket) {
        this.applyVerifiedAuthToSocket(existingSocket, verifiedUser);
        if (!options?.deferSeatAttach) {
          onAttachSeat(existingSocket, verifiedUser);
        }
      }
    } else {
      this.httpClientAuth.delete(clientId);
      if (existingSocket) {
        this.applyVerifiedAuthToSocket(existingSocket, null);
      }
    }
  }

  public syncHttpPollAuth(
    clientId: string,
    socket: ClientSocket,
    hasRoomExit: boolean,
    onAttachSeat: (ws: ClientSocket, verified: VerifiedFirebaseUser) => void
  ): void {
    const boundAuth = this.httpClientAuth.get(clientId) ?? null;
    this.applyVerifiedAuthToSocket(socket, boundAuth);
    if (boundAuth && !hasRoomExit) {
      onAttachSeat(socket, boundAuth);
    }
  }

  public clearHttpClientAuth(clientId: string | undefined, socket: ClientSocket): void {
    if (clientId) {
      this.httpClientAuth.delete(clientId);
    }
    this.wsToAuth.delete(socket);
    this.wsToVerifiedElo.delete(socket);
  }

  public attachAuthToSeatedPlayer(
    ws: ClientSocket,
    verified: VerifiedFirebaseUser,
    session: RoomSession | undefined,
    rooms: ReadonlyMap<string, InternalRoom>,
    options?: { broadcast?: boolean }
  ): boolean {
    if (!session || session.isSpectator) return false;
    const room = rooms.get(session.roomCode);
    if (!room) return false;
    const player = getPlayerByToken(room, session.token);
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
      broadcastRoomState(room);
    }

    return eloChanged;
  }

  public clearSocketAuth(ws: ClientSocket): void {
    const nextSeq = (this.wsAuthSeq.get(ws) ?? 0) + 1;
    this.wsAuthSeq.set(ws, nextSeq);
    this.wsToAuth.delete(ws);
    this.wsToVerifiedElo.delete(ws);
    this.pendingAuth.delete(ws);
  }

  public deleteSocketAuthSeq(ws: ClientSocket): void {
    this.wsAuthSeq.delete(ws);
  }

  public startSocketAuth(
    ws: ClientSocket,
    idToken: string | null,
    sendAuthOk: boolean,
    onAttachSeat: (ws: ClientSocket, verified: VerifiedFirebaseUser) => void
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

        // Drop stale auth results if a newer auth request superseded this one or socket closed.
        if (this.wsAuthSeq.get(ws) !== seq) return;
        if (typeof ws.readyState === 'number' && ws.readyState !== 1) return;

        if (verified && verified.uid) {
          const prevUid = this.wsToAuth.get(ws)?.uid;
          if (prevUid !== verified.uid) {
            this.wsToVerifiedElo.delete(ws);
          }
          this.wsToAuth.set(ws, verified);
          try {
            const elos = await this.prefetchVerifiedUidElos(verified.uid);
            if (this.wsAuthSeq.get(ws) !== seq) return;
            if (typeof ws.readyState === 'number' && ws.readyState !== 1) return;
            if (elos) {
              this.wsToVerifiedElo.set(ws, { ...elos });
            } else {
              this.wsToVerifiedElo.delete(ws);
            }
          } catch {
            // Optional Elo lookup failure leaves verified uid attached.
          }
          if (this.wsAuthSeq.get(ws) !== seq) return;
          if (typeof ws.readyState === 'number' && ws.readyState !== 1) return;
          onAttachSeat(ws, verified);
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

  public async waitForPendingAuth(ws: ClientSocket): Promise<void> {
    while (true) {
      const pending = this.pendingAuth.get(ws);
      if (!pending) return;
      await pending;
      if (this.pendingAuth.get(ws) === pending) return;
    }
  }

  public updateCachedSocketVerifiedElo(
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

  public invalidateVerifiedUidElo(uid: string): void {
    this.verifiedUidElo.delete(uid);
  }

  public clearSocketVerifiedElo(ws: ClientSocket): void {
    this.wsToVerifiedElo.delete(ws);
  }

  public resolveEffectiveElo(
    ws: ClientSocket,
    variant: GameVariant,
    _clientElo?: number
  ): number {
    void _clientElo;
    const verifiedElo = this.wsToVerifiedElo.get(ws)?.[variant];
    if (verifiedElo !== undefined) {
      return clampElo(verifiedElo);
    }
    return DEFAULT_PLAYER_ELO;
  }

  public reconcilePlayerEloForRematch(player: InternalPlayer, variant: GameVariant): void {
    if (player.uid && player.ws && this.wsToAuth.get(player.ws)?.uid === player.uid) {
      const verifiedElo = this.wsToVerifiedElo.get(player.ws)?.[variant];
      if (verifiedElo !== undefined) {
        const clamped = clampElo(verifiedElo);
        if (player.elo !== clamped) {
          player.elo = clamped;
          player.rankTier = getRankTier(clamped).tier;
        }
      }
    }
  }

  public clear(): void {
    this.wsToAuth.clear();
    this.wsToVerifiedElo.clear();
    this.httpClientAuth.clear();
    this.verifiedUidElo.clear();
    this.pendingAuth.clear();
    this.wsAuthSeq = new WeakMap<ClientSocket, number>();
  }
}
