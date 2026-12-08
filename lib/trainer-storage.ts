export interface DailyStreakState {
  currentStreak: number;
  bestStreak: number;
  lastSolvedDate: string | null; // YYYY-MM-DD
}

const SOLVED_PUZZLES_KEY = 'cotuong_trainer_solved_puzzles';
const DAILY_STREAK_KEY = 'cotuong_trainer_daily_streak';
const MASTERED_OPENINGS_KEY = 'cotuong_trainer_mastered_openings';

const DEFAULT_STREAK: DailyStreakState = {
  currentStreak: 0,
  bestStreak: 0,
  lastSolvedDate: null,
};

export function getLocalDateKey(date?: Date): string {
  const d = date ?? new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getYesterdayDateKey(date?: Date): string {
  const d = date ?? new Date();
  const yesterday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 1);
  return getLocalDateKey(yesterday);
}

function readStringList(key: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const unique = new Set<string>();
    for (const item of parsed) {
      if (typeof item === 'string' && item.trim().length > 0) {
        unique.add(item);
      }
    }
    return Array.from(unique);
  } catch {
    return [];
  }
}

function writeJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or privacy-mode storage errors
  }
}

export function loadSolvedPuzzles(): string[] {
  return readStringList(SOLVED_PUZZLES_KEY);
}

export function loadDailyStreak(): DailyStreakState {
  if (typeof window === 'undefined') return { ...DEFAULT_STREAK };
  try {
    const raw = window.localStorage.getItem(DAILY_STREAK_KEY);
    if (!raw) return { ...DEFAULT_STREAK };
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_STREAK };
    const rec = parsed as Record<string, unknown>;
    const storedCurrent =
      typeof rec.currentStreak === 'number' && Number.isFinite(rec.currentStreak) && rec.currentStreak >= 0
        ? Math.floor(rec.currentStreak)
        : 0;
    const storedBest =
      typeof rec.bestStreak === 'number' && Number.isFinite(rec.bestStreak) && rec.bestStreak >= 0
        ? Math.floor(rec.bestStreak)
        : 0;
    const lastSolvedDate =
      typeof rec.lastSolvedDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(rec.lastSolvedDate)
        ? rec.lastSolvedDate
        : null;

    const todayKey = getLocalDateKey();
    const yesterdayKey = getYesterdayDateKey();
    const isStreakAlive = lastSolvedDate === todayKey || lastSolvedDate === yesterdayKey;

    return {
      currentStreak: isStreakAlive ? storedCurrent : 0,
      bestStreak: Math.max(storedBest, isStreakAlive ? storedCurrent : 0),
      lastSolvedDate,
    };
  } catch {
    return { ...DEFAULT_STREAK };
  }
}

export function markPuzzleSolved(
  puzzleId: string,
  isDaily: boolean = false
): { solvedIds: string[]; streak: DailyStreakState } {
  const solvedIds = loadSolvedPuzzles();
  if (puzzleId && !solvedIds.includes(puzzleId)) {
    solvedIds.push(puzzleId);
    writeJson(SOLVED_PUZZLES_KEY, solvedIds);
  }

  let streak = loadDailyStreak();
  if (isDaily) {
    const todayKey = getLocalDateKey();
    const yesterdayKey = getYesterdayDateKey();

    if (streak.lastSolvedDate === todayKey) {
      // Already counted for today
      if (streak.currentStreak === 0) {
        streak = {
          currentStreak: 1,
          bestStreak: Math.max(streak.bestStreak, 1),
          lastSolvedDate: todayKey,
        };
        writeJson(DAILY_STREAK_KEY, streak);
      }
    } else if (streak.lastSolvedDate === yesterdayKey) {
      const nextCurrent = streak.currentStreak + 1;
      streak = {
        currentStreak: nextCurrent,
        bestStreak: Math.max(streak.bestStreak, nextCurrent),
        lastSolvedDate: todayKey,
      };
      writeJson(DAILY_STREAK_KEY, streak);
    } else {
      streak = {
        currentStreak: 1,
        bestStreak: Math.max(streak.bestStreak, 1),
        lastSolvedDate: todayKey,
      };
      writeJson(DAILY_STREAK_KEY, streak);
    }
  }

  return { solvedIds, streak };
}

export function loadMasteredOpenings(): string[] {
  return readStringList(MASTERED_OPENINGS_KEY);
}

export function markOpeningMastered(openingId: string): string[] {
  const mastered = loadMasteredOpenings();
  if (openingId && !mastered.includes(openingId)) {
    mastered.push(openingId);
    writeJson(MASTERED_OPENINGS_KEY, mastered);
  }
  return mastered;
}
