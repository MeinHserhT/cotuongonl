'use client';

import React from 'react';
import { PIECES } from '@/lib/xiangqi-types';
import { isHiddenPieceCode } from '@/hooks/game/jieqi-loader';

export interface CapturedPieceBadgeProps {
  code: string;
  index: number;
  isLatest: boolean;
  isZen: boolean;
  size?: 'compact' | 'tray';
}

export const CapturedPieceBadge = React.memo(function CapturedPieceBadge({
  code,
  index,
  isLatest,
  isZen,
  size = 'compact'
}: CapturedPieceBadgeProps) {
  const piece = PIECES[code];
  if (!piece) return null;

  const isRedPiece = piece.color === 'r';
  const isHidden = isHiddenPieceCode(code);
  const sizeClass =
    size === 'tray'
      ? 'w-[23px] h-[23px] sm:w-[25px] sm:h-[25px] md:w-[27px] md:h-[27px]'
      : 'w-[23px] h-[23px] sm:w-[25px] sm:h-[25px]';

  if (isHidden) {
    return (
      <div
        className={`piece-pop-in relative shrink-0 flex items-center justify-center ${
          isLatest ? 'z-25' : ''
        }`}
        title={`Quân úp bí ẩn (${isRedPiece ? 'Đỏ' : 'Đen'})`}
      >
        <div
          className={`${sizeClass} rounded-full flex items-center justify-center select-none font-piece font-bold text-[11px] sm:text-[12px] border-[1.5px] transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out-smooth)] ${
            isLatest ? 'ring-2 ring-[var(--border-focus)]' : ''
          } ${
            isRedPiece
              ? 'bg-[#7F1D1D] text-[#FDE68A] border-[#F59E0B]'
              : 'bg-[#1E293B] text-[#E2E8F0] border-[#94A3B8]'
          }`}
        >
          <div
            className={`absolute inset-[1.5px] rounded-full pointer-events-none ${
              isRedPiece
                ? 'border border-dashed border-[#F59E0B]'
                : 'border border-solid border-[#94A3B8]'
            }`}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`piece-pop-in relative shrink-0 flex items-center justify-center ${
        isLatest ? 'z-25' : ''
      }`}
      title={`${piece.nameVn} (Ăn ở nước #${index + 1})`}
    >
      <div
        className={`${sizeClass} rounded-full flex items-center justify-center select-none font-serif font-black text-[11px] sm:text-[12px] border-[1.5px] transition-[transform,box-shadow,border-color] duration-150 ease-[var(--ease-out-smooth)] ${
          isLatest ? 'ring-2 ring-[var(--border-focus)]' : ''
        } ${
          isRedPiece
            ? isZen
              ? 'bg-[radial-gradient(circle_at_35%_25%,#ffffff_0%,#fef2f2_65%,#fed7aa_100%)] text-[#991B1B] border-amber-300'
              : 'bg-[radial-gradient(circle_at_35%_25%,#ffffff_0%,#fef2f2_65%,#fecaca_100%)] text-[#B91C1C] border-red-300'
            : isZen
            ? 'bg-[radial-gradient(circle_at_35%_25%,#ffffff_0%,#f1f5f9_65%,#94a3b8_100%)] text-[#0f172a] border-slate-300'
            : 'bg-[radial-gradient(circle_at_35%_25%,#ffffff_0%,#f8fafc_65%,#cbd5e1_100%)] text-[#0f172a] border-slate-300'
        }`}
        style={{
          textShadow: isRedPiece
            ? '0 0.5px 1px rgba(255,255,255,0.9), 0 -0.5px 1px rgba(153,27,27,0.4)'
            : '0 0.5px 1px rgba(255,255,255,0.9), 0 -0.5px 1px rgba(0,0,0,0.5)'
        }}
      >
        <div className="absolute inset-[1.5px] rounded-full border border-slate-300/35 pointer-events-none" />
        <span
          aria-hidden="true"
          className="font-piece font-bold"
          style={{
            fontFamily:
              '"Iansui", "STKaiti", "KaiTi", "Kaiti SC", "BiauKai", "DFKai-SB", serif'
          }}
        >
          {piece.nameCn}
        </span>
      </div>
    </div>
  );
});

CapturedPieceBadge.displayName = 'CapturedPieceBadge';
