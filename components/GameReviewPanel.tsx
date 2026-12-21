'use client';

import React, { useCallback, useId, useMemo } from 'react';
import {
  BarChart3,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Sparkles,
  X
} from 'lucide-react';
import {
  evalCpToRedPercent,
  formatEvalScore,
  type GameReviewSummary,
  type MoveClassification,
  type MoveReviewItem
} from '@/lib/game-review';

export interface GameReviewPanelProps {
  isReviewing: boolean;
  progress: { completed: number; total: number };
  summary: GameReviewSummary | null;
  activePly: number | null;
  onSelectPly: (ply: number) => void;
  onClose: () => void;
  onStartReview: () => void;
}

const CLASSIFICATION_ORDER: MoveClassification[] = [
  'best',
  'good',
  'inaccuracy',
  'mistake',
  'blunder'
];

const CLASSIFICATION_META: Record<
  MoveClassification,
  {
    label: string;
    description: string;
    dotColor: string;
    pillBorder: string;
    pillBg: string;
    textColor: string;
  }
> = {
  best: {
    label: 'Tốt nhất',
    description: 'Nước đi tối ưu theo đánh giá AI',
    dotColor: '#10B981',
    pillBorder: 'border-emerald-500/35',
    pillBg: 'bg-emerald-500/12',
    textColor: 'text-[var(--text-success)]'
  },
  good: {
    label: 'Chính xác',
    description: 'Nước đi vững chắc, duy trì thế cờ',
    dotColor: '#38BDF8',
    pillBorder: 'border-sky-500/35',
    pillBg: 'bg-sky-500/12',
    textColor: 'text-[var(--text-primary)]'
  },
  inaccuracy: {
    label: 'Chưa tối ưu',
    description: 'Có phương án chủ động hơn',
    dotColor: '#F59E0B',
    pillBorder: 'border-amber-500/35',
    pillBg: 'bg-amber-500/12',
    textColor: 'text-[var(--text-warning)]'
  },
  mistake: {
    label: 'Sai lầm',
    description: 'Làm suy giảm đáng kể ưu thế',
    dotColor: '#F97316',
    pillBorder: 'border-orange-500/40',
    pillBg: 'bg-orange-500/15',
    textColor: 'text-[var(--text-warning)]'
  },
  blunder: {
    label: 'Blunder',
    description: 'Sai lầm nghiêm trọng làm đảo chiều thế trận',
    dotColor: '#EF4444',
    pillBorder: 'border-red-500/40',
    pillBg: 'bg-red-500/15',
    textColor: 'text-[var(--text-danger-strong)]'
  }
};

const GRAPH_W = 320;
const GRAPH_H = 88;
const GRAPH_PAD_X = 8;
const GRAPH_PAD_Y = 7;
const GRAPH_MID_Y = GRAPH_H / 2;

