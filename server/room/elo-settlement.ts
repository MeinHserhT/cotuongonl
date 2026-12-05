import { type GameVariant, type PieceColor, getRankTier } from '../../lib/xiangqi-types';
import type { ServerMessage } from '../../lib/multiplayer-types';
import { type ClientSocket, clampElo, safeSend } from '../security';
import { type LeaderboardStore, calculateEloDelta } from '../leaderboard';
import type { InternalRoom } from './room-types';
import type { RoomAuthManager } from './room-auth';

export interface SettleMatchEloParams {
  room: InternalRoom;
  winner: PieceColor | 'draw';
  auth: RoomAuthManager;
  leaderboard: LeaderboardStore;
  pendingWrites: Set<Promise<void>>;
  isHttpSocket: (ws: ClientSocket) => boolean;
}

export function settleRoomMatchElo({
  room,
  winner,
  auth,
  leaderboard,
  pendingWrites,
  isHttpSocket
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
  const canPersistRanked = Boolean(adapter && redPlayerRef?.uid && blackPlayerRef?.uid);

  const variant: GameVariant = room.variant || 'standard';
  const rScore = winner === 'r' ? 1 : winner === 'draw' ? 0.5 : 0;
  const delta = calculateEloDelta(room.redElo, room.blackElo, rScore);
  room.redEloDelta = delta;
  room.blackEloDelta = -delta;

  if (room.redPlayer) {
    // Verified accounts do not mutate Elo unless both players are verified and persisted.
    if (room.redPlayer.uid && !canPersistRanked) {
      room.redEloDelta = 0;
    } else {
      const prevRedElo = clampElo(room.redPlayer.elo);
      room.redPlayer.elo = clampElo(prevRedElo + delta);
      room.redPlayer.rankTier = getRankTier(room.redPlayer.elo).tier;
      if (canPersistRanked) {
        auth.updateCachedSocketVerifiedElo(
          room.redPlayer.ws,
          room.redPlayer.uid,
          variant,
          room.redPlayer.elo
        );
      }
      const redKey = room.redPlayer.uid
        ? `uid:${room.redPlayer.uid}`
        : `local:${room.redPlayer.id}`;
      leaderboard.updatePlayer(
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
        auth.updateCachedSocketVerifiedElo(
          room.blackPlayer.ws,
          room.blackPlayer.uid,
          variant,
          room.blackPlayer.elo
        );
      }
      const blackKey = room.blackPlayer.uid
        ? `uid:${room.blackPlayer.uid}`
        : `local:${room.blackPlayer.id}`;
      leaderboard.updatePlayer(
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

  if (!canPersistRanked || !adapter || !redPlayerRef?.uid || !blackPlayerRef?.uid) {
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
      if (!persisted) return;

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
    } catch {
      console.warn('[RoomManager] Failed to persist ranked match Elo.');
    }
  })();

  pendingWrites.add(writePromise);
  void writePromise.finally(() => {
    pendingWrites.delete(writePromise);
  });
}
