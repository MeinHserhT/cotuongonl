import { GameVariant, getRankTier } from '../lib/xiangqi-types';
import { LeaderboardEntry } from '../lib/multiplayer-types';
import { clampElo, MAX_LEADERBOARD_ENTRIES } from './security';

export function calculateEloDelta(ratingA: number, ratingB: number, scoreA: number): number {
  const K = 32;
  const expectedA = 1 / (1 + Math.pow(10, (ratingB - ratingA) / 400));
  return Math.round(K * (scoreA - expectedA));
}

export class LeaderboardStore {
  private standardMap = new Map<string, LeaderboardEntry>();
  private jieqiMap = new Map<string, LeaderboardEntry>();

  public getLeaderboard(variant?: GameVariant): LeaderboardEntry[] {
    const sortEntries = (entries: LeaderboardEntry[], v: GameVariant): LeaderboardEntry[] => {
      const sorted = [...entries].sort((a, b) => b.elo - a.elo || b.wins - a.wins);
      return sorted.slice(0, 15).map((item, idx) => ({ ...item, variant: v, rank: idx + 1 }));
    };

    if (variant === 'jieqi') {
      return sortEntries(Array.from(this.jieqiMap.values()), 'jieqi');
    }
    if (variant === 'standard') {
      return sortEntries(Array.from(this.standardMap.values()), 'standard');
    }

    const listStd = sortEntries(Array.from(this.standardMap.values()), 'standard');
    const listJq = sortEntries(Array.from(this.jieqiMap.values()), 'jieqi');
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
    const targetMap = variant === 'jieqi' ? this.jieqiMap : this.standardMap;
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
