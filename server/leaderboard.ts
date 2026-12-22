import { GameVariant, getRankTier } from '../lib/xiangqi-types';
import { LeaderboardEntry } from '../lib/multiplayer-types';
import { clampElo, MAX_LEADERBOARD_ENTRIES } from './security';

export function calculateEloDelta(ratingA: number, ratingB: number, scoreA: number): number {
  const K = 32;
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  return Math.round(K * (scoreA - expectedA));
}

export const FIRESTORE_LEADERBOARD_CACHE_TTL_MS = 60_000;
const LEADERBOARD_DISPLAY_LIMIT = 20;

export interface InternalLeaderboardEntry extends LeaderboardEntry {
  uid?: string;
}

interface CachedFirestoreLeaderboard {
  entries: InternalLeaderboardEntry[];
  fetchedAt: number;
}

export class LeaderboardStore {
  private standardMap = new Map<string, InternalLeaderboardEntry>();
  private jieqiMap = new Map<string, InternalLeaderboardEntry>();
  private firestoreCache: Record<GameVariant, CachedFirestoreLeaderboard | null> = {
    standard: null,
    jieqi: null
  };

  public setFirestoreLeaderboard(
    variant: GameVariant,
    entries: InternalLeaderboardEntry[] | null,
    now: number = Date.now()
  ): void {
    if (!entries || entries.length === 0) {
      this.firestoreCache[variant] = { entries: [], fetchedAt: now };
      return;
    }
    this.firestoreCache[variant] = {
      entries: entries.map((e) => ({ ...e, variant })),
      fetchedAt: now
    };
  }

  public isFirestoreCacheStale(variant: GameVariant, now: number = Date.now()): boolean {
    const cached = this.firestoreCache[variant];
    if (!cached) return true;
    return now - cached.fetchedAt >= FIRESTORE_LEADERBOARD_CACHE_TTL_MS;
  }

  public clearFirestoreCache(): void {
    this.firestoreCache.standard = null;
    this.firestoreCache.jieqi = null;
  }

  public removeUser(uid: string): void {
    const cleanUid = typeof uid === 'string' ? uid.trim() : '';
    if (!cleanUid) return;
    const key = `uid:${cleanUid}`;
    this.standardMap.delete(key);
    this.jieqiMap.delete(key);
    for (const variant of ['standard', 'jieqi'] as const) {
      const cached = this.firestoreCache[variant];
      if (cached) {
        cached.entries = cached.entries.filter((entry) => entry.uid !== cleanUid);
      }
    }
  }

  public getPlayerEntrySnapshot(
    key: string,
    variant: GameVariant = 'standard'
  ): InternalLeaderboardEntry | undefined {
    const targetMap = variant === 'jieqi' ? this.jieqiMap : this.standardMap;
    const entry = targetMap.get(key);
    return entry ? { ...entry } : undefined;
  }

  public restorePlayerEntry(
    key: string,
    variant: GameVariant = 'standard',
    snapshot: InternalLeaderboardEntry | undefined
  ): void {
    const targetMap = variant === 'jieqi' ? this.jieqiMap : this.standardMap;
    if (snapshot) {
      targetMap.set(key, { ...snapshot });
    } else {
      targetMap.delete(key);
    }
  }

  private buildVariantLeaderboard(v: GameVariant): LeaderboardEntry[] {
    const targetMap = v === 'jieqi' ? this.jieqiMap : this.standardMap;
    const cached = this.firestoreCache[v];
    const firestoreEntries = cached?.entries ?? [];

    let combined: InternalLeaderboardEntry[];
    if (firestoreEntries.length > 0) {
      const mergedByUid = new Map<string, InternalLeaderboardEntry>();
      firestoreEntries.forEach((entry, idx) => {
        const cleanUid = typeof entry.uid === 'string' ? entry.uid.trim() : '';
        const key = cleanUid ? `uid:${cleanUid}` : `fs:${idx}`;
        if (!mergedByUid.has(key)) {
          mergedByUid.set(key, { ...entry, variant: v });
        }
      });
      for (const [mapKey, memEntry] of targetMap.entries()) {
        const cleanUid = typeof memEntry.uid === 'string' ? memEntry.uid.trim() : '';
        const key = cleanUid ? `uid:${cleanUid}` : mapKey;
        const existing = mergedByUid.get(key);
        if (!existing) {
          mergedByUid.set(key, { ...memEntry, variant: v });
        } else {
          const existingGames = existing.wins + existing.losses + existing.draws;
          const memGames = memEntry.wins + memEntry.losses + memEntry.draws;
          if (memGames > existingGames || memEntry.elo > existing.elo) {
            mergedByUid.set(key, { ...memEntry, variant: v });
          }
        }
      }
      combined = Array.from(mergedByUid.values());
    } else {
      combined = Array.from(targetMap.values());
    }

    const sorted = [...combined].sort((a, b) => b.elo - a.elo || b.wins - a.wins);
    return sorted.slice(0, LEADERBOARD_DISPLAY_LIMIT).map((item, idx) => ({
      rank: idx + 1,
      name: item.name,
      elo: item.elo,
      tier: item.tier,
      wins: item.wins,
      losses: item.losses,
      draws: item.draws,
      winRate: item.winRate,
      variant: v
    }));
  }

  public getLeaderboard(variant?: GameVariant): LeaderboardEntry[] {
    if (variant === 'jieqi') {
      return this.buildVariantLeaderboard('jieqi');
    }
    if (variant === 'standard') {
      return this.buildVariantLeaderboard('standard');
    }

    const listStd = this.buildVariantLeaderboard('standard');
    const listJq = this.buildVariantLeaderboard('jieqi');
    return [...listStd, ...listJq];
  }

  public updatePlayer(
    key: string,
    name: string,
    won: boolean,
    isDraw: boolean,
    eloDelta: number,
    variant: GameVariant = 'standard',
    initialBaseElo: number = 1200
  ): void {
    // Strictly allow verified uid:<uid> keys; never insert local:* guest entries.
    if (typeof key !== 'string' || !key.startsWith('uid:')) {
      return;
    }
    const uid = key.slice(4).trim();
    if (!uid) {
      return;
    }
    const normalizedKey = `uid:${uid}`;

    const targetMap = variant === 'jieqi' ? this.jieqiMap : this.standardMap;
    const baseElo = clampElo(initialBaseElo);
    const existing = targetMap.get(normalizedKey) || {
      uid,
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

    targetMap.set(normalizedKey, {
      ...existing,
      uid,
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
      let lowestEntry: InternalLeaderboardEntry | null = null;
      for (const [entryKey, entry] of targetMap.entries()) {
        if (
          !lowestEntry ||
          entry.elo < lowestEntry.elo ||
          (entry.elo === lowestEntry.elo && entry.wins < lowestEntry.wins)
        ) {
          lowestKey = entryKey;
          lowestEntry = entry;
        }
      }
      if (!lowestKey) break;
      targetMap.delete(lowestKey);
    }
  }
}
