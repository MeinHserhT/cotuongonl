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
  colorMode = 'dark',
  glassSurface = false
}: BoardSideTrayProps) {
  const isDark = colorMode !== 'light';
  const isZen = theme === 'zen';
  const isMarble = theme === 'marble';
  const isLacquer = theme === 'lacquer';

  const traySurfaceClass = glassSurface
    ? isDark
      ? isMarble
        ? 'border-[#2E4852]/80 bg-[#131F24]/82 backdrop-blur-md shadow-[0_8px_22px_rgba(0,0,0,0.36)]'
        : isLacquer
        ? 'border-[#78350f]/85 bg-[#1a0505]/84 backdrop-blur-md shadow-[0_8px_22px_rgba(0,0,0,0.4)]'
        : 'border-[#4A3A2B]/80 bg-[#1B1510]/82 backdrop-blur-md shadow-[0_8px_22px_rgba(0,0,0,0.36)]'
      : isMarble
      ? 'border-[#0F766E]/40 bg-white/84 backdrop-blur-md shadow-[0_8px_20px_rgba(12,48,38,0.12)]'
      : isLacquer
      ? 'border-[#b45309]/85 bg-[#2b0908]/88 backdrop-blur-md shadow-[0_8px_22px_rgba(0,0,0,0.28)]'
      : 'border-[#B9D1C9]/85 bg-white/84 backdrop-blur-md shadow-[0_8px_20px_rgba(12,48,38,0.12)]'
    : isDark
    ? isMarble
      ? 'border-[#24343D] bg-[#131F24]/95'
      : isLacquer
      ? 'border-[#78350f] bg-[#1a0505]/95'
      : 'border-[#36291E] bg-[#1F1812]/95'
    : isMarble
    ? 'border-[#0F766E]/35 bg-[#FFFFFF]/95'
    : isLacquer
    ? 'border-[#b45309] bg-[#2b0908]/95'
    : 'border-[#D5DFDB] bg-[#FFFFFF]/95 shadow-2xs';

  return (
    <div
      data-pond-solid="true"
      style={style}
      className={`w-full h-9 sm:h-10 rounded-xl border px-2.5 sm:px-3 flex items-center justify-between select-none z-20 shrink-0 transition-colors duration-150 ${traySurfaceClass} ${className || ''}`}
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
                      className={`w-[22px] h-[22px] sm:w-[25px] sm:h-[25px] md:w-[27px] md:h-[27px] rounded-full flex items-center justify-center select-none font-piece font-bold text-[10px] sm:text-[11px] md:text-[12px] border-[1.5px] shadow-2xs transition-colors ${
                        isLatest ? 'ring-2 ring-[#F59E0B]' : ''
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
                    className={`w-[22px] h-[22px] sm:w-[25px] sm:h-[25px] md:w-[27px] md:h-[27px] rounded-full flex items-center justify-center select-none font-serif font-black text-[10px] sm:text-[11px] md:text-[12px] border-[1.5px] shadow-sm transition-all ${
                      isLatest
                        ? 'ring-2 ring-[#F59E0B] shadow-[0_0_8px_rgba(245,158,11,0.7)]'
                        : ''
                    } ${
                      isRedPiece
                        ? isZen
                          ? 'bg-[radial-gradient(circle_at_35%_25%,#ffffff_0%,#fef2f2_65%,#fed7aa_100%)] text-[#991B1B] border-amber-300 shadow-[0_1px_3px_rgba(153,27,27,0.35)]'
                          : 'bg-[radial-gradient(circle_at_35%_25%,#ffffff_0%,#fef2f2_65%,#fecaca_100%)] text-[#B91C1C] border-red-300 shadow-[0_1px_3px_rgba(185,28,28,0.35)]'
                        : isZen
                        ? 'bg-[radial-gradient(circle_at_35%_25%,#ffffff_0%,#f1f5f9_65%,#94a3b8_100%)] text-[#0f172a] border-slate-300 shadow-[0_1px_3px_rgba(15,23,42,0.4)]'
                        : 'bg-[radial-gradient(circle_at_35%_25%,#ffffff_0%,#f8fafc_65%,#cbd5e1_100%)] text-[#0f172a] border-slate-300 shadow-[0_1px_3px_rgba(15,23,42,0.4)]'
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
        <div className={`pl-2 ml-1 border-l shrink-0 text-[10px] sm:text-[11px] font-mono tabular-nums font-bold ${
          isLacquer
            ? 'border-[#B45309] text-[#FDE68A]'
            : isDark
            ? 'border-[#36291E] text-[#F59E0B]'
            : 'border-[#D5DFDB] text-[#0F766E]'
        }`}>
          +{pieces.length}
        </div>
      )}
    </div>
  );
});


