'use client';

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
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
import { handleRovingKeyDown } from '@/hooks/useRovingFocus';

export interface PuzzleCatalogClientProps {
  puzzles: XiangqiPuzzle[];
}

type DifficultyFilter = 'all' | PuzzleDifficulty;

const DIFFICULTY_TABS: Array<{ id: DifficultyFilter; label: string }> = [
  { id: 'all', label: 'Tất cả' },
  { id: 'easy', label: 'Dễ (1 nước)' },
  { id: 'medium', label: 'Trung bình (2 nước)' },
  { id: 'hard', label: 'Khó (3 nước)' },
];

function parseDifficultyParam(raw: string | null): DifficultyFilter {
  if (raw === 'easy' || raw === 'medium' || raw === 'hard') return raw;
  return 'all';
}

const DIFFICULTY_META: Record<
  PuzzleDifficulty,
  { label: string; textClass: string }
> = {
  easy: {
    label: 'Dễ (1 nước)',
    textClass: 'text-[var(--text-success)]',
  },
  medium: {
    label: 'Trung bình (2 nước)',
    textClass: 'text-[var(--text-warning)]',
  },
  hard: {
    label: 'Khó (3 nước)',
    textClass: 'text-[var(--text-danger)]',
  },
};

export const PuzzleCatalogClient: React.FC<PuzzleCatalogClientProps> = ({
  puzzles,
}) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const baseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [filter, setFilter] = useState<DifficultyFilter>(() =>
    parseDifficultyParam(searchParams.get('difficulty'))
  );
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
    const paramFilter = parseDifficultyParam(searchParams.get('difficulty'));
    setFilter(paramFilter);
  }, [searchParams]);

  const handleSelectFilter = useCallback(
    (next: DifficultyFilter) => {
      setFilter(next);
      const nextParams = new URLSearchParams(searchParams.toString());
      if (next === 'all') {
        nextParams.delete('difficulty');
      } else {
        nextParams.set('difficulty', next);
      }
      const query = nextParams.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams]
  );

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
  const activeTabId = `${baseId}-tab-${filter}`;
  const panelId = `${baseId}-panel`;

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
              <h2
                id="daily-puzzle-heading"
                className="font-heading text-xl sm:text-2xl font-bold text-[var(--text-primary)] leading-snug"
              >
                Thế cờ hôm nay: {dailyPuzzle.title}
              </h2>

              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-[length:var(--text-step-sm)] text-[var(--text-secondary)]">
                <span className={`font-semibold ${DIFFICULTY_META[dailyPuzzle.difficulty].textClass}`}>
                  {DIFFICULTY_META[dailyPuzzle.difficulty].label}
                </span>
                {dailyPuzzle.category.toLowerCase() !== dailyPuzzle.title.toLowerCase() && (
                  <>
                    <span aria-hidden="true" className="text-[var(--text-muted)]">
                      ·
                    </span>
                    <span>{dailyPuzzle.category}</span>
                  </>
                )}
                {isDailySolved && (
                  <>
                    <span aria-hidden="true" className="text-[var(--text-muted)]">
                      ·
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-success)]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>Đã hoàn thành</span>
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-semibold text-[var(--text-secondary)] tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-[var(--text-accent)]">
                  <Flame className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Chuỗi ngày: {streak.currentStreak}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
                  <Trophy className="w-4 h-4 shrink-0 text-[var(--text-victory)]" aria-hidden="true" />
                  <span>Kỷ lục: {streak.bestStreak}</span>
                </span>
              </div>
            </div>

            <div className="shrink-0">
              <Link
                href={`/co-the/${dailyPuzzle.slug}?daily=1`}
                className="ui-ease min-h-[44px] w-full md:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-[length:var(--text-step-body)] whitespace-nowrap active:scale-[var(--press-scale)] transition-[background-color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                <span>{isDailySolved ? 'Giải lại thế hôm nay' : 'Giải thế hôm nay'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Progress Bar, Filter Tabs & Catalog Grid */}
      <section aria-labelledby="puzzle-catalog-heading" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <h2
            id="puzzle-catalog-heading"
            className="font-heading font-bold text-[length:var(--text-step-heading)] tracking-[-0.015em] text-[var(--text-primary)]"
          >
            Danh sách {puzzles.length} thế cờ
          </h2>

          <div className="w-full sm:w-64 space-y-1.5">
            <div className="flex items-center justify-between text-[13px] text-[var(--text-muted)] tabular-nums">
              <span>Tiến độ luyện tập</span>
              <span className="font-semibold text-[var(--text-secondary)]">
                {solvedCount}/{puzzles.length} ({solvedPercent}%)
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Số thế cờ đã giải"
              aria-valuenow={solvedCount}
              aria-valuemin={0}
              aria-valuemax={puzzles.length}
              className="w-full h-2.5 rounded-full bg-[var(--bg-surface-active)] overflow-hidden"
            >
              <div
                className="h-full w-full origin-left rounded-full bg-[var(--accent)] transition-transform duration-[var(--dur-base)] ease-[var(--ease-out-smooth)]"
                style={{ transform: `scaleX(${solvedPercent / 100})` }}
              />
            </div>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Lọc thế cờ theo độ khó"
          className="flex items-center gap-1.5 p-1 rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] overflow-x-auto scrollbar-none"
        >
          {DIFFICULTY_TABS.map((tab, idx) => {
            const isSelected = filter === tab.id;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[idx] = el;
                }}
                id={`${baseId}-tab-${tab.id}`}
                type="button"
                role="tab"
                tabIndex={isSelected ? 0 : -1}
                aria-selected={isSelected}
                aria-controls={panelId}
                onKeyDown={(e) =>
                  handleRovingKeyDown(e, {
                    index: idx,
                    count: DIFFICULTY_TABS.length,
                    onSelect: (nextIdx) => {
                      handleSelectFilter(DIFFICULTY_TABS[nextIdx].id);
                      tabRefs.current[nextIdx]?.focus({ preventScroll: true });
                    }
                  })
                }
                onClick={() => handleSelectFilter(tab.id)}
                className={`ui-ease min-h-[44px] flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-[var(--radius-sm)] border text-[length:var(--text-step-sm)] font-semibold whitespace-nowrap shrink-0 transition-[color,background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ${
                  isSelected
                    ? 'border-[var(--border-strong)] bg-[var(--bg-surface-active)] text-[var(--text-accent)]'
                    : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-surface-active)]'
                }`}
              >
                <span>{tab.label}</span>
                <span className="text-[13px] tabular-nums">
                  ({countsByDifficulty[tab.id]})
                </span>
              </button>
            );
          })}
        </div>

        {/* Responsive Puzzle Grid */}
        <div id={panelId} role="tabpanel" aria-labelledby={activeTabId}>
          {filteredPuzzles.length === 0 ? (
            <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-8 text-center space-y-2">
              <p className="text-[length:var(--text-step-body)] font-semibold text-[var(--text-primary)]">
                Chưa có thế cờ nào thuộc mức độ này
              </p>
              <button
                type="button"
                onClick={() => handleSelectFilter('all')}
                className="ui-ease min-h-[44px] px-4 py-2 rounded-[var(--radius-sm)] border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] text-[length:var(--text-step-sm)] font-semibold text-[var(--text-accent)] whitespace-nowrap"
              >
                Xem tất cả thế cờ
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPuzzles.map((puzzle) => {
                const isSolved = solvedSet.has(puzzle.id);
                const diffMeta = DIFFICULTY_META[puzzle.difficulty];
                const showCategory =
                  puzzle.category.toLowerCase() !== puzzle.title.toLowerCase();

                return (
                <Link
                  key={puzzle.id}
                  href={`/co-the/${puzzle.slug}`}
                  className="group rounded-[var(--radius-md)] border border-[var(--border-default)] hover:border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-elevated)] p-4 sm:p-5 flex flex-col justify-between gap-4 transition-[border-color,background-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] ui-ease"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-heading text-base sm:text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--text-accent)] transition-[color] duration-[var(--dur-fast)] leading-snug">
                        {puzzle.title}
                      </h3>

                      {isSolved && (
                        <span className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--text-success)] shrink-0">
                          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>Đã giải</span>
                        </span>
                      )}
                    </div>

                    <p className="text-[13px] text-[var(--text-muted)] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className={`font-semibold ${diffMeta.textClass}`}>{diffMeta.label}</span>
                      {showCategory && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{puzzle.category}</span>
                        </>
                      )}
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
          )}
        </div>
      </section>
    </div>
  );
};
