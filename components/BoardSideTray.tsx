'use client';

import React from 'react';
import { PIECES, BoardTheme } from '@/lib/xiangqi-types';

export interface BoardSideTrayProps {
  pieces: string[];
  theme?: BoardTheme;
  style?: React.CSSProperties;
  className?: string;
  colorMode?: 'dark' | 'light';
  glassSurface?: boolean;
}

export const BoardSideTray = React.memo(function BoardSideTray({
  pieces,
  theme = 'imperial',
  style,
  className,
  colorMode = 'dark'
}: BoardSideTrayProps) {
  const isDark = colorMode !== 'light';
  const isZen = theme === 'zen';
  const isMarble = theme === 'marble';
  const isLacquer = theme === 'lacquer';

  const traySurfaceClass = isDark
    ? isMarble
      ? 'border-[#24343D] bg-[#131F24]'
      : isLacquer
      ? 'border-[#78350F] bg-[#1A0505]'
      : 'border-[var(--border-default)] bg-[var(--bg-surface)]'
    : isMarble
    ? 'border-[#0F766E]/45 bg-[var(--bg-surface)]'
    : isLacquer
    ? 'border-[#B45309] bg-[#2B0908]'
    : 'border-[var(--border-default)] bg-[var(--bg-surface)]';

  return (
    <div
      data-pond-solid="true"
      style={style}
      className={`w-full h-10 rounded-xl border px-2.5 sm:px-3 flex items-center justify-between select-none z-20 shrink-0 transition-[background-color,border-color] duration-150 ease-[var(--ease-out-smooth)] ${traySurfaceClass} ${className || ''}`}
    >
      <div className="flex-1 min-w-0 flex items-center justify-start gap-1.5 sm:gap-2 overflow-x-auto overflow-y-hidden scrollbar-none flex-nowrap py-0.5 px-1">
        {pieces.length > 0
          ? pieces.map((code, index) => {
              const piece = PIECES[code];
              if (!piece) return null;
              const isRedPiece = piece.color === 'r';
              const isLatest = index === pieces.length - 1;
              const isHidden = code === 'r_u' || code === 'b_u';

              if (isHidden) {
                return (
                  <div
                    key={`cap-${code}-${index}`}
                    className={`piece-pop-in relative shrink-0 flex items-center justify-center ${
                      isLatest ? 'z-25' : ''
                    }`}
                    title={`Quân úp bí ẩn (${isRedPiece ? 'Đỏ' : 'Đen'})`}
                  >
                    <div
                      className={`w-[23px] h-[23px] sm:w-[25px] sm:h-[25px] md:w-[27px] md:h-[27px] rounded-full flex items-center justify-center select-none font-piece font-bold text-[11px] sm:text-[12px] border-[1.5px] transition-[border-color,box-shadow] duration-150 ease-[var(--ease-out-smooth)] ${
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
                  key={`cap-${code}-${index}`}
                  className={`piece-pop-in relative shrink-0 flex items-center justify-center ${
                    isLatest ? 'z-25' : ''
                  }`}
                  title={`${piece.nameVn} (Ăn ở nước #${index + 1})`}
                >
                  <div
                    className={`w-[23px] h-[23px] sm:w-[25px] sm:h-[25px] md:w-[27px] md:h-[27px] rounded-full flex items-center justify-center select-none font-serif font-black text-[11px] sm:text-[12px] border-[1.5px] transition-[transform,box-shadow,border-color] duration-150 ease-[var(--ease-out-smooth)] ${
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
            })
          : null}
      </div>

      {pieces.length > 0 && (
        <div
          className={`pl-2 ml-1 border-l shrink-0 text-[13px] tabular-nums font-bold ${
            isLacquer
              ? 'border-[#B45309] text-[#FDE68A]'
              : 'border-[var(--border-default)] text-[var(--text-accent)]'
          }`}
        >
          +{pieces.length}
        </div>
      )}
    </div>
  );
});

