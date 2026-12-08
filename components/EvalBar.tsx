'use client';

import React from 'react';
import { evalCpToRedPercent, formatEvalScore } from '@/lib/game-review';

export interface EvalBarProps {
  scoreCp: number | null;
  isFlipped: boolean;
  isLoading?: boolean;
}

export const EvalBar: React.FC<EvalBarProps> = React.memo(
  ({ scoreCp, isFlipped, isLoading = false }) => {
    const effectiveCp = scoreCp ?? 0;
    const redPercent = evalCpToRedPercent(effectiveCp);
    const formattedScore =
      scoreCp === null ? (isLoading ? '…' : '0.0') : formatEvalScore(scoreCp);

    const isRedAdvantaged = effectiveCp >= 0;
    // Standard orientation (!isFlipped): Red is at bottom, Black is at top.
    // Flipped orientation (isFlipped): Red is at top, Black is at bottom.
    const scoreAtTop = isRedAdvantaged ? isFlipped : !isFlipped;

    const advantageLabel =
      scoreCp === null
        ? isLoading
          ? 'Đang đánh giá thế cờ'
          : 'Thế cờ cân bằng (0.0)'
        : effectiveCp > 15
        ? `Đỏ ưu thế (${formattedScore})`
        : effectiveCp < -15
        ? `Đen ưu thế (${formattedScore})`
        : `Thế cờ cân bằng (${formattedScore})`;

    return (
      <div
        role="meter"
        aria-label={`Thanh đánh giá thế cờ: ${advantageLabel}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(redPercent)}
        aria-valuetext={advantageLabel}
        title={advantageLabel}
        className="relative self-stretch w-5 sm:w-6 shrink-0 rounded-lg overflow-hidden border border-[var(--border-default)] bg-gradient-to-b from-[#1C1917] via-[#171717] to-[#0F172A] shadow-[inset_0_1px_3px_rgba(0,0,0,0.65)] select-none"
      >
        {/* Red advantage fill */}
        <div
          aria-hidden="true"
          className={`absolute inset-x-0 ${
            isFlipped ? 'top-0' : 'bottom-0'
          } bg-gradient-to-b from-[#DC2626] via-[#B91C1C] to-[#991B1B] transition-[height] duration-300 ease-[var(--ease-out-smooth)] ${
            isLoading ? 'animate-pulse' : ''
          }`}
          style={{ height: `${redPercent}%` }}
        />

        {/* Subtle loading shimmer overlay */}
        {isLoading && (
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-amber-400/10 animate-pulse pointer-events-none"
          />
        )}

        {/* 50% equilibrium tick line */}
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1.5px] bg-amber-300/65 pointer-events-none z-10"
        />

        {/* Formatted score at the advantaged end */}
        <span
          aria-hidden="true"
          className={`absolute inset-x-0 ${
            scoreAtTop ? 'top-1.5' : 'bottom-1.5'
          } z-20 flex items-center justify-center px-0.5 text-[9px] sm:text-[10px] font-bold tabular-nums tracking-tighter leading-none pointer-events-none ${
            isRedAdvantaged
              ? 'text-[#FFFDF7] drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.85)]'
              : 'text-[#F1F5F9] drop-shadow-[0_1px_1.5px_rgba(0,0,0,0.9)]'
          }`}
        >
          {formattedScore}
        </span>
      </div>
    );
  }
);

EvalBar.displayName = 'EvalBar';
