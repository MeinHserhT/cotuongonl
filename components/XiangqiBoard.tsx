'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import {
  PieceColor,
  PIECES,
  Move,
  BoardTheme
} from '@/lib/xiangqi-types';
import { findGeneral } from '@/lib/xiangqi-rules';
import { isHiddenPieceCode } from '@/hooks/game/jieqi-loader';
import type { CannonJumpData } from '@/components/CannonJumpAnimation';
import type { ChariotChargeData } from '@/components/ChariotChargeAnimation';
import type { HorseKickData } from '@/components/HorseKickAnimation';
import { CurveTrajectory } from '@/lib/trajectory';

const CannonJumpAnimation = dynamic(
  () => import('@/components/CannonJumpAnimation').then((m) => m.CannonJumpAnimation),
  { ssr: false }
);
const ChariotChargeAnimation = dynamic(
  () => import('@/components/ChariotChargeAnimation').then((m) => m.ChariotChargeAnimation),
  { ssr: false }
);
const HorseKickAnimation = dynamic(
  () => import('@/components/HorseKickAnimation').then((m) => m.HorseKickAnimation),
  { ssr: false }
);

export interface AnimatingPieceData {
  move: Move;
  pieceCode: string;
  targetPiece: string | null;
  trajectory: CurveTrajectory;
  startTime: number;
  duration: number;
}

interface BoardMarker {
  x: number;
  y: number;
  hasLeft: boolean;
  hasRight: boolean;
}

const BOARD_MARKERS: BoardMarker[] = [
  // Black side Cannons: Rank 2, Files 1, 7
  { x: 75, y: 125, hasLeft: true, hasRight: true },
  { x: 375, y: 125, hasLeft: true, hasRight: true },

  // Black side Pawns: Rank 3, Files 0, 2, 4, 6, 8
  { x: 25, y: 175, hasLeft: false, hasRight: true },
  { x: 125, y: 175, hasLeft: true, hasRight: true },
  { x: 225, y: 175, hasLeft: true, hasRight: true },
  { x: 325, y: 175, hasLeft: true, hasRight: true },
  { x: 425, y: 175, hasLeft: true, hasRight: false },

  // Red side Pawns: Rank 6, Files 0, 2, 4, 6, 8
  { x: 25, y: 325, hasLeft: false, hasRight: true },
  { x: 125, y: 325, hasLeft: true, hasRight: true },
  { x: 225, y: 325, hasLeft: true, hasRight: true },
  { x: 325, y: 325, hasLeft: true, hasRight: true },
  { x: 425, y: 325, hasLeft: true, hasRight: false },

  // Red side Cannons: Rank 7, Files 1, 7
  { x: 75, y: 375, hasLeft: true, hasRight: true },
  { x: 375, y: 375, hasLeft: true, hasRight: true }
];

function buildMarkerPath(cx: number, cy: number, hasLeft: boolean, hasRight: boolean, d = 4, len = 7): string {
  let p = '';
  if (hasLeft) {
    p += `M ${cx - d - len} ${cy - d} H ${cx - d} V ${cy - d - len} `;
    p += `M ${cx - d - len} ${cy + d} H ${cx - d} V ${cy + d + len} `;
  }
  if (hasRight) {
    p += `M ${cx + d + len} ${cy - d} H ${cx + d} V ${cy - d - len} `;
    p += `M ${cx + d + len} ${cy + d} H ${cx + d} V ${cy + d + len} `;
  }
  return p.trim();
}

const BOARD_MARKER_PATHS: string[] = BOARD_MARKERS.map((m) =>
  buildMarkerPath(m.x, m.y, m.hasLeft, m.hasRight)
);

const HORIZONTAL_LINES = [75, 125, 175, 225, 275, 325, 375, 425] as const;
const VERTICAL_LINES = [75, 125, 175, 225, 275, 325, 375] as const;
const TOP_FILE_NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const BOTTOM_FILE_NUMBERS = [9, 8, 7, 6, 5, 4, 3, 2, 1] as const;
const GRID_ROWS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const GRID_COLS = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;

interface BoardSvgThemeTokens {
  isLacquer: boolean;
  surfaceStops: readonly [string, string, string];
  riverStops: readonly [string, string, string];
  gridStroke: string;
  riverTextColor: string;
}

const BOARD_SVG_THEMES: Record<BoardTheme, BoardSvgThemeTokens> = {
  imperial: {
    isLacquer: false,
    surfaceStops: ['#df9b54', '#d58f48', '#cb823b'],
    riverStops: ['#c47d33', '#b26e25', '#c47d33'],
    gridStroke: '#3d1c06',
    riverTextColor: '#2b1203'
  },
  zen: {
    isLacquer: false,
    surfaceStops: ['#caa272', '#be9565', '#b28755'],
    riverStops: ['#b88958', '#a87848', '#b88958'],
    gridStroke: '#5c3917',
    riverTextColor: '#4d2d10'
  },
  marble: {
    isLacquer: false,
    surfaceStops: ['#dff2eb', '#c6e5da', '#add6c8'],
    riverStops: ['#9bc9ba', '#7fb5a4', '#9bc9ba'],
    gridStroke: '#114b43',
    riverTextColor: '#0d3b35'
  },
  lacquer: {
    isLacquer: true,
    surfaceStops: ['#221c17', '#18130f', '#100c09'],
    riverStops: ['#451a03', '#290f02', '#451a03'],
    gridStroke: '#d97706',
    riverTextColor: '#f59e0b'
  }
};

