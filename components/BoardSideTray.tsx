'use client';

import React from 'react';
import { PIECES, BoardTheme } from '@/lib/xiangqi-types';

export interface BoardSideTrayProps {
  playerColor?: 'r' | 'b';
  playerName?: string;
  pieces: string[];
  theme?: BoardTheme;
  orientation?: 'horizontal' | 'vertical';
  style?: React.CSSProperties;
  className?: string;
  colorMode?: 'dark' | 'light';
}

export const BoardSideTray = React.memo(function BoardSideTray({
  playerColor,
  pieces,
  theme = 'imperial',
  orientation = 'horizontal',
  style,
  className,
  colorMode = 'dark'
}: BoardSideTrayProps) {
  const isDark = colorMode !== 'light';
  const isZen = theme === 'zen';
  const isMarble = theme === 'marble';
  const isLacquer = theme === 'lacquer';
  const isRedHolder = playerColor === 'r';
  const isVertical = orientation === 'vertical';

  const traySurfaceClass = isDark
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

  if (isVertical) {
    return (
      <div
        style={style}
        className={`self-stretch h-full min-h-0 w-9 sm:w-10 md:w-10.5 rounded-xl border py-2 sm:py-2.5 px-1 flex flex-col items-center justify-between select-none z-20 shrink-0 transition-colors duration-150 ${traySurfaceClass} ${className || ''}`}
      >
        <div className="flex-1 w-full min-h-0 flex flex-col items-center justify-start gap-1.5 sm:gap-2 overflow-y-auto overflow-x-hidden scrollbar-none py-1 px-0.5">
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
                      key={`v-cap-${code}-${index}`}
                      className={`piece-pop-in relative shrink-0 flex items-center justify-center ${
                        isLatest ? 'z-25' : ''
                      }`}
                      title={`Quân úp bí ẩn (${isRedPiece ? 'Đỏ' : 'Đen'})`}
                    >
                      <div
                        className={`w-[22px] h-[22px] sm:w-[24px] sm:h-[24px] md:w-[26px] md:h-[26px] rounded-full flex items-center justify-center select-none font-piece font-bold text-[10px] sm:text-[11px] border-[1.5px] shadow-2xs transition-colors ${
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
                        <span aria-hidden="true">{isRedPiece ? '紅' : '黑'}</span>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={`v-cap-${code}-${index}`}
                    className={`piece-pop-in relative shrink-0 flex items-center justify-center ${
                      isLatest ? 'z-25' : ''
                    }`}
                    title={`${piece.nameVn} (Ăn ở nước #${index + 1})`}
                  >
                    <div
                      className={`w-[22px] h-[22px] sm:w-[24px] sm:h-[24px] md:w-[26px] md:h-[26px] rounded-full flex items-center justify-center select-none font-serif font-black text-[10px] sm:text-[11px] md:text-[11.5px] border-[1.5px] shadow-2xs transition-colors ${
                        isLatest ? 'ring-2 ring-[#F59E0B]' : ''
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
          <div className={`pt-1.5 mt-1 border-t shrink-0 text-[10px] sm:text-[11px] font-mono tabular-nums font-bold text-center ${
            isLacquer
              ? 'border-[#B45309] text-[#FDE68A]'
              : isDark
              ? 'border-[#36291E] text-[#F59E0B]'
              : 'border-[#D5DFDB] text-[#0F766E]'
          }`}>
            {pieces.length}
          </div>
        )}
      </div>
    );
  }

  // Horizontal layout
  return (
    <div
      style={style}
      className={`w-full max-w-full h-9 sm:h-10 rounded-xl border px-2.5 sm:px-3 flex items-center justify-between select-none z-20 shrink-0 transition-colors duration-150 ${traySurfaceClass} ${className || ''}`}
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
                      <span aria-hidden="true">{isRedPiece ? '紅' : '黑'}</span>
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
          {pieces.length}
        </div>
      )}
    </div>
  );
});


