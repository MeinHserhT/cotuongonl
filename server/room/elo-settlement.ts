import { type GameVariant, type PieceColor, getRankTier } from '../../lib/xiangqi-types';
import type { ServerMessage } from '../../lib/multiplayer-types';
import {
  type ClientSocket,
  MAX_RANKED_PAIR_MATCHES_PER_HOUR,
  MIN_RANKED_PLIES,
  clampElo,
  safeSend
} from '../security';
import { type LeaderboardStore, calculateEloDelta } from '../leaderboard';
import { logEvent, serializeSafeError } from '../logger';
import type { InternalRoom } from './room-types';
import type { RoomAuthManager } from './room-auth';

const RANKED_PAIR_WINDOW_MS = 60 * 60 * 1000;
const MAX_RANKED_PAIR_KEYS = 5000;

export class RankedPairRateLimiter {
  private readonly pairMatches = new Map<string, number[]>();

  private getPairKey(uidA: string, uidB: string): string {
    return uidA < uidB ? `${uidA}:${uidB}` : `${uidB}:${uidA}`;
  }

  public canSettleAndRecord(uidA: string, uidB: string, now: number = Date.now()): boolean {
    const key = this.getPairKey(uidA, uidB);
    const cutoff = now - RANKED_PAIR_WINDOW_MS;
    const prev = this.pairMatches.get(key) ?? [];
    const recent = prev.filter((ts) => ts > cutoff);

    if (recent.length >= MAX_RANKED_PAIR_MATCHES_PER_HOUR) {
      this.pairMatches.set(key, recent);
      return false;
    }

    if (!this.pairMatches.has(key) && this.pairMatches.size >= MAX_RANKED_PAIR_KEYS) {
      this.prune(now);
      while (this.pairMatches.size >= MAX_RANKED_PAIR_KEYS) {
        const oldestKey = this.pairMatches.keys().next().value;
        if (oldestKey === undefined) break;
        this.pairMatches.delete(oldestKey);
      }
    }

    recent.push(now);
    this.pairMatches.delete(key);
    this.pairMatches.set(key, recent);
    return true;
  }

  public prune(now: number = Date.now()): void {
    const cutoff = now - RANKED_PAIR_WINDOW_MS;
    for (const [key, timestamps] of this.pairMatches.entries()) {
      const recent = timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) {
        this.pairMatches.delete(key);
      } else if (recent.length !== timestamps.length) {
        this.pairMatches.set(key, recent);
      }
    }
  }

  public clear(): void {
    this.pairMatches.clear();
  }
}

const defaultRankedPairLimiter = new RankedPairRateLimiter();

export interface SettleMatchEloParams {
  room: InternalRoom;
  winner: PieceColor | 'draw';
  auth: RoomAuthManager;
  leaderboard: LeaderboardStore;
  pendingWrites: Set<Promise<void>>;
  isHttpSocket: (ws: ClientSocket) => boolean;
  isDecisiveBoardResult?: boolean;
  pairLimiter?: RankedPairRateLimiter;
  now?: number;
}