const PIECE_BG_GRADIENTS: Record<BoardTheme, string> = {
  imperial: 'radial-gradient(circle at 32% 28%, #ffffff 0%, #fffdf9 75%, #f6efe4 92%, #ede2d0 100%)',
  zen: 'radial-gradient(circle at 32% 28%, #ffffff 0%, #faf8f5 75%, #ece5d8 92%, #e2d9c8 100%)',
  marble: 'radial-gradient(circle at 32% 28%, #ffffff 0%, #f4fbf8 75%, #dceee7 92%, #c6e2d8 100%)',
  lacquer: 'radial-gradient(circle at 32% 28%, #FFFDF7 0%, #FFFDF7 68%, #FDE68A 90%, #F59E0B 100%)'
};

const PIECE_SURFACE_BOX_SHADOW =
  '0 4px 10px rgba(0,0,0,0.38), inset 0 2px 4px #ffffff, inset 0 -2px 4px rgba(0,0,0,0.22)';

const PIECE_SURFACE_STYLES: Record<BoardTheme, React.CSSProperties> = {
  imperial: { background: PIECE_BG_GRADIENTS.imperial, boxShadow: PIECE_SURFACE_BOX_SHADOW },
  zen: { background: PIECE_BG_GRADIENTS.zen, boxShadow: PIECE_SURFACE_BOX_SHADOW },
  marble: { background: PIECE_BG_GRADIENTS.marble, boxShadow: PIECE_SURFACE_BOX_SHADOW },
  lacquer: { background: PIECE_BG_GRADIENTS.lacquer, boxShadow: PIECE_SURFACE_BOX_SHADOW }
};

const HIDDEN_PIECE_STYLE: React.CSSProperties = {
  boxShadow: '0 4px 10px rgba(0,0,0,0.5), inset 0 1px 2px rgba(255,255,255,0.22)'
};

const PIECE_FONT_FAMILY =
  '"Iansui", "STKaiti", "KaiTi", "Kaiti SC", "BiauKai", "DFKai-SB", serif';

const PIECE_GLYPH_STYLES = {
  kingRed: {
    fontFamily: PIECE_FONT_FAMILY,
    textShadow:
      '0 1px 1.5px rgba(255,255,255,1), 0 -1px 2px rgba(153,27,27,0.65), 0 0 8px rgba(245,158,11,0.45)'
  } satisfies React.CSSProperties,
  kingBlack: {
    fontFamily: PIECE_FONT_FAMILY,
    textShadow:
      '0 1px 1.5px rgba(255,255,255,1), 0 -1px 2px rgba(0,0,0,0.7), 0 0 8px rgba(245,158,11,0.45)'
  } satisfies React.CSSProperties,
  normalRed: {
    fontFamily: PIECE_FONT_FAMILY,
    textShadow: '0 1px 1.5px rgba(255,255,255,1), 0 -1px 2px rgba(153,27,27,0.55)'
  } satisfies React.CSSProperties,
  normalBlack: {
    fontFamily: PIECE_FONT_FAMILY,
    textShadow: '0 1px 1.5px rgba(255,255,255,1), 0 -1px 2px rgba(0,0,0,0.65)'
  } satisfies React.CSSProperties
};

