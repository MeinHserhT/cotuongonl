import { randomBytes } from 'node:crypto';
import type { GameVariant } from '../../lib/xiangqi-types';
import type { FriendOnlineStatus, IncomingChallenge } from '../../lib/multiplayer-types';
import { type ClientSocket, clampElo, safeSend } from '../security';
import type { VerifiedFirebaseUser } from '../firebase-admin';

export const CHALLENGE_TTL_MS = 45_000;
const MAX_ACTIVE_CHALLENGES = 500;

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

  private isSocketOpen(ws: ClientSocket): boolean {
    return typeof ws.readyState !== 'number' || ws.readyState === 1;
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
    const statuses: Record<string, FriendOnlineStatus> = {};
    for (const uid of friendUids) {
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
  }

  public clear(): void {
    this.uidToSockets.clear();
    this.socketToUid.clear();
    this.challenges.clear();
  }
}