export const GameReviewPanel: React.FC<GameReviewPanelProps> = ({
  isReviewing,
  progress,
  summary,
  activePly,
  onSelectPly,
  onClose,
  onStartReview
}) => {
  const uid = useId();
  const redClipId = `${uid}-red-clip`;
  const blackClipId = `${uid}-black-clip`;

  const items = useMemo<MoveReviewItem[]>(
    () => summary?.items ?? [],
    [summary]
  );

  const progressPct =
    progress.total > 0
      ? Math.min(100, Math.max(0, Math.round((progress.completed / progress.total) * 100)))
      : 0;

  const activeIndex = useMemo(() => {
    if (activePly === null || items.length === 0) return -1;
    return items.findIndex((it) => it.ply === activePly);
  }, [activePly, items]);

  const activeItem = activeIndex >= 0 ? items[activeIndex] : null;

  // Build SVG polyline & area paths for the advantage graph
  const graphData = useMemo(() => {
    if (items.length === 0) return null;

    const plotW = GRAPH_W - GRAPH_PAD_X * 2;
    const plotH = GRAPH_H - GRAPH_PAD_Y * 2;

    const points = items.map((item, idx) => {
      const x =
        items.length === 1
          ? GRAPH_W / 2
          : GRAPH_PAD_X + (idx / (items.length - 1)) * plotW;
      const redPct = evalCpToRedPercent(item.evalAfterCp);
      const y = GRAPH_PAD_Y + ((100 - redPct) / 100) * plotH;
      return { x, y, item };
    });

    const linePath = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');

    const first = points[0];
    const last = points[points.length - 1];
    const areaPath = `${linePath} L ${last.x.toFixed(1)} ${GRAPH_MID_Y} L ${first.x.toFixed(
      1
    )} ${GRAPH_MID_Y} Z`;

    return { points, linePath, areaPath };
  }, [items]);

  const handleGraphClick = useCallback(
    (e: React.MouseEvent<SVGSVGElement>) => {
      if (!graphData || graphData.points.length === 0) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0) return;
      const relX = ((e.clientX - rect.left) / rect.width) * GRAPH_W;

      let closest = graphData.points[0];
      let minDist = Math.abs(relX - closest.x);
      for (let i = 1; i < graphData.points.length; i++) {
        const dist = Math.abs(relX - graphData.points[i].x);
        if (dist < minDist) {
          minDist = dist;
          closest = graphData.points[i];
        }
      }
      onSelectPly(closest.item.ply);
    },
    [graphData, onSelectPly]
  );

  const handleJumpClassification = useCallback(
    (cls: MoveClassification) => {
      if (items.length === 0) return;
      const matching = items.filter((it) => it.classification === cls);
      if (matching.length === 0) return;
      if (activePly === null) {
        onSelectPly(matching[0].ply);
        return;
      }
      const next = matching.find((it) => it.ply > activePly) ?? matching[0];
      onSelectPly(next.ply);
    },
    [items, activePly, onSelectPly]
  );

  const handleStep = useCallback(
    (delta: -1 | 1) => {
      if (items.length === 0) return;
      if (activeIndex < 0) {
        onSelectPly(delta > 0 ? items[0].ply : items[items.length - 1].ply);
        return;
      }
      const nextIdx = Math.min(items.length - 1, Math.max(0, activeIndex + delta));
      onSelectPly(items[nextIdx].ply);
    },
    [items, activeIndex, onSelectPly]
  );

  return (
    <section
      aria-label="Phân tích ván đấu AI"
      data-pond-solid="true"
      className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-surface)] p-3 sm:p-3.5 flex flex-col gap-2.5"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-[var(--accent)]/15 border border-[var(--border-strong)]/40 text-[var(--text-accent)] flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold leading-tight truncate text-[var(--text-primary)]">
              Phân tích ván đấu
            </h2>
            <p className="text-[11px] text-[var(--text-muted)] leading-tight truncate">
              {isReviewing
                ? `Đang chấm điểm ${progress.completed}/${progress.total} nước...`
                : summary && items.length > 0
                ? `${items.length} nước đi đã được AI đánh giá`
                : 'Đánh giá độ chính xác & tìm nước đi tốt nhất'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!isReviewing && summary && items.length > 0 && (
            <button
              type="button"
              onClick={onStartReview}
              title="Phân tích lại"
              aria-label="Phân tích lại"
              className="w-8 h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title={isReviewing ? 'Hủy phân tích' : 'Đóng phân tích'}
            aria-label={isReviewing ? 'Hủy phân tích' : 'Đóng phân tích'}
            className="w-8 h-8 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Reviewing Progress Bar */}
      {isReviewing && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-2.5 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--text-secondary)] tabular-nums">
              Tiến độ: {progress.completed}/{progress.total} nước ({progressPct}%)
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-2 py-0.5 rounded-md text-[11px] font-semibold border border-[var(--border-default)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
            >
              Hủy
            </button>
          </div>
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progressPct}
            aria-label="Tiến độ phân tích ván đấu"
            className="w-full h-2 rounded-full bg-[var(--bg-surface-active)] overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D97706] to-[#F59E0B] transition-[width] duration-200 ease-[var(--ease-out-smooth)]"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Ready / Empty State */}
      {!isReviewing && (!summary || items.length === 0) && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-3 flex items-center justify-between gap-3">
          <p className="text-xs text-[var(--text-secondary)]">
            Chạy phân tích AI để xem biểu đồ ưu thế, độ chính xác và các nước sai lầm.
          </p>
          <button
            type="button"
            onClick={onStartReview}
            className="shrink-0 px-3 py-1.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-xs flex items-center gap-1.5 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Phân tích</span>
          </button>
        </div>
      )}

      {/* Summary Content (ready or streaming) */}
      {summary && items.length > 0 && (
        <>
          {/* Red & Black Accuracy Row */}
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-2 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                  <span className="w-2 h-2 rounded-full bg-[#DC2626] shrink-0" aria-hidden="true" />
                  Đỏ
                </span>
                <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {summary.redAccuracy}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#B91C1C] to-[#EF4444] transition-[width] duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, summary.redAccuracy))}%` }}
                />
              </div>
              <span className="text-[10px] text-[var(--text-muted)]">Độ chính xác</span>
            </div>

            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-elevated)] px-2.5 py-2 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                  <span className="w-2 h-2 rounded-full bg-slate-500 shrink-0" aria-hidden="true" />
                  Đen
                </span>
                <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {summary.blackAccuracy}%
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-slate-600 to-slate-400 transition-[width] duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, summary.blackAccuracy))}%` }}
                />
              </div>
              <span className="text-[10px] text-[var(--text-muted)]">Độ chính xác</span>
            </div>
          </div>

          {/* Interactive SVG Advantage Graph */}
          {graphData && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-2 flex flex-col gap-1">
              <div className="flex items-center justify-between text-[10px] text-[var(--text-muted)] px-0.5">
                <span>Biểu đồ ưu thế (nhấn để xem nước)</span>
                <span className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#DC2626]" aria-hidden="true" />
                    Đỏ
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400" aria-hidden="true" />
                    Đen
                  </span>
                </span>
              </div>

              <svg
                role="slider"
                tabIndex={0}
                aria-label="Biểu đồ ưu thế theo từng nước đi (dùng phím mũi tên Trái/Phải để duyệt nước)"
                aria-valuemin={1}
                aria-valuemax={items.length}
                aria-valuenow={activeIndex >= 0 ? activeIndex + 1 : 1}
                aria-valuetext={
                  activeItem
                    ? `Nước ${activeIndex + 1}/${items.length}, ${formatEvalScore(activeItem.evalAfterCp)}`
                    : `${items.length} nước đi`
                }
                viewBox={`0 0 ${GRAPH_W} ${GRAPH_H}`}
                preserveAspectRatio="none"
                onClick={handleGraphClick}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    handleStep(-1);
                  } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    handleStep(1);
                  } else if (e.key === 'Home' && items.length > 0) {
                    e.preventDefault();
                    onSelectPly(items[0].ply);
                  } else if (e.key === 'End' && items.length > 0) {
                    e.preventDefault();
                    onSelectPly(items[items.length - 1].ply);
                  }
                }}
                className="w-full h-22 sm:h-24 cursor-pointer select-none overflow-visible rounded focus-visible:outline-2 focus-visible:outline-[var(--border-focus)]"
              >
                <defs>
                  <clipPath id={redClipId}>
                    <rect x="0" y="0" width={GRAPH_W} height={GRAPH_MID_Y} />
                  </clipPath>
                  <clipPath id={blackClipId}>
                    <rect x="0" y={GRAPH_MID_Y} width={GRAPH_W} height={GRAPH_H - GRAPH_MID_Y} />
                  </clipPath>
                </defs>

                {/* Equal 50% midline */}
                <line
                  x1={GRAPH_PAD_X}
                  y1={GRAPH_MID_Y}
                  x2={GRAPH_W - GRAPH_PAD_X}
                  y2={GRAPH_MID_Y}
                  stroke="var(--border-interactive)"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />

                {/* Red advantage area (above midline) */}
                <path
                  d={graphData.areaPath}
                  fill="rgba(220, 38, 38, 0.28)"
                  clipPath={`url(#${redClipId})`}
                />

                {/* Black advantage area (below midline) */}
                <path
                  d={graphData.areaPath}
                  fill="rgba(100, 116, 139, 0.28)"
                  clipPath={`url(#${blackClipId})`}
                />

                {/* Main evaluation curve */}
                <path
                  d={graphData.linePath}
                  fill="none"
                  stroke="var(--text-accent)"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />

                {/* Critical move markers (mistake / blunder) */}
                {graphData.points.map(({ x, y, item }) => {
                  const isActive = item.ply === activePly;
                  if (
                    !isActive &&
                    item.classification !== 'blunder' &&
                    item.classification !== 'mistake'
                  ) {
                    return null;
                  }
                  const meta = CLASSIFICATION_META[item.classification];
                  return (
                    <g key={`pt-${item.ply}`}>
                      {isActive && (
                        <line
                          x1={x}
                          y1={GRAPH_PAD_Y}
                          x2={x}
                          y2={GRAPH_H - GRAPH_PAD_Y}
                          stroke="var(--border-focus)"
                          strokeWidth="1.2"
                          strokeDasharray="2 2"
                        />
                      )}
                      <circle
                        cx={x}
                        cy={y}
                        r={isActive ? 4.2 : 2.6}
                        fill={meta.dotColor}
                        stroke="var(--bg-surface)"
                        strokeWidth={isActive ? 1.6 : 1}
                      />
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {/* Compact Classification Pill Counts */}
          <div className="flex flex-wrap gap-1.5">
            {CLASSIFICATION_ORDER.map((cls) => {
              const meta = CLASSIFICATION_META[cls];
              const redCount = summary.counts.r[cls] ?? 0;
              const blackCount = summary.counts.b[cls] ?? 0;
              const total = redCount + blackCount;
              return (
                <button
                  key={cls}
                  type="button"
                  disabled={total === 0}
                  onClick={() => handleJumpClassification(cls)}
                  title={`${meta.label}: Đỏ ${redCount}, Đen ${blackCount}`}
                  className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full border text-[11px] font-semibold transition-opacity ${
                    meta.pillBorder
                  } ${meta.pillBg} ${
                    total === 0 ? 'opacity-45' : 'hover:opacity-90'
                  }`}
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: meta.dotColor }}
                    aria-hidden="true"
                  />
                  <span className="text-[var(--text-primary)]">{meta.label}</span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    {redCount}/{blackCount}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Ply Inspection Badge */}
          {activeItem && (
            <div className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-elevated)] p-2.5 flex items-center justify-between gap-2">
              <div className="min-w-0 flex flex-col gap-0.5">
                <div className="flex items-center flex-wrap gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-bold ${
                      CLASSIFICATION_META[activeItem.classification].pillBorder
                    } ${CLASSIFICATION_META[activeItem.classification].pillBg} ${
                      CLASSIFICATION_META[activeItem.classification].textColor
                    }`}
                  >
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{
                        backgroundColor:
                          CLASSIFICATION_META[activeItem.classification].dotColor
                      }}
                      aria-hidden="true"
                    />
                    {CLASSIFICATION_META[activeItem.classification].label}
                  </span>

                  <span className="text-xs font-semibold text-[var(--text-primary)] tabular-nums">
                    Nước {activeIndex + 1} · {activeItem.side === 'r' ? 'Đỏ' : 'Đen'}
                  </span>

                  <span className="text-xs font-bold tabular-nums text-[var(--text-accent)]">
                    {formatEvalScore(activeItem.evalAfterCp)}
                  </span>
                </div>

                <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                  {activeItem.cpLoss > 0
                    ? `Mất ${Math.round(activeItem.cpLoss)} cp — ${
                        CLASSIFICATION_META[activeItem.classification].description
                      }.`
                    : `${CLASSIFICATION_META[activeItem.classification].description}.`}
                  {activeItem.classification !== 'best' && activeItem.bestMove
                    ? ' Mũi tên trên bàn cờ chỉ nước tối ưu AI đề xuất.'
                    : ''}
                </p>
              </div>

              {items.length > 1 && (
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStep(-1)}
                    disabled={activeIndex <= 0}
                    aria-label="Nước trước"
                    title="Nước trước"
                    className="w-7 h-7 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] disabled:opacity-35 flex items-center justify-center text-[var(--text-primary)] transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStep(1)}
                    disabled={activeIndex >= items.length - 1}
                    aria-label="Nước sau"
                    title="Nước sau"
                    className="w-7 h-7 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] disabled:opacity-35 flex items-center justify-center text-[var(--text-primary)] transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
};