const BoardGridSvg = React.memo(function BoardGridSvg({ theme }: { theme: BoardTheme }) {
  const { isLacquer, surfaceStops, riverStops, gridStroke, riverTextColor } =
    BOARD_SVG_THEMES[theme] ?? BOARD_SVG_THEMES.imperial;

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 450 500"
      preserveAspectRatio="none"
      className="absolute inset-0 w-full h-full pointer-events-none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="boardWoodGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={surfaceStops[0]} />
          <stop offset="50%" stopColor={surfaceStops[1]} />
          <stop offset="100%" stopColor={surfaceStops[2]} />
        </linearGradient>
        <linearGradient id="riverGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={riverStops[0]} stopOpacity="0.45" />
          <stop offset="50%" stopColor={riverStops[1]} stopOpacity="0.75" />
          <stop offset="100%" stopColor={riverStops[2]} stopOpacity="0.45" />
        </linearGradient>
      </defs>

      {/* Background Surface */}
      <rect x="0" y="0" width="450" height="500" rx="12" fill="url(#boardWoodGrad)" />

      {/* Symmetrical Inner Bevel Highlight & Shadow */}
      <rect
        x="2.5"
        y="2.5"
        width="445"
        height="495"
        rx="10"
        fill="none"
        stroke={isLacquer ? 'rgba(251,191,36,0.22)' : 'rgba(255,255,255,0.22)'}
        strokeWidth="1.5"
      />
      <rect
        x="5.5"
        y="5.5"
        width="439"
        height="489"
        rx="8"
        fill="none"
        stroke="rgba(0,0,0,0.18)"
        strokeWidth="1.2"
      />

      {/* Traditional Outer Boundary Frame */}
      <rect
        x="14"
        y="14"
        width="422"
        height="472"
        rx="4"
        fill="none"
        stroke={gridStroke}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />

      {/* Inner Grid Boundary Frame */}
      <rect
        x="25"
        y="25"
        width="400"
        height="450"
        fill="none"
        stroke={gridStroke}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* River Background Band */}
      <rect x="25" y="225" width="400" height="50" fill="url(#riverGrad)" />

      {/* Inner Horizontal Lines */}
      {HORIZONTAL_LINES.map((y, i) => (
        <line
          key={`h-${i + 1}`}
          x1="25"
          y1={y}
          x2="425"
          y2={y}
          stroke={gridStroke}
          strokeWidth={1.2}
        />
      ))}

      {/* Inner Vertical Lines */}
      {VERTICAL_LINES.map((x, i) => (
        <g key={`v-${i + 1}`}>
          <line x1={x} y1="25" x2={x} y2="225" stroke={gridStroke} strokeWidth={1.2} />
          <line x1={x} y1="275" x2={x} y2="475" stroke={gridStroke} strokeWidth={1.2} />
        </g>
      ))}

      {/* Palace Diagonals (Top & Bottom) */}
      <line x1="175" y1="25" x2="275" y2="125" stroke={gridStroke} strokeWidth={1.2} />
      <line x1="275" y1="25" x2="175" y2="125" stroke={gridStroke} strokeWidth={1.2} />
      <line x1="175" y1="375" x2="275" y2="475" stroke={gridStroke} strokeWidth={1.2} />
      <line x1="275" y1="375" x2="175" y2="475" stroke={gridStroke} strokeWidth={1.2} />

      {/* Traditional Star Markers */}
      {BOARD_MARKER_PATHS.map((d, idx) => (
        <path
          key={`marker-${idx}`}
          d={d}
          stroke={gridStroke}
          strokeWidth={1.2}
          fill="none"
        />
      ))}

      {/* River Calligraphy */}
      <text
        x="110"
        y="258"
        fill={riverTextColor}
        fontSize="24"
        fontFamily="var(--font-piece), 'Iansui', 'Ma Shan Zheng', cursive, serif"
        fontWeight="bold"
        letterSpacing="8"
        opacity="0.88"
        textAnchor="middle"
      >
        楚河
      </text>
      <text
        x="340"
        y="258"
        fill={riverTextColor}
        fontSize="24"
        fontFamily="var(--font-piece), 'Iansui', 'Ma Shan Zheng', cursive, serif"
        fontWeight="bold"
        letterSpacing="8"
        opacity="0.88"
        textAnchor="middle"
      >
        漢界
      </text>
    </svg>
  );
});
BoardGridSvg.displayName = 'BoardGridSvg';

interface XiangqiBoardProps {
  board: (string | null)[][];
  theme: BoardTheme;
  colorMode?: 'dark' | 'light';
  isFlipped: boolean;
  selectedSquare: { r: number; c: number } | null;
  validMoves: Move[];
  lastMove: Move | null;
  turn: PieceColor;
  isCheck: boolean;
  isInspecting?: boolean;
  disabled?: boolean;
  onSquareClick: (r: number, c: number) => void;
  onExecuteMove: (m: Move) => void;
  // Animation props
  animatingPiece: AnimatingPieceData | null;
  animatingPieceRef: React.RefObject<HTMLDivElement | null>;
  landingEffect: { r: number; c: number; isCapture: boolean } | null;
  boardShake: 'check' | 'capture' | null;
  cannonJumpAnim: CannonJumpData | null;
  onCannonComplete: () => void;
  chariotChargeAnim: ChariotChargeData | null;
  onChariotComplete: () => void;
  horseKickAnim: HorseKickData | null;
  onHorseComplete: () => void;
  boardRef?: React.Ref<HTMLDivElement>;
  justRevealedSquare?: { r: number; c: number } | null;
  bestMoveArrow?: Move | null;
}

