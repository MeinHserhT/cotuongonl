'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  Flame,
  Trophy,
} from 'lucide-react';
import {
  PuzzleDifficulty,
  XiangqiPuzzle,
  getDailyPuzzle,
} from '@/lib/xiangqi-puzzles';
import {
  DailyStreakState,
  loadDailyStreak,
  loadSolvedPuzzles,
} from '@/lib/trainer-storage';

export interface PuzzleCatalogClientProps {
  puzzles: XiangqiPuzzle[];
}

type DifficultyFilter = 'all' | PuzzleDifficulty;

const DIFFICULTY_TABS: Array<{ id: DifficultyFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'easy', label: 'Dễ · 1 nước' },
  { id: 'medium', label: 'Trung bình · 2 nước' },
  { id: 'hard', label: 'Khó · 3 nước' },
];

const DIFFICULTY_META: Record<
  PuzzleDifficulty,
  { label: string; badgeClass: string }
> = {
  easy: {
    label: 'Dễ · 1 nước',
    badgeClass:
      'text-[var(--text-success)] border-[var(--text-success)]/35 bg-[var(--text-success)]/10',
  },
  medium: {
    label: 'Trung bình · 2 nước',
    badgeClass:
      'text-[var(--text-warning)] border-[var(--text-warning)]/35 bg-[var(--text-warning)]/10',
  },
  hard: {
    label: 'Khó · 3 nước',
    badgeClass:
      'text-[var(--text-danger)] border-[var(--text-danger)]/35 bg-[var(--text-danger)]/10',
  },
};