export function settleRoomMatchElo({
  room,
  winner,
  auth,
  leaderboard,
  pendingWrites,
  isHttpSocket,
  isDecisiveBoardResult = false,
  pairLimiter,
  now = Date.now()
}: SettleMatchEloParams): void {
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

  const adapter = auth.getAdapter();
  const canPersistRanked = Boolean(
    adapter &&
    redPlayerRef?.uid &&
    blackPlayerRef?.uid &&
    !redPlayerRef.isAnonymous &&
    !blackPlayerRef.isAnonymous
  );
  if (!canPersistRanked || !adapter || !redPlayerRef?.uid || !blackPlayerRef?.uid) {
    room.redEloDelta = 0;
    room.blackEloDelta = 0;
    return;
  }

  if (!isDecisiveBoardResult && room.moveHistory.length < MIN_RANKED_PLIES) {
    room.redEloDelta = 0;
    room.blackEloDelta = 0;
    return;
  }

  const activeLimiter = pairLimiter ?? defaultRankedPairLimiter;
  if (!activeLimiter.canSettleAndRecord(redPlayerRef.uid, blackPlayerRef.uid, now)) {
    room.redEloDelta = 0;
    room.blackEloDelta = 0;
    return;
  }

  const variant: GameVariant = room.variant || 'standard';
  const rScore = winner === 'r' ? 1 : winner === 'draw' ? 0.5 : 0;
  const delta = calculateEloDelta(room.redElo, room.blackElo, rScore);
  room.redEloDelta = delta;
  room.blackEloDelta = -delta;

  const redBoardKey = `uid:${redPlayerRef.uid}`;
  const blackBoardKey = `uid:${blackPlayerRef.uid}`;
  const prevRedBoardSnapshot = leaderboard.getPlayerEntrySnapshot(redBoardKey, variant);
  const prevBlackBoardSnapshot = leaderboard.getPlayerEntrySnapshot(blackBoardKey, variant);

  const prevRedElo = clampElo(redPlayerRef.elo);
  const prevRedTier = redPlayerRef.rankTier;
  redPlayerRef.elo = clampElo(prevRedElo + delta);
  redPlayerRef.rankTier = getRankTier(redPlayerRef.elo).tier;
  auth.updateCachedSocketVerifiedElo(
    redPlayerRef.ws,
    redPlayerRef.uid,
    variant,
    redPlayerRef.elo
  );
  leaderboard.updatePlayer(
    redBoardKey,
    redPlayerRef.name,
    winner === 'r',
    winner === 'draw',
    delta,
    variant,
    prevRedElo
  );

  const prevBlackElo = clampElo(blackPlayerRef.elo);
  const prevBlackTier = blackPlayerRef.rankTier;
  blackPlayerRef.elo = clampElo(prevBlackElo - delta);
  blackPlayerRef.rankTier = getRankTier(blackPlayerRef.elo).tier;
  auth.updateCachedSocketVerifiedElo(
    blackPlayerRef.ws,
    blackPlayerRef.uid,
    variant,
    blackPlayerRef.elo
  );
  leaderboard.updatePlayer(
    blackBoardKey,
    blackPlayerRef.name,
    winner === 'b',
    winner === 'draw',
    -delta,
    variant,
    prevBlackElo
  );

  const roomCode = room.roomCode;
  const matchId = `${roomCode}_${room.matchIndex}_${room.matchStartedAt || room.createdAt}`;
  const durationSeconds = Math.max(
    0,
    Math.round((now - (room.matchStartedAt || room.createdAt)) / 1000)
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
    isAnonymous: Boolean(redPlayerRef.isAnonymous)
  };
  const blackInput = {
    uid: blackPlayerRef.uid,
    name: blackPlayerRef.name,
    email: blackPlayerRef.email ?? null,
    photoURL: blackPlayerRef.photoURL ?? null,
    isAnonymous: Boolean(blackPlayerRef.isAnonymous)
  };

  const settledMatchIndex = room.matchIndex;
  const settledRedElo = redPlayerRef.elo;
  const settledBlackElo = blackPlayerRef.elo;

  const rollbackOptimisticElo = () => {
    leaderboard.restorePlayerEntry(redBoardKey, variant, prevRedBoardSnapshot);
    leaderboard.restorePlayerEntry(blackBoardKey, variant, prevBlackBoardSnapshot);
    auth.invalidateVerifiedUidElo(redInput.uid);
    auth.invalidateVerifiedUidElo(blackInput.uid);

    if (room.matchIndex === settledMatchIndex) {
      room.redEloDelta = 0;
      room.blackEloDelta = 0;
      redPlayerRef.elo = prevRedElo;
      redPlayerRef.rankTier = prevRedTier;
      blackPlayerRef.elo = prevBlackElo;
      blackPlayerRef.rankTier = prevBlackTier;
      auth.updateCachedSocketVerifiedElo(redPlayerRef.ws, redInput.uid, variant, prevRedElo);
      auth.updateCachedSocketVerifiedElo(blackPlayerRef.ws, blackInput.uid, variant, prevBlackElo);
    }
  };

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
      if (!persisted) {
        rollbackOptimisticElo();
        logEvent('warn', 'elo.persist_declined', { match_id: matchId, variant }, 'cotuongonl-ws');
        return;
      }

      auth.invalidateVerifiedUidElo(redInput.uid);
      auth.invalidateVerifiedUidElo(blackInput.uid);

      const reconcilePersistedSocket = (
        playerRef: typeof redPlayerRef,
        uid: string,
        settledElo: number
      ) => {
        if (!playerRef.ws || auth.getVerifiedAuth(playerRef.ws)?.uid !== uid) return;
        if (isHttpSocket(playerRef.ws)) {
          auth.clearSocketVerifiedElo(playerRef.ws);
        } else if (room.matchIndex === settledMatchIndex) {
          auth.updateCachedSocketVerifiedElo(playerRef.ws, uid, variant, settledElo);
        }
      };

      reconcilePersistedSocket(redPlayerRef, redInput.uid, settledRedElo);
      reconcilePersistedSocket(blackPlayerRef, blackInput.uid, settledBlackElo);

      const notifyMsg: ServerMessage = {
        type: 'ELO_PERSISTED',
        roomCode,
        matchId
      };
      if (
        redPlayerRef.ws &&
        redPlayerRef.connected &&
        auth.getVerifiedAuth(redPlayerRef.ws)?.uid === redInput.uid
      ) {
        safeSend(redPlayerRef.ws, notifyMsg);
      }
      if (
        blackPlayerRef.ws &&
        blackPlayerRef.connected &&
        auth.getVerifiedAuth(blackPlayerRef.ws)?.uid === blackInput.uid
      ) {
        safeSend(blackPlayerRef.ws, notifyMsg);
      }
    } catch (err) {
      rollbackOptimisticElo();
      logEvent(
        'warn',
        'elo.persist_failed',
        { match_id: matchId, variant, ...serializeSafeError(err) },
        'cotuongonl-ws'
      );
    }
  })();

  pendingWrites.add(writePromise);
  void writePromise.finally(() => {
    pendingWrites.delete(writePromise);
  });
}