export const XiangqiBoard: React.FC<XiangqiBoardProps> = React.memo(({
  board,
  theme,
  colorMode = 'dark',
  isFlipped,
  selectedSquare,
  validMoves,
  lastMove,
  turn,
  isCheck,
  isInspecting = false,
  disabled = false,
  onSquareClick,
  onExecuteMove,
  animatingPiece,
  animatingPieceRef,
  landingEffect,
  boardShake,
  cannonJumpAnim,
  onCannonComplete,
  chariotChargeAnim,
  onChariotComplete,
  horseKickAnim,
  onHorseComplete,
  boardRef,
  justRevealedSquare,
  bestMoveArrow = null
}) => {
  const isZen = theme === 'zen';
  const isMarble = theme === 'marble';
  const isLacquer = theme === 'lacquer';

  // Coordinate mapping helper
  const getPct = (r: number, c: number) => {
    const dr = isFlipped ? 9 - r : r;
    const dc = isFlipped ? 8 - c : c;
    return {
      left: `${((25 + dc * 50) / 450) * 100}%`,
      top: `${((25 + dr * 50) / 500) * 100}%`
    };
  };

  // O(1) lookup maps for capturable squares & empty valid moves
  const { capturableSet, emptyValidMap } = React.useMemo(() => {
    const capSet = new Set<string>();
    const emptyMap = new Map<string, Move>();
    if (!isInspecting) {
      for (let i = 0; i < validMoves.length; i++) {
        const m = validMoves[i];
        const key = `${m.toR},${m.toC}`;
        if (board[m.toR]?.[m.toC] !== null) {
          capSet.add(key);
        } else {
          emptyMap.set(key, m);
        }
      }
    }
    return { capturableSet: capSet, emptyValidMap: emptyMap };
  }, [validMoves, board, isInspecting]);

  // Roving tabindex state in display coordinates (dr: 0..9, dc: 0..8)
  const [focusedCell, setFocusedCell] = React.useState<{ dr: number; dc: number }>({ dr: 9, dc: 4 });
  const cellRefs = React.useRef<(HTMLButtonElement | null)[][]>(
    Array.from({ length: 10 }, () => Array.from({ length: 9 }, () => null))
  );

  const focusDisplayCell = React.useCallback((dr: number, dc: number) => {
    const nextDr = Math.max(0, Math.min(9, dr));
    const nextDc = Math.max(0, Math.min(8, dc));
    setFocusedCell((prev) =>
      prev.dr === nextDr && prev.dc === nextDc ? prev : { dr: nextDr, dc: nextDc }
    );
    cellRefs.current[nextDr]?.[nextDc]?.focus({ preventScroll: true });
  }, []);

  const handleCellKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, dr: number, dc: number) => {
      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          focusDisplayCell(dr - 1, dc);
          break;
        case 'ArrowDown':
          e.preventDefault();
          focusDisplayCell(dr + 1, dc);
          break;
        case 'ArrowLeft':
          e.preventDefault();
          focusDisplayCell(dr, dc - 1);
          break;
        case 'ArrowRight':
          e.preventDefault();
          focusDisplayCell(dr, dc + 1);
          break;
        case 'Home':
          e.preventDefault();
          focusDisplayCell(dr, 0);
          break;
        case 'End':
          e.preventDefault();
          focusDisplayCell(dr, 8);
          break;
        case 'Escape':
          if (selectedSquare) {
            e.preventDefault();
            onSquareClick(selectedSquare.r, selectedSquare.c);
          }
          break;
        default:
          break;
      }
    },
    [focusDisplayCell, selectedSquare, onSquareClick]
  );

  // Find King in check for red alert ring
  const checkedGeneral = React.useMemo(
    () => (isCheck ? findGeneral(board, turn) : null),
    [isCheck, board, turn]
  );

  const isDark = colorMode !== 'light';

  // Theme tokens for SVG board and pieces (all 4 frames verified >= 4.5:1 against coordinate strips)
  const boardFrameClass = isMarble
    ? 'bg-gradient-to-b from-[#1f5c52] via-[#15463e] to-[#0e332d] border-[#09221e] shadow-[0_12px_36px_rgba(0,0,0,0.65),inset_0_1px_2px_rgba(255,255,255,0.28),inset_0_-2px_4px_rgba(0,0,0,0.45)]'
    : isLacquer
    ? 'bg-gradient-to-b from-[#2c1509] via-[#1f0e05] to-[#130802] border-[#92400e] shadow-[0_12px_36px_rgba(0,0,0,0.85),inset_0_1px_2px_rgba(251,191,36,0.35),inset_0_-2px_4px_rgba(0,0,0,0.7)]'
    : isZen
    ? isDark
      ? 'bg-gradient-to-b from-[#36291E] via-[#281E15] to-[#1F1812] border-[#5C4430] shadow-[0_14px_38px_rgba(0,0,0,0.78),inset_0_1px_2px_rgba(239,230,213,0.18),inset_0_-2px_4px_rgba(0,0,0,0.55)]'
      : 'bg-gradient-to-b from-[#6B4826] via-[#5C3C1E] to-[#4A2F17] border-[#3E2712] shadow-[0_12px_32px_rgba(19,34,38,0.22),inset_0_1px_2px_rgba(255,255,255,0.2),inset_0_-2px_4px_rgba(0,0,0,0.35)]'
    : isDark
    ? 'bg-gradient-to-b from-[#3A2818] via-[#291C10] to-[#1F1812] border-[#D97706]/50 shadow-[0_14px_38px_rgba(0,0,0,0.82),inset_0_1px_2px_rgba(239,230,213,0.22),inset_0_-2px_4px_rgba(0,0,0,0.6)]'
    : 'bg-gradient-to-b from-[#1A423F] via-[#133230] to-[#132226] border-[#0F766E] shadow-[0_14px_34px_rgba(19,34,38,0.26),inset_0_1px_2px_rgba(255,255,255,0.28),inset_0_-2px_4px_rgba(0,0,0,0.4)]';

  const coordTextClass = isLacquer ? 'text-[#FDE68A]' : 'text-[#EFE6D5]';
  const pieceBgStyle = PIECE_BG_GRADIENTS[theme] ?? PIECE_BG_GRADIENTS.imperial;
  const pieceSurfaceStyle = PIECE_SURFACE_STYLES[theme] ?? PIECE_SURFACE_STYLES.imperial;

  const pieceBorderClass = isMarble
    ? 'border-[#e6f5ef]'
    : isLacquer
    ? 'border-amber-300'
    : isZen
    ? 'border-[#f5efe6]'
    : 'border-white';

  const redPieceTextClass = isLacquer ? 'text-[#991B1B]' : 'text-[#B91C1C]';

  return (
    <div
      ref={boardRef}
      data-pond-solid="true"
      className={`relative xq-board-frame shrink-0 rounded-xl px-1.5 py-0.5 sm:px-2 sm:py-1 shadow-2xl select-none border-4 flex flex-col justify-between ${
        boardShake ? 'transition-none' : 'transition-[background-color,border-color] duration-200 ease-[var(--ease-out-smooth)]'
      } ${boardFrameClass} ${
        boardShake === 'check'
          ? 'animate-shake-intense shake-checkmate'
          : boardShake === 'capture'
          ? 'animate-shake-gentle shake-capture'
          : ''
      }`}
    >
      {/* Top File Coordinates (1..9 from opponent perspective) */}
      <div
        aria-hidden="true"
        className={`grid grid-cols-9 w-full text-center tabular-nums font-bold text-[11px] sm:text-[12px] leading-none py-0.5 shrink-0 ${coordTextClass}`}
      >
        {TOP_FILE_NUMBERS.map((num) => (
          <span key={`top-file-${num}`}>{num}</span>
        ))}
      </div>

      {/* Board Surface with SVG Lines and River (strictly 9:10 matching viewBox 450x500) */}
      <div className="relative w-full aspect-[9/10] rounded-lg overflow-hidden shadow-[inset_0_0_12px_rgba(0,0,0,0.32)] ring-1 ring-inset ring-amber-950/40">
        <BoardGridSvg theme={theme} />

        {/* Accessible 9x10 Contiguous Keyboard Grid (90 Intersections) */}
        <div
          role="grid"
          aria-label="Bàn cờ tướng 9 cột 10 hàng"
          className="absolute inset-0 grid grid-rows-10 touch-manipulation z-20"
        >
          {GRID_ROWS.map((dr) => (
            <div key={`row-${dr}`} role="row" className="grid grid-cols-9 w-full h-full min-w-0 min-h-0">
              {GRID_COLS.map((dc) => {
                const r = isFlipped ? 9 - dr : dr;
                const c = isFlipped ? 8 - dc : dc;
                const cellKey = `${r},${c}`;
                const pieceCode = board[r][c];
                const isSelected = selectedSquare?.r === r && selectedSquare?.c === c;
                const isLastMoveFrom = lastMove?.fromR === r && lastMove?.fromC === c;
                const isLastMoveTo = lastMove?.toR === r && lastMove?.toC === c;
                const isCheckedKing = checkedGeneral?.r === r && checkedGeneral?.c === c;
                const isCapturable = pieceCode !== null && capturableSet.has(cellKey);
                const emptyValidMove =
                  !isInspecting && selectedSquare ? emptyValidMap.get(cellKey) : undefined;

                const isAnimatingThisPiece =
                  animatingPiece &&
                  animatingPiece.move.fromR === r &&
                  animatingPiece.move.fromC === c;

                const isRovingFocus = focusedCell.dr === dr && focusedCell.dc === dc;
                const pieceInfo = pieceCode ? PIECES[pieceCode] : null;
                const sideLabel = pieceInfo?.color === 'r' ? 'Đỏ' : 'Đen';
                const fileNumber = 9 - dc;
                const rankNumber = 10 - dr;

                const cellAriaLabel = pieceInfo
                  ? `${isHiddenPieceCode(pieceCode) ? `Quân úp ${sideLabel}` : `Quân ${pieceInfo.nameVn} ${sideLabel}`}, hàng ${rankNumber}, cột ${fileNumber}${isSelected ? ', đang chọn' : ''}${isCapturable ? ', có thể ăn' : ''}${isCheckedKing ? ', đang bị chiếu' : ''}`
                  : `Ô trống, hàng ${rankNumber}, cột ${fileNumber}${emptyValidMove ? ', nước đi hợp lệ' : ''}`;

                return (
                  <div
                    key={`cell-${r}-${c}`}
                    role="gridcell"
                    aria-selected={isSelected}
                    className="relative w-full h-full min-w-0 min-h-0 flex items-center justify-center"
                  >
                    <button
                      ref={(el) => {
                        cellRefs.current[dr][dc] = el;
                      }}
                      type="button"
                      tabIndex={isRovingFocus ? 0 : -1}
                      aria-label={cellAriaLabel}
                      aria-pressed={isSelected || undefined}
                      aria-disabled={disabled || undefined}
                      onFocus={() =>
                        setFocusedCell((prev) =>
                          prev.dr === dr && prev.dc === dc ? prev : { dr, dc }
                        )
                      }
                      onKeyDown={(e) => handleCellKeyDown(e, dr, dc)}
                      onClick={() => {
                        if (disabled || animatingPiece) return;
                        if (emptyValidMove) {
                          onExecuteMove(emptyValidMove);
                          return;
                        }
                        onSquareClick(r, c);
                      }}
                      className="relative w-full h-full min-w-0 min-h-0 flex items-center justify-center bg-transparent border-0 p-0 group touch-manipulation focus-visible:z-40 focus-visible:outline-2 focus-visible:outline-[var(--border-focus)] focus-visible:-outline-offset-2 rounded-sm"
                    >
                      {/* Selected square indicator */}
                      {isSelected && (
                        <div className="absolute w-[90%] h-[90%] rounded-full border-2 border-[#F59E0B] bg-[#F59E0B]/20 ring-2 ring-[#FDE68A] pointer-events-none z-30" />
                      )}

                      {/* Last move: Origin square */}
                      {isLastMoveFrom && !isSelected && (
                        <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-15">
                          <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-[#F59E0B]/25 border-2 border-dashed border-[#F59E0B] flex items-center justify-center">
                            <div className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-[#F59E0B]" />
                          </div>
                        </div>
                      )}

                      {/* Last move: Destination square */}
                      {isLastMoveTo && !isSelected && (
                        <>
                          <div className="absolute w-[90%] h-[90%] rounded-full border-2 border-[#F59E0B] bg-[#F59E0B]/15 ring-2 ring-[#FDE68A]/70 pointer-events-none z-25" />
                          <div className="absolute top-[4%] right-[4%] w-2.5 h-2.5 rounded-full bg-[#F59E0B] border border-[#120E0A] pointer-events-none z-30" />
                        </>
                      )}

                      {/* Valid move dot on empty square (WCAG 1.4.11 >= 7:1 ring contrast) */}
                      {emptyValidMove && !pieceCode && (
                        <span
                          aria-hidden="true"
                          className="block w-3.5 h-3.5 sm:w-4 sm:h-4 rounded-full bg-[#34D399] border-2 border-[#120E0A] shadow-[0_1px_4px_rgba(0,0,0,0.45)] transition-transform duration-150 ease-[var(--ease-out-smooth)] [@media(hover:hover)]:group-hover:scale-125 group-active:scale-110 pointer-events-none z-30"
                        />
                      )}

                      {/* Chess piece rendering */}
                      {pieceCode && !isAnimatingThisPiece && (() => {
                        const piece = PIECES[pieceCode];
                        if (!piece) return null;
                        const isRed = piece.color === 'r';
                        const isKing = piece.type === 'k';
                        const isHidden = isHiddenPieceCode(pieceCode);
                        const isJustRevealed = justRevealedSquare?.r === r && justRevealedSquare?.c === c;

                        if (isHidden) {
                          return (
                            <div
                              className={`piece relative w-[86.4%] h-[86.4%] rounded-full flex items-center justify-center select-none border-2 transition-transform duration-150 ease-[var(--ease-out-smooth)] ${
                                isSelected ? 'scale-110 shadow-2xl ring-2 ring-[#F59E0B]' : '[@media(hover:hover)]:group-hover:scale-105'
                              } ${
                                isRed
                                  ? 'bg-[#7F1D1D] border-[#F59E0B] text-[#FDE68A]'
                                  : 'bg-[#2C221A] border-[#A89279] text-[#F5EAD6]'
                              }`}
                              style={HIDDEN_PIECE_STYLE}
                            >
                              <div
                                className={`absolute inset-[3px] rounded-full pointer-events-none ${
                                  isRed
                                    ? 'border-2 border-dashed border-[#F59E0B]'
                                    : 'border border-solid border-[#A89279]'
                                }`}
                              />

                              {isCapturable && (
                                <div className="absolute -inset-1 rounded-full border-2 border-[#DC2626] bg-[#DC2626]/20 ring-2 ring-[#FCA5A5] pointer-events-none flex items-center justify-center z-40">
                                  <div className="w-[84%] h-[84%] rounded-full border border-dashed border-[#FCA5A5] pointer-events-none" />
                                </div>
                              )}
                            </div>
                          );
                        }

                        const glyphStyle = isKing
                          ? isRed
                            ? PIECE_GLYPH_STYLES.kingRed
                            : PIECE_GLYPH_STYLES.kingBlack
                          : isRed
                          ? PIECE_GLYPH_STYLES.normalRed
                          : PIECE_GLYPH_STYLES.normalBlack;

                        return (
                          <div
                            className={`piece relative w-[86.4%] h-[86.4%] rounded-full flex items-center justify-center select-none border-2 transition-transform duration-150 ease-[var(--ease-out-smooth)] ${
                              isSelected ? 'scale-110 shadow-2xl' : '[@media(hover:hover)]:group-hover:scale-105'
                            } ${isKing ? 'piece-king' : ''} ${
                              isCheckedKing ? 'piece-king-in-check' : ''
                            } ${
                              isJustRevealed ? 'ring-3 ring-[#F59E0B] shadow-[0_0_14px_rgba(245,158,11,0.7)]' : ''
                            } ${pieceBorderClass} ${isRed ? redPieceTextClass : 'text-[#1C130D]'}`}
                            style={pieceSurfaceStyle}
                          >
                            <div className="absolute inset-[2px] sm:inset-[3px] rounded-full border border-[#a89279]/50 pointer-events-none" />

                            <span
                              aria-hidden="true"
                              className="font-piece font-bold select-none pointer-events-none text-[clamp(15px,4.5vw,28px)] sm:text-[24px] md:text-[28px] tracking-tight leading-none"
                              style={glyphStyle}
                            >
                              {piece.nameCn}
                            </span>

                            {isCapturable && (
                              <div className="absolute -inset-1 rounded-full border-2 border-[#DC2626] bg-[#DC2626]/20 ring-2 ring-[#FCA5A5] pointer-events-none flex items-center justify-center z-40">
                                <div className="w-[84%] h-[84%] rounded-full border border-dashed border-[#FCA5A5] pointer-events-none" />
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        {/* Best Move Arrow Overlay (AI Review / Hint) */}
        {bestMoveArrow && (() => {
          const fromDr = isFlipped ? 9 - bestMoveArrow.fromR : bestMoveArrow.fromR;
          const fromDc = isFlipped ? 8 - bestMoveArrow.fromC : bestMoveArrow.fromC;
          const toDr = isFlipped ? 9 - bestMoveArrow.toR : bestMoveArrow.toR;
          const toDc = isFlipped ? 8 - bestMoveArrow.toC : bestMoveArrow.toC;

          const x1 = 25 + fromDc * 50;
          const y1 = 25 + fromDr * 50;
          const x2 = 25 + toDc * 50;
          const y2 = 25 + toDr * 50;

          const dx = x2 - x1;
          const dy = y2 - y1;
          const dist = Math.hypot(dx, dy);
          if (dist < 1) return null;

          const ux = dx / dist;
          const uy = dy / dist;
          const px = -uy;
          const py = ux;

          const startOff = Math.min(10, dist * 0.2);
          const tipOff = Math.min(6, dist * 0.12);
          const headLen = Math.min(20, dist * 0.42);
          const headHalfW = 11;
          const shaftHalfW = 4.2;

          const sx = x1 + ux * startOff;
          const sy = y1 + uy * startOff;
          const tx = x2 - ux * tipOff;
          const ty = y2 - uy * tipOff;
          const bx = tx - ux * headLen;
          const by = ty - uy * headLen;

          const arrowPath = [
            `M ${(sx + px * shaftHalfW).toFixed(2)} ${(sy + py * shaftHalfW).toFixed(2)}`,
            `L ${(bx + px * shaftHalfW).toFixed(2)} ${(by + py * shaftHalfW).toFixed(2)}`,
            `L ${(bx + px * headHalfW).toFixed(2)} ${(by + py * headHalfW).toFixed(2)}`,
            `L ${tx.toFixed(2)} ${ty.toFixed(2)}`,
            `L ${(bx - px * headHalfW).toFixed(2)} ${(by - py * headHalfW).toFixed(2)}`,
            `L ${(bx - px * shaftHalfW).toFixed(2)} ${(by - py * shaftHalfW).toFixed(2)}`,
            `L ${(sx - px * shaftHalfW).toFixed(2)} ${(sy - py * shaftHalfW).toFixed(2)}`,
            'Z'
          ].join(' ');

          const arrowFill = isMarble ? '#F59E0B' : '#10B981';
          const arrowStroke = isMarble ? '#78350F' : '#064E3B';

          return (
            <svg
              aria-hidden="true"
              viewBox="0 0 450 500"
              preserveAspectRatio="none"
              className="absolute inset-0 w-full h-full pointer-events-none z-35"
              xmlns="http://www.w3.org/2000/svg"
            >
              <g opacity="0.86" style={{ filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.45))' }}>
                <circle
                  cx={x1}
                  cy={y1}
                  r="6.5"
                  fill={arrowFill}
                  stroke={arrowStroke}
                  strokeWidth="1.8"
                />
                <path
                  d={arrowPath}
                  fill={arrowFill}
                  stroke={arrowStroke}
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              </g>
            </svg>
          );
        })()}

        {/* Non-interactive Animation Layer */}
        <div className="absolute inset-0 pointer-events-none z-40">
          {/* Dynamic Parabolic Flight Piece */}
          {animatingPiece && (() => {
            const animPiece = PIECES[animatingPiece.pieceCode];
            const isRed = animPiece?.color === 'r';
            const isAnimKing = animPiece?.type === 'k';
            const isHiddenAnim = isHiddenPieceCode(animatingPiece.pieceCode);
            const initPt = animatingPiece.trajectory.getPoint(0);

            const animKey = `${animatingPiece.move.fromR}-${animatingPiece.move.fromC}-${animatingPiece.move.toR}-${animatingPiece.move.toC}-${animatingPiece.startTime}`;

            if (isHiddenAnim) {
              return (
                <div
                  key={animKey}
                  ref={animatingPieceRef}
                  className={`piece-flying absolute z-50 pointer-events-none w-[9.6%] h-[8.64%] rounded-full flex items-center justify-center select-none border-2 ${
                    isRed
                      ? 'bg-[#7F1D1D] border-[#F59E0B] text-[#FDE68A]'
                      : 'bg-[#2C221A] border-[#A89279] text-[#F5EAD6]'
                  }`}
                  style={{
                    left: `${initPt.pctX}%`,
                    top: `${initPt.pctY}%`,
                    transform: 'translate3d(-50%, -50%, 0) scale(1)',
                    willChange: 'transform',
                    boxShadow: '0 6px 16px rgba(0,0,0,0.55), inset 0 1px 2px rgba(255,255,255,0.22)'
                  }}
                >
                  <div
                    className={`absolute inset-[3px] rounded-full pointer-events-none ${
                      isRed
                        ? 'border-2 border-dashed border-[#F59E0B]'
                        : 'border border-solid border-[#A89279]'
                    }`}
                  />
                </div>
              );
            }

            const animGlyphStyle = isAnimKing
              ? isRed
                ? PIECE_GLYPH_STYLES.kingRed
                : PIECE_GLYPH_STYLES.kingBlack
              : isRed
              ? PIECE_GLYPH_STYLES.normalRed
              : PIECE_GLYPH_STYLES.normalBlack;

            return (
              <div
                key={animKey}
                ref={animatingPieceRef}
                className={`piece-flying absolute z-50 pointer-events-none w-[9.6%] h-[8.64%] rounded-full flex items-center justify-center select-none border-2 ${
                  isAnimKing ? 'piece-king' : ''
                } ${pieceBorderClass} ${isRed ? redPieceTextClass : 'text-[#1C130D]'}`}
                style={{
                  left: `${initPt.pctX}%`,
                  top: `${initPt.pctY}%`,
                  transform: 'translate3d(-50%, -50%, 0) scale(1)',
                  willChange: 'transform',
                  background: pieceBgStyle,
                  boxShadow: '0 6px 16px rgba(0,0,0,0.45), inset 0 2px 4px #ffffff'
                }}
              >
                <div className="absolute inset-[2px] sm:inset-[3px] rounded-full border border-[#a89279]/50 pointer-events-none" />
                <span
                  aria-hidden="true"
                  className="font-piece font-bold select-none pointer-events-none text-[clamp(15px,4.5vw,28px)] sm:text-[24px] md:text-[28px] tracking-tight leading-none"
                  style={animGlyphStyle}
                >
                  {animPiece?.nameCn}
                </span>
              </div>
            );
          })()}

          {/* Landing Shockwave Ripple */}
          {landingEffect && (
            <div
              className={`absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none z-30 rounded-full shockwave-ripple ${
                landingEffect.isCapture
                  ? 'w-[9.6%] h-[8.64%] border-2 border-red-500 bg-red-500/30'
                  : 'w-[9.6%] h-[8.64%] border-2 border-amber-400 bg-amber-400/25'
              }`}
              style={getPct(landingEffect.r, landingEffect.c)}
            />
          )}

          {/* Cannon Jump & Attack Animation */}
          {cannonJumpAnim && (
            <CannonJumpAnimation
              data={cannonJumpAnim}
              onComplete={onCannonComplete}
            />
          )}

          {/* Chariot Charge & Dust Trail Animation */}
          {chariotChargeAnim && (
            <ChariotChargeAnimation
              data={chariotChargeAnim}
              onComplete={onChariotComplete}
            />
          )}

          {/* Horse Kick & Clatter Animation */}
          {horseKickAnim && (
            <HorseKickAnimation
              data={horseKickAnim}
              onComplete={onHorseComplete}
            />
          )}
        </div>
      </div>

      {/* Bottom File Coordinates (9..1 from bottom player perspective) */}
      <div
        aria-hidden="true"
        className={`grid grid-cols-9 w-full text-center tabular-nums font-bold text-[11px] sm:text-[12px] leading-none py-0.5 shrink-0 ${coordTextClass}`}
      >
        {BOTTOM_FILE_NUMBERS.map((num) => (
          <span key={`bottom-file-${num}`}>{num}</span>
        ))}
      </div>
    </div>
  );
});

XiangqiBoard.displayName = 'XiangqiBoard';