export const PuzzleCatalogClient: React.FC<PuzzleCatalogClientProps> = ({
  puzzles,
}) => {
  const [filter, setFilter] = useState<DifficultyFilter>('all');
  const [dailyPuzzle, setDailyPuzzle] = useState<XiangqiPuzzle | null>(
    puzzles[0] ?? null
  );
  const [solvedIds, setSolvedIds] = useState<string[]>([]);
  const [streak, setStreak] = useState<DailyStreakState>({
    currentStreak: 0,
    bestStreak: 0,
    lastSolvedDate: null,
  });

  useEffect(() => {
    setDailyPuzzle(getDailyPuzzle());
    setSolvedIds(loadSolvedPuzzles());
    setStreak(loadDailyStreak());
  }, []);

  const solvedSet = useMemo(() => new Set(solvedIds), [solvedIds]);

  const countsByDifficulty = useMemo(() => {
    const counts: Record<DifficultyFilter, number> = {
      all: puzzles.length,
      easy: 0,
      medium: 0,
      hard: 0,
    };
    for (const p of puzzles) {
      counts[p.difficulty] += 1;
    }
    return counts;
  }, [puzzles]);

  const filteredPuzzles = useMemo(() => {
    if (filter === 'all') return puzzles;
    return puzzles.filter((p) => p.difficulty === filter);
  }, [filter, puzzles]);

  const solvedCount = useMemo(
    () => puzzles.filter((p) => solvedSet.has(p.id)).length,
    [puzzles, solvedSet]
  );

  const solvedPercent =
    puzzles.length > 0 ? Math.round((solvedCount / puzzles.length) * 100) : 0;

  const isDailySolved = dailyPuzzle ? solvedSet.has(dailyPuzzle.id) : false;

  return (
    <div className="space-y-8">
      {/* Daily Featured Puzzle Card */}
      {dailyPuzzle && (
        <section
          aria-labelledby="daily-puzzle-heading"
          className="rounded-[var(--radius-lg)] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 sm:p-7 shadow-[var(--shadow-surface)]"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="space-y-2.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wide bg-[var(--accent)] text-[var(--text-inverse)]">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Thế cờ hôm nay</span>
                </span>

                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--bg-surface-active)] text-[var(--text-accent)] border border-[var(--border-default)] tabular-nums">
                  <Flame className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Chuỗi ngày: {streak.currentStreak}</span>
                </span>

                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--bg-surface-subtle)] text-[var(--text-secondary)] border border-[var(--border-subtle)] tabular-nums">
                  <Trophy className="w-3.5 h-3.5 shrink-0 text-[var(--text-victory)]" aria-hidden="true" />
                  <span>Kỷ lục: {streak.bestStreak}</span>
                </span>

                {isDailySolved && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--text-success)]/10 text-[var(--text-success)] border border-[var(--text-success)]/35">
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Đã hoàn thành</span>
                  </span>
                )}
              </div>

              <h2
                id="daily-puzzle-heading"
                className="font-heading text-xl sm:text-2xl font-bold text-[var(--text-primary)] leading-snug"
              >
                {dailyPuzzle.title}
              </h2>

              <div className="flex flex-wrap items-center gap-2 text-[length:var(--text-step-sm)] text-[var(--text-secondary)]">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                    DIFFICULTY_META[dailyPuzzle.difficulty].badgeClass
                  }`}
                >
                  {DIFFICULTY_META[dailyPuzzle.difficulty].label}
                </span>
                <span aria-hidden="true" className="text-[var(--text-muted)]">
                  ·
                </span>
                <span>{dailyPuzzle.category}</span>
              </div>
            </div>

            <div className="shrink-0">
              <Link
                href={`/co-the/${dailyPuzzle.slug}?daily=1`}
                className="ui-ease min-h-[44px] w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-[length:var(--text-step-body)] active:scale-[var(--press-scale)] transition-[background-color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                <span>{isDailySolved ? 'Giải lại thế hôm nay' : 'Giải thế hôm nay'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Progress Bar & Filter Tabs */}
      <div className="space-y-4">
        <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-[length:var(--text-step-sm)] font-semibold text-[var(--text-primary)]">
              Tiến độ luyện tập của bạn
            </p>
            <p className="text-xs text-[var(--text-muted)] tabular-nums">
              {solvedCount}/{puzzles.length} thế đã giải ({solvedPercent}%)
            </p>
          </div>

          <div
            role="progressbar"
            aria-label="Số thế cờ đã giải"
            aria-valuenow={solvedCount}
            aria-valuemin={0}
            aria-valuemax={puzzles.length}
            className="w-full sm:w-56 h-2.5 rounded-full bg-[var(--bg-surface-active)] overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-[var(--dur-base)] ease-[var(--ease-out-smooth)]"
              style={{ width: `${solvedPercent}%` }}
            />
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Lọc thế cờ theo độ khó"
          className="flex items-center gap-1.5 p-1 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-x-auto scrollbar-none"
        >
          {DIFFICULTY_TABS.map((tab) => {
            const isSelected = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setFilter(tab.id)}
                className={`ui-ease min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[var(--radius-sm)] border text-[length:var(--text-step-sm)] font-semibold whitespace-nowrap shrink-0 transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${
                  isSelected
                    ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                    : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-xs opacity-80 tabular-nums">
                  ({countsByDifficulty[tab.id]})
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Responsive Puzzle Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredPuzzles.map((puzzle) => {
          const isSolved = solvedSet.has(puzzle.id);
          const diffMeta = DIFFICULTY_META[puzzle.difficulty];
          const globalIndex = puzzles.findIndex((item) => item.id === puzzle.id) + 1;

          return (
            <Link
              key={puzzle.id}
              href={`/co-the/${puzzle.slug}`}
              className="group rounded-[var(--radius-md)] border border-[var(--border-default)] hover:border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-elevated)] p-4 sm:p-5 flex flex-col justify-between gap-4 transition-[border-color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${diffMeta.badgeClass}`}
                  >
                    {diffMeta.label}
                  </span>

                  {isSolved ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-success)]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Đã giải</span>
                    </span>
                  ) : (
                    <span className="text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                      #{String(globalIndex).padStart(2, '0')}
                    </span>
                  )}
                </div>

                <h3 className="font-heading text-base sm:text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] leading-snug">
                  {puzzle.title}
                </h3>

                <p className="text-[length:var(--text-step-sm)] text-[var(--text-muted)]">
                  {puzzle.category}
                </p>
              </div>

              <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)]">
                <span>{isSolved ? 'Ôn lại thế cờ' : 'Giải ngay'}</span>
                <ArrowRight
                  className="w-4 h-4 transition-transform duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
