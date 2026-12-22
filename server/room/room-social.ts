import { randomBytes } from 'node:crypto';
import type { GameVariant } from '../../lib/xiangqi-types';
import type { FriendOnlineStatus, IncomingChallenge } from '../../lib/multiplayer-types';
import {
  CHALLENGE_COOLDOWN_MS,
  type ClientSocket,
  clampElo,
  safeSend
} from '../security';
import type { VerifiedFirebaseUser } from '../firebase-admin';

export const CHALLENGE_TTL_MS = 45_000;
export const FRIENDS_CACHE_TTL_MS = 60_000;
const MAX_ACTIVE_CHALLENGES = 500;
const MAX_FRIENDS_CACHE_ENTRIES = 2000;
const MAX_CHALLENGE_COOLDOWNS = 5000;

interface PendingChallenge {
  challengeId: string;
  fromUid: string;
  fromName: string;
  fromElo: number;
  fromSocket: ClientSocket;
  fromAuth: VerifiedFirebaseUser;
  targetUid: string;
  variant: GameVariant;
  expiresAt: number;
}

interface CachedAcceptedFriends {
  friends: Set<string>;
  fetchedAt: number;
}

export interface AcceptedChallengeMatch {
  challengeId: string;
  challengerSocket: ClientSocket;
  challengerAuth: VerifiedFirebaseUser;
  challengerName: string;
  challengerElo: number;
  targetSocket: ClientSocket;
  targetAuth: VerifiedFirebaseUser;
  variant: GameVariant;
}

export class RoomSocialManager {
  private readonly uidToSockets = new Map<string, Set<ClientSocket>>();
  private readonly socketToUid = new Map<ClientSocket, string>();
  private readonly challenges = new Map<string, PendingChallenge>();
  private readonly acceptedFriendsCache = new Map<string, CachedAcceptedFriends>();
  private readonly challengeCooldowns = new Map<string, number>();

  private isSocketOpen(ws: ClientSocket): boolean {
    return typeof ws.readyState !== 'number' || ws.readyState === 1;
  }

  public getCachedAcceptedFriends(
    uid: string,
    now: number = Date.now()
  ): Set<string> | undefined {
    const cached = this.acceptedFriendsCache.get(uid);
    if (!cached) return undefined;
    if (now - cached.fetchedAt >= FRIENDS_CACHE_TTL_MS) {
      this.acceptedFriendsCache.delete(uid);
      return undefined;
    }
    return cached.friends;
  }

  public setCachedAcceptedFriends(
    uid: string,
    friends: Set<string>,
    now: number = Date.now()
  ): void {
    if (
      !this.acceptedFriendsCache.has(uid) &&
      this.acceptedFriendsCache.size >= MAX_FRIENDS_CACHE_ENTRIES
    ) {
      for (const [cachedUid, entry] of this.acceptedFriendsCache.entries()) {
        if (now - entry.fetchedAt >= FRIENDS_CACHE_TTL_MS) {
          this.acceptedFriendsCache.delete(cachedUid);
        }
        if (this.acceptedFriendsCache.size < MAX_FRIENDS_CACHE_ENTRIES) break;
      }
      while (this.acceptedFriendsCache.size >= MAX_FRIENDS_CACHE_ENTRIES) {
        const oldestUid = this.acceptedFriendsCache.keys().next().value;
        if (oldestUid === undefined) break;
        this.acceptedFriendsCache.delete(oldestUid);
      }
    }
    this.acceptedFriendsCache.delete(uid);
    this.acceptedFriendsCache.set(uid, {
      friends: new Set(friends),
      fetchedAt: now
    });
  }

  private getOpenSocketsForUid(uid: string): ClientSocket[] {
    const set = this.uidToSockets.get(uid);
    if (!set || set.size === 0) return [];

    const open: ClientSocket[] = [];
    for (const ws of set) {
      if (this.isSocketOpen(ws)) {
        open.push(ws);
      } else {
        set.delete(ws);
        if (this.socketToUid.get(ws) === uid) {
          this.socketToUid.delete(ws);
        }
      }
    }
    if (set.size === 0) {
      this.uidToSockets.delete(uid);
    }
    return open;
  }

  public registerOnline(ws: ClientSocket, uid: string): void {
    const prevUid = this.socketToUid.get(ws);
    if (prevUid && prevUid !== uid) {
      this.unregisterSocket(ws);
    }

    let set = this.uidToSockets.get(uid);
    if (!set) {
      set = new Set<ClientSocket>();
      this.uidToSockets.set(uid, set);
    }
    set.add(ws);
    this.socketToUid.set(ws, uid);
  }

