'use client';

import React, { useCallback, useId, useMemo } from 'react';
import {
  AlertCircle,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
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
  error?: string | null;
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

type MarkerShape = 'star' | 'square' | 'circle' | 'triangle' | 'diamond';

const CLASSIFICATION_META: Record<
  MoveClassification,
  {
    label: string;
    description: string;
    dotColor: string;
    shape: MarkerShape;
    textColor: string;
  }
> = {
  best: {
    label: 'Tốt nhất',
    description: 'Nước đi tối ưu theo đánh giá AI',
    dotColor: 'var(--text-success)',
    shape: 'star',
    textColor: 'text-[var(--text-success)]'
  },
  good: {
    label: 'Chính xác',
    description: 'Nước đi vững chắc, duy trì thế cờ',
    dotColor: 'var(--text-secondary)',
    shape: 'square',
    textColor: 'text-[var(--text-primary)]'
  },
  inaccuracy: {
    label: 'Chưa tối ưu',
    description: 'Có phương án chủ động hơn',
    dotColor: 'var(--text-accent)',
    shape: 'circle',
    textColor: 'text-[var(--text-accent)]'
  },
  mistake: {
    label: 'Sai lầm',
    description: 'Làm suy giảm đáng kể ưu thế',
    dotColor: 'var(--text-warning)',
    shape: 'triangle',
    textColor: 'text-[var(--text-warning)]'
  },
  blunder: {
    label: 'Sai lầm nặng',
    description: 'Sai lầm nghiêm trọng làm đảo chiều thế trận',
    dotColor: 'var(--text-danger-strong)',
    shape: 'diamond',
    textColor: 'text-[var(--text-danger-strong)]'
  }
};

function MarkerGlyph({ shape, color }: { shape: MarkerShape; color: string }) {
  return (
    <svg className="w-2.5 h-2.5 shrink-0" viewBox="0 0 10 10" aria-hidden="true">
      {shape === 'star' ? (
        <polygon points="5,0.5 6.3,3.5 9.5,3.8 7.1,6 7.8,9.3 5,7.6 2.2,9.3 2.9,6 0.5,3.8 3.7,3.5" fill={color} />
      ) : shape === 'square' ? (
        <rect x="1.75" y="1.75" width="6.5" height="6.5" rx="1" fill={color} />
      ) : shape === 'diamond' ? (
        <polygon points="5,0.5 9.5,5 5,9.5 0.5,5" fill={color} />
      ) : shape === 'triangle' ? (
        <polygon points="5,1 9.5,9 0.5,9" fill={color} />
      ) : (
        <circle cx="5" cy="5" r="3.5" fill={color} />
      )}
    </svg>
  );
}

const GRAPH_W = 320;
const GRAPH_H = 96;
const GRAPH_PAD_X = 8;
const GRAPH_PAD_Y = 8;
const GRAPH_MID_Y = GRAPH_H / 2;

export const GameReviewPanel: React.FC<GameReviewPanelProps> = ({
  isReviewing,
  progress,
  summary,
  error = null,
  activePly,
  onSelectPly,
  onClose,
  onStartReview
}) => {
  const uid = useId();
  const redClipId = `${uid}-red-clip`;
  const blackClipId = `${uid}-black-clip`;
  const blackHatchId = `${uid}-black-hatch`;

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
      className="w-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-[var(--shadow-surface)] p-3.5 sm:p-4 flex flex-col gap-3"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-lg bg-[var(--bg-surface-active)] text-[var(--text-accent)] flex items-center justify-center shrink-0">
            <BarChart3 className="w-4 h-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-sm font-bold leading-tight text-[var(--text-primary)]">
              Phân tích ván đấu
            </h2>
            <p className="text-[13px] text-[var(--text-muted)] leading-snug tabular-nums">
              {isReviewing
                ? `Đang chấm điểm ${progress.completed}/${progress.total} nước…`
                : summary && items.length > 0
                ? `${items.length} nước đi đã được AI đánh giá`
                : 'Đánh giá độ chính xác và tìm nước đi tốt nhất'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isReviewing && summary && items.length > 0 && (
            <button
              type="button"
              onClick={onStartReview}
              title="Phân tích lại"
              aria-label="Phân tích lại"
              className="min-h-[44px] min-w-[44px] rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title={isReviewing ? 'Hủy phân tích' : 'Đóng phân tích'}
            aria-label={isReviewing ? 'Hủy phân tích' : 'Đóng phân tích'}
            className="min-h-[44px] min-w-[44px] rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Reviewing Progress Bar */}
      {isReviewing && (
        <div className="rounded-lg bg-[var(--bg-surface-subtle)] p-3 flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-[13px]">
            <span className="font-semibold text-[var(--text-secondary)] tabular-nums">
              Tiến độ: {progress.completed}/{progress.total} nước ({progressPct}%)
            </span>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-3 rounded-lg text-[13px] font-semibold border border-[var(--border-interactive)] bg-[var(--bg-surface-elevated)] hover:bg-[var(--bg-surface-active)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap transition-colors"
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
              className="h-full w-full origin-left rounded-full bg-[var(--accent)] transition-transform duration-200 ease-[var(--ease-out-smooth)]"
              style={{ transform: `scaleX(${progressPct / 100})` }}
            />
          </div>
        </div>
      )}

      {/* Error State */}
      {!isReviewing && error && (
        <div
          role="alert"
          className="rounded-lg border-l-2 border-l-[var(--text-danger)] bg-[var(--text-danger)]/10 p-3 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2 text-[13px] text-[var(--text-danger)] min-w-0 flex-1">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={onStartReview}
            className="shrink-0 min-h-[44px] px-3.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-accent)] font-semibold text-[13px] flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Phân tích lại</span>
          </button>
        </div>
      )}

      {/* Ready / Empty State */}
      {!isReviewing && !error && (!summary || items.length === 0) && (
        <div className="rounded-lg bg-[var(--bg-surface-subtle)] p-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-[13px] text-[var(--text-secondary)] flex-1 min-w-[200px]">
            Chạy phân tích AI để xem biểu đồ ưu thế, độ chính xác và các nước sai lầm.
          </p>
          <button
            type="button"
            onClick={onStartReview}
            className="shrink-0 min-h-[44px] px-4 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-[13px] flex items-center gap-1.5 whitespace-nowrap transition-colors"
          >
            <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Phân tích ván đấu</span>
          </button>
        </div>
      )}

      {/* Summary Content (ready or streaming) */}
      {summary && items.length > 0 && (
        <>
          {/* Red & Black Accuracy Row */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-lg bg-[var(--bg-surface-elevated)] px-3 py-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-secondary)]">
                  <span className="w-2 h-2 rounded-full bg-[#DC2626] shrink-0" aria-hidden="true" />
                  Đỏ
                </span>
                <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {summary.redAccuracy}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Độ chính xác bên Đỏ"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(summary.redAccuracy)}
                className="w-full h-1.5 rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden"
              >
                <div
                  className="h-full w-full origin-left rounded-full bg-[#DC2626] transition-transform duration-300 ease-[var(--ease-out-smooth)]"
                  style={{ transform: `scaleX(${Math.min(100, Math.max(0, summary.redAccuracy)) / 100})` }}
                />
              </div>
              <span className="text-[13px] text-[var(--text-muted)]">Độ chính xác</span>
            </div>

            <div className="rounded-lg bg-[var(--bg-surface-elevated)] px-3 py-2.5 flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="flex items-center gap-1.5 text-[13px] font-semibold text-[var(--text-secondary)]">
                  <span className="w-2 h-2 rounded-full bg-[var(--text-secondary)] shrink-0" aria-hidden="true" />
                  Đen
                </span>
                <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {summary.blackAccuracy}%
                </span>
              </div>
              <div
                role="progressbar"
                aria-label="Độ chính xác bên Đen"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(summary.blackAccuracy)}
                className="w-full h-1.5 rounded-full bg-[var(--bg-surface-subtle)] overflow-hidden"
              >
                <div
                  className="h-full w-full origin-left rounded-full bg-[var(--text-secondary)] transition-transform duration-300 ease-[var(--ease-out-smooth)]"
                  style={{ transform: `scaleX(${Math.min(100, Math.max(0, summary.blackAccuracy)) / 100})` }}
                />
              </div>
              <span className="text-[13px] text-[var(--text-muted)]">Độ chính xác</span>
            </div>
          </div>

          {/* Interactive SVG Advantage Graph */}
          {graphData && (
            <div className="rounded-lg bg-[var(--bg-surface-subtle)] p-2.5 flex flex-col gap-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-[var(--text-muted)] px-0.5">
                <span>Biểu đồ ưu thế (nhấn để xem nước)</span>
                <span className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#DC2626]" aria-hidden="true" />
                    Đỏ
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[var(--text-secondary)]" aria-hidden="true" />
                    Đen (gạch chéo)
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
                preserveAspectRatio="xMidYMid meet"
                onClick={handleGraphClick}
                onKeyDown={(e) => {
                  if (e.key === 'ArrowLeft') {
                    e.preventDefault();
                    e.stopPropagation();
                    handleStep(-1);
                  } else if (e.key === 'ArrowRight') {
                    e.preventDefault();
                    e.stopPropagation();
                    handleStep(1);
                  } else if (e.key === 'Home' && items.length > 0) {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectPly(items[0].ply);
                  } else if (e.key === 'End' && items.length > 0) {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectPly(items[items.length - 1].ply);
                  }
                }}
                className="w-full aspect-[10/3] max-h-28 cursor-pointer select-none overflow-visible rounded focus-visible:outline-2 focus-visible:outline-[var(--border-focus)]"
              >
                <defs>
                  <clipPath id={redClipId}>
                    <rect x="0" y="0" width={GRAPH_W} height={GRAPH_MID_Y} />
                  </clipPath>
                  <clipPath id={blackClipId}>
                    <rect x="0" y={GRAPH_MID_Y} width={GRAPH_W} height={GRAPH_H - GRAPH_MID_Y} />
                  </clipPath>
                  <pattern
                    id={blackHatchId}
                    width="6"
                    height="6"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <rect width="6" height="6" fill="rgba(138, 115, 92, 0.22)" />
                    <line
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="6"
                      stroke="rgba(138, 115, 92, 0.55)"
                      strokeWidth="1.5"
                    />
                  </pattern>
                </defs>

                {/* Direct inline labels for Red/Black advantage halves */}
                <text
                  x={GRAPH_PAD_X + 2}
                  y={GRAPH_PAD_Y + 9}
                  fontSize="9"
                  fontWeight="700"
                  fill="var(--text-muted)"
                  aria-hidden="true"
                >
                  Đỏ
                </text>
                <text
                  x={GRAPH_PAD_X + 2}
                  y={GRAPH_H - GRAPH_PAD_Y - 2}
                  fontSize="9"
                  fontWeight="700"
                  fill="var(--text-muted)"
                  aria-hidden="true"
                >
                  Đen
                </text>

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

                {/* Black advantage area (below midline, hatched for color-blind distinction) */}
                <path
                  d={graphData.areaPath}
                  fill={`url(#${blackHatchId})`}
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

                {/* Critical move markers: distinct shapes for every classification */}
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
                  const size = isActive ? 4.4 : 3.2;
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
                      {meta.shape === 'diamond' ? (
                        <polygon
                          points={`${x},${y - size} ${x + size},${y} ${x},${y + size} ${x - size},${y}`}
                          fill={meta.dotColor}
                          stroke="var(--bg-surface)"
                          strokeWidth={isActive ? 1.6 : 1}
                        />
                      ) : meta.shape === 'triangle' ? (
                        <polygon
                          points={`${x},${y - size} ${x + size},${y + size * 0.85} ${x - size},${y + size * 0.85}`}
                          fill={meta.dotColor}
                          stroke="var(--bg-surface)"
                          strokeWidth={isActive ? 1.6 : 1}
                        />
                      ) : meta.shape === 'square' ? (
                        <rect
                          x={x - size * 0.82}
                          y={y - size * 0.82}
                          width={size * 1.64}
                          height={size * 1.64}
                          rx="0.8"
                          fill={meta.dotColor}
                          stroke="var(--bg-surface)"
                          strokeWidth={isActive ? 1.6 : 1}
                        />
                      ) : meta.shape === 'star' ? (
                        <polygon
                          points={`${x},${y - size * 1.15} ${x + size * 0.34},${y - size * 0.34} ${x + size * 1.15},${y - size * 0.25} ${x + size * 0.52},${y + size * 0.28} ${x + size * 0.72},${y + size * 1.08} ${x},${y + size * 0.62} ${x - size * 0.72},${y + size * 1.08} ${x - size * 0.52},${y + size * 0.28} ${x - size * 1.15},${y - size * 0.25} ${x - size * 0.34},${y - size * 0.34}`}
                          fill={meta.dotColor}
                          stroke="var(--bg-surface)"
                          strokeWidth={isActive ? 1.2 : 0.8}
                        />
                      ) : (
                        <circle
                          cx={x}
                          cy={y}
                          r={isActive ? 4.2 : 2.8}
                          fill={meta.dotColor}
                          stroke="var(--bg-surface)"
                          strokeWidth={isActive ? 1.6 : 1}
                        />
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {/* Compact Classification Filter Counts */}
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
                  className={`min-h-[44px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)] text-[13px] font-semibold whitespace-nowrap transition-colors ${
                    total === 0
                      ? 'opacity-45'
                      : 'hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-active)]'
                  }`}
                >
                  <MarkerGlyph shape={meta.shape} color={meta.dotColor} />
                  <span className="text-[var(--text-primary)]">{meta.label}</span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    <span aria-hidden="true">
                      {redCount}/{blackCount}
                    </span>
                    <span className="sr-only">
                      Đỏ {redCount}, Đen {blackCount}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Ply Inspection Row */}
          {activeItem && (
            <div className="rounded-lg bg-[var(--bg-surface-elevated)] p-3 flex items-center justify-between gap-2.5">
              <div className="min-w-0 flex flex-col gap-1">
                <div className="flex items-center flex-wrap gap-2 text-[13px]">
                  <span
                    className={`inline-flex items-center gap-1.5 font-bold ${
                      CLASSIFICATION_META[activeItem.classification].textColor
                    }`}
                  >
                    <MarkerGlyph
                      shape={CLASSIFICATION_META[activeItem.classification].shape}
                      color={CLASSIFICATION_META[activeItem.classification].dotColor}
                    />
                    {CLASSIFICATION_META[activeItem.classification].label}
                  </span>

                  <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                    Nước {activeIndex + 1} · {activeItem.side === 'r' ? 'Đỏ' : 'Đen'}
                  </span>

                  <span className="font-bold tabular-nums text-[var(--text-accent)]">
                    {formatEvalScore(activeItem.evalAfterCp)}
                  </span>
                </div>

                <p className="text-[13px] text-[var(--text-secondary)] leading-snug tabular-nums">
                  {activeItem.cpLoss > 0
                    ? `Mất ${Math.round(activeItem.cpLoss)} cp: ${
                        CLASSIFICATION_META[activeItem.classification].description
                      }.`
                    : `${CLASSIFICATION_META[activeItem.classification].description}.`}
                  {activeItem.classification !== 'best' && activeItem.bestMove
                    ? ' Mũi tên trên bàn cờ chỉ nước tối ưu AI đề xuất.'
                    : ''}
                </p>
              </div>

              {items.length > 1 && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleStep(-1)}
                    disabled={activeIndex <= 0}
                    aria-label="Nước trước"
                    title="Nước trước"
                    className="min-h-[44px] min-w-[44px] rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] disabled:opacity-35 flex items-center justify-center text-[var(--text-primary)] transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStep(1)}
                    disabled={activeIndex >= items.length - 1}
                    aria-label="Nước sau"
                    title="Nước sau"
                    className="min-h-[44px] min-w-[44px] rounded-lg border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] disabled:opacity-35 flex items-center justify-center text-[var(--text-primary)] transition-colors"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Collapsible Accessible Text Summary & Data Table Alternative */}
          <details className="rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface-subtle)]">
            <summary className="min-h-[44px] px-3 py-2.5 flex items-center justify-between gap-2 text-[13px] font-semibold text-[var(--text-primary)] cursor-pointer select-none">
              <span>Bảng số liệu từng nước ({items.length} nước)</span>
            </summary>
            <div className="px-3 pb-3 pt-1 max-h-56 overflow-y-auto overflow-x-auto border-t border-[var(--border-default)]">
              <table className="w-full text-left border-collapse text-[13px] tabular-nums">
                <caption className="sr-only">
                  Bảng đánh giá chi tiết từng nước đi theo độ chính xác và điểm ưu thế
                </caption>
                <thead>
                  <tr className="border-b border-[var(--border-default)] text-[var(--text-muted)]">
                    <th scope="col" className="py-1.5 pr-2 font-semibold">Nước</th>
                    <th scope="col" className="py-1.5 pr-2 font-semibold">Bên</th>
                    <th scope="col" className="py-1.5 pr-2 font-semibold">Đánh giá</th>
                    <th scope="col" className="py-1.5 pr-2 font-semibold text-right">Điểm</th>
                    <th scope="col" className="py-1.5 font-semibold text-right">Mất cp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {items.map((item, idx) => {
                    const meta = CLASSIFICATION_META[item.classification];
                    const isRowActive = item.ply === activePly;
                    return (
                      <tr
                        key={item.ply}
                        className={isRowActive ? 'bg-[var(--bg-surface-active)]' : ''}
                      >
                        <td className="py-1 pr-2">
                          <button
                            type="button"
                            onClick={() => onSelectPly(item.ply)}
                            className="min-h-[36px] px-1.5 rounded text-left font-semibold text-[var(--text-accent)] hover:underline"
                          >
                            #{idx + 1}
                          </button>
                        </td>
                        <td className="py-1 pr-2 text-[var(--text-primary)]">
                          {item.side === 'r' ? 'Đỏ' : 'Đen'}
                        </td>
                        <td className={`py-1 pr-2 font-medium ${meta.textColor}`}>
                          {meta.label}
                        </td>
                        <td className="py-1 pr-2 text-right font-semibold text-[var(--text-primary)]">
                          {formatEvalScore(item.evalAfterCp)}
                        </td>
                        <td className="py-1 text-right text-[var(--text-secondary)]">
                          {item.cpLoss > 0 ? Math.round(item.cpLoss) : 0}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </section>
  );
};