  public unregisterSocket(ws: ClientSocket): void {
    const uid = this.socketToUid.get(ws);
    if (!uid) return;

    this.socketToUid.delete(ws);
    const set = this.uidToSockets.get(uid);
    if (set) {
      set.delete(ws);
      if (set.size === 0) {
        this.uidToSockets.delete(uid);
      }
    }
  }

  public queryPresence(
    friendUids: string[],
    isSocketInActiveRoom: (ws: ClientSocket) => boolean
  ): Record<string, FriendOnlineStatus> {
    const statuses: Record<string, FriendOnlineStatus> = Object.create(null);
    for (const uid of friendUids) {
      if (uid === '__proto__' || uid === 'constructor' || uid === 'prototype') continue;
      const openSockets = this.getOpenSocketsForUid(uid);
      if (openSockets.length === 0) {
        statuses[uid] = 'offline';
        continue;
      }
      const inGame = openSockets.some((ws) => isSocketInActiveRoom(ws));
      statuses[uid] = inGame ? 'in_game' : 'online';
    }
    return statuses;
  }

  public createChallenge(params: {
    fromSocket: ClientSocket;
    fromAuth: VerifiedFirebaseUser;
    fromName: string;
    fromElo: number;
    targetUid: string;
    variant: GameVariant;
    isSocketInActiveRoom: (ws: ClientSocket) => boolean;
    now?: number;
  }): string | null {
    const {
      fromSocket,
      fromAuth,
      fromName,
      fromElo,
      targetUid,
      variant,
      isSocketInActiveRoom
    } = params;
    const now = params.now ?? Date.now();
    this.pruneExpired(now);

    if (fromAuth.uid === targetUid) {
      safeSend(fromSocket, {
        type: 'CHALLENGE_STATUS',
        challengeId: '',
        status: 'unavailable',
        message: 'Không thể tự thách đấu chính mình.'
      });
      return null;
    }

    const cooldownKey = `${fromAuth.uid}:${targetUid}`;
    const lastSentAt = this.challengeCooldowns.get(cooldownKey);
    if (typeof lastSentAt === 'number' && now - lastSentAt < CHALLENGE_COOLDOWN_MS) {
      safeSend(fromSocket, {
        type: 'CHALLENGE_STATUS',
        challengeId: '',
        status: 'unavailable',
        message: 'Vui lòng đợi vài giây trước khi thách đấu lại kỳ thủ này.'
      });
      return null;
    }

    const targetSockets = this.getOpenSocketsForUid(targetUid);
    if (targetSockets.length === 0) {
      safeSend(fromSocket, {
        type: 'CHALLENGE_STATUS',
        challengeId: '',
        status: 'unavailable',
        message: 'Kỳ thủ hiện không trực tuyến.'
      });
      return null;
    }

    if (targetSockets.some((ws) => isSocketInActiveRoom(ws))) {
      safeSend(fromSocket, {
        type: 'CHALLENGE_STATUS',
        challengeId: '',
        status: 'unavailable',
        message: 'Kỳ thủ đang trong một ván đấu khác.'
      });
      return null;
    }

    // Replace any existing pending challenge between the same pair.
    for (const [existingId, existing] of this.challenges.entries()) {
      if (existing.fromUid === fromAuth.uid && existing.targetUid === targetUid) {
        this.challenges.delete(existingId);
      }
    }

    while (this.challenges.size >= MAX_ACTIVE_CHALLENGES) {
      const oldestKey = this.challenges.keys().next().value;
      if (oldestKey === undefined) break;
      this.challenges.delete(oldestKey);
    }

    const challengeId = `chg_${randomBytes(12).toString('hex')}`;
    const safeName = (fromName.trim() || 'Kỳ thủ').slice(0, 32);
    const safeElo = clampElo(fromElo);
    const expiresAt = now + CHALLENGE_TTL_MS;

    const pending: PendingChallenge = {
      challengeId,
      fromUid: fromAuth.uid,
      fromName: safeName,
      fromElo: safeElo,
      fromSocket,
      fromAuth,
      targetUid,
      variant,
      expiresAt
    };
    this.challenges.set(challengeId, pending);

    if (
      !this.challengeCooldowns.has(cooldownKey) &&
      this.challengeCooldowns.size >= MAX_CHALLENGE_COOLDOWNS
    ) {
      for (const [key, ts] of this.challengeCooldowns.entries()) {
        if (now - ts >= CHALLENGE_COOLDOWN_MS) {
          this.challengeCooldowns.delete(key);
        }
        if (this.challengeCooldowns.size < MAX_CHALLENGE_COOLDOWNS) break;
      }
      while (this.challengeCooldowns.size >= MAX_CHALLENGE_COOLDOWNS) {
        const oldestKey = this.challengeCooldowns.keys().next().value;
        if (oldestKey === undefined) break;
        this.challengeCooldowns.delete(oldestKey);
      }
    }
    this.challengeCooldowns.delete(cooldownKey);
    this.challengeCooldowns.set(cooldownKey, now);

    const incoming: IncomingChallenge = {
      challengeId,
      fromUid: fromAuth.uid,
      fromName: safeName,
      fromElo: safeElo,
      variant,
      expiresAt
    };

    for (const targetWs of targetSockets) {
      safeSend(targetWs, {
        type: 'CHALLENGE_RECEIVED',
        challenge: incoming
      });
    }

    safeSend(fromSocket, {
      type: 'CHALLENGE_STATUS',
      challengeId,
      status: 'sent'
    });

    return challengeId;
  }

  public respondChallenge(params: {
    targetSocket: ClientSocket;
    targetAuth: VerifiedFirebaseUser;
    challengeId: string;
    accept: boolean;
    now?: number;
  }): AcceptedChallengeMatch | null {
    const { targetSocket, targetAuth, challengeId, accept } = params;
    const now = params.now ?? Date.now();
    this.pruneExpired(now);

    const challenge = this.challenges.get(challengeId);
    if (!challenge || challenge.targetUid !== targetAuth.uid) {
      safeSend(targetSocket, {
        type: 'CHALLENGE_STATUS',
        challengeId,
        status: 'expired',
        message: 'Lời thách đấu đã hết hạn hoặc không tồn tại.'
      });
      return null;
    }

    this.challenges.delete(challengeId);

    if (now > challenge.expiresAt) {
      safeSend(targetSocket, {
        type: 'CHALLENGE_STATUS',
        challengeId,
        status: 'expired',
        message: 'Lời thách đấu đã hết hạn.'
      });
      safeSend(challenge.fromSocket, {
        type: 'CHALLENGE_STATUS',
        challengeId,
        status: 'expired',
        message: 'Lời thách đấu đã hết hạn.'
      });
      return null;
    }

    if (!accept) {
      safeSend(challenge.fromSocket, {
        type: 'CHALLENGE_STATUS',
        challengeId,
        status: 'declined',
        message: 'Đối thủ đã từ chối lời thách đấu.'
      });
      return null;
    }

    const challengerStillOnline =
      this.socketToUid.get(challenge.fromSocket) === challenge.fromUid &&
      this.isSocketOpen(challenge.fromSocket);

    if (!challengerStillOnline) {
      safeSend(targetSocket, {
        type: 'CHALLENGE_STATUS',
        challengeId,
        status: 'unavailable',
        message: 'Người thách đấu đã rời khỏi phòng chờ.'
      });
      return null;
    }

    return {
      challengeId,
      challengerSocket: challenge.fromSocket,
      challengerAuth: challenge.fromAuth,
      challengerName: challenge.fromName,
      challengerElo: challenge.fromElo,
      targetSocket,
      targetAuth,
      variant: challenge.variant
    };
  }

  public pruneExpired(now: number = Date.now()): void {
    for (const [challengeId, challenge] of this.challenges.entries()) {
      if (now > challenge.expiresAt) {
        this.challenges.delete(challengeId);
        safeSend(challenge.fromSocket, {
          type: 'CHALLENGE_STATUS',
          challengeId,
          status: 'expired',
          message: 'Lời thách đấu đã hết hạn.'
        });
      }
    }
    for (const [uid, entry] of this.acceptedFriendsCache.entries()) {
      if (now - entry.fetchedAt >= FRIENDS_CACHE_TTL_MS) {
        this.acceptedFriendsCache.delete(uid);
      }
    }
    for (const [key, lastSentAt] of this.challengeCooldowns.entries()) {
      if (now - lastSentAt >= CHALLENGE_COOLDOWN_MS) {
        this.challengeCooldowns.delete(key);
      }
    }
  }

  public evictUser(uid: string): ClientSocket[] {
    const affected: ClientSocket[] = [];
    const sockets = this.uidToSockets.get(uid);
    if (sockets) {
      for (const ws of sockets) {
        affected.push(ws);
        this.socketToUid.delete(ws);
      }
      this.uidToSockets.delete(uid);
    }
    this.acceptedFriendsCache.delete(uid);
    for (const entry of this.acceptedFriendsCache.values()) {
      entry.friends.delete(uid);
    }
    for (const [challengeId, challenge] of this.challenges.entries()) {
      if (challenge.fromUid === uid || challenge.targetUid === uid) {
        this.challenges.delete(challengeId);
      }
    }
    return affected;
  }

  public clear(): void {
    this.uidToSockets.clear();
    this.socketToUid.clear();
    this.challenges.clear();
    this.acceptedFriendsCache.clear();
    this.challengeCooldowns.clear();
  }
}
