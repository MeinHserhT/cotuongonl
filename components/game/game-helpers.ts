import {
  BotDifficulty,
  GameVariant,
  INITIAL_BOARD,
  MoveRecord,
  PieceColor
} from '@/lib/xiangqi-types';
import { formatNotation, isKingInCheck } from '@/lib/xiangqi-rules';
import type { LocalUndoSnapshot } from '@/lib/game-serialization';
import type { UserProfileData } from '@/lib/firebase';
import type { CapturedPieceRecord } from '@/hooks/useXiangqiGame';
import type { RoomState } from '@/lib/multiplayer-types';

export type GameModeOption = 'pve-red' | 'pve-black' | 'pvp' | 'online';

export interface LocalVariantStats {
  games: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface VariantStatsSummary extends LocalVariantStats {
  elo: number;
  winRate: number;
}

export interface PlayerDisplayState {
  isRedAtBottom: boolean;
  isTopAi: boolean;
  isBottomAi: boolean;
  topPlayerName: string;
  bottomPlayerName: string;
  topBadgeLabel: string;
  bottomBadgeLabel: string;
  topTimerValue: number;
  bottomTimerValue: number;
  topPlayerElo: number | undefined;
  bottomPlayerElo: number | undefined;
}

export interface OpeningPresetState {
  workingBoard: (string | null)[][];
  emptyHidden: (string | null)[][];
  presetRecords: MoveRecord[];
  presetUndoSnapshots: LocalUndoSnapshot[];
  currentSide: PieceColor;
  mode: 'pve-red' | 'pve-black';
  openingName: string;
  sideLabel: string;
}

export const DIFFICULTY_LABELS: Record<BotDifficulty, string> = {
  easy: 'Nhập môn',
  medium: 'Cơ bản',
  hard: 'Cao thủ',
  master: 'Kiện tướng'
};

export function formatClockSeconds(s: number): string {
  return `${Math.floor(s / 60)}:${(s % 60).toString().padStart(2, '0')}`;
}

export function normalizeSetupTimeLimit(limit: number): number {
  return [0, 300, 600, 900].includes(limit) ? limit : 600;
}

export function buildModeBadgeLabel(
  variant: GameVariant,
  gameMode: GameModeOption,
  difficulty: BotDifficulty,
  roomCode?: string
): string {
  const variantLabel = variant === 'jieqi' ? 'Cờ Úp' : 'Cờ Ngửa';
  if (gameMode === 'online') {
    const code = roomCode ? ` #${roomCode}` : '';
    return `${variantLabel} · Trực tuyến${code}`;
  }
  if (gameMode === 'pvp') {
    return `${variantLabel} · 2 người`;
  }
  return `${variantLabel} · Máy ${DIFFICULTY_LABELS[difficulty]}`;
}

export function buildOnlineCapturedRecords(moveHistory: MoveRecord[]): CapturedPieceRecord[] {
  const captured: CapturedPieceRecord[] = [];
  for (let i = 0; i < moveHistory.length; i++) {
    const rec = moveHistory[i];
    if (rec.captured) {
      captured.push({
        id: `online_${i}_${rec.captured}`,
        actualCode: rec.capturedActual || rec.captured,
        capturedBy: i % 2 === 0 ? 'r' : 'b',
        wasHidden: rec.captured.endsWith('_u')
      });
    }
  }
  return captured;
}

export function buildVariantStats(
  profile: UserProfileData | null,
  localEloStandard: number,
  localEloJieqi: number,
  localStatsStandard: LocalVariantStats,
  localStatsJieqi: LocalVariantStats
): {
  eloStd: number;
  eloJq: number;
  statsStandardData: VariantStatsSummary;
  statsJieqiData: VariantStatsSummary;
} {
  const eloStd = profile?.eloStandard ?? profile?.elo ?? localEloStandard;
  const eloJq = profile?.eloJieqi ?? localEloJieqi;

  const stdGames = profile?.gamesPlayedStandard ?? profile?.gamesPlayed ?? localStatsStandard.games;
  const stdWins = profile?.winsStandard ?? profile?.wins ?? localStatsStandard.wins;
  const jqGames = profile?.gamesPlayedJieqi ?? localStatsJieqi.games;
  const jqWins = profile?.winsJieqi ?? localStatsJieqi.wins;

  const statsStandardData: VariantStatsSummary = {
    elo: eloStd,
    games: stdGames,
    wins: stdWins,
    losses: profile?.lossesStandard ?? profile?.losses ?? localStatsStandard.losses,
    draws: profile?.drawsStandard ?? profile?.draws ?? localStatsStandard.draws,
    winRate:
      profile?.winRateStandard ??
      profile?.winRate ??
      (stdGames > 0 ? Math.round((stdWins / stdGames) * 100) : 0)
  };

  const statsJieqiData: VariantStatsSummary = {
    elo: eloJq,
    games: jqGames,
    wins: jqWins,
    losses: profile?.lossesJieqi ?? localStatsJieqi.losses,
    draws: profile?.drawsJieqi ?? localStatsJieqi.draws,
    winRate:
      profile?.winRateJieqi ??
      (jqGames > 0 ? Math.round((jqWins / jqGames) * 100) : 0)
  };

  return { eloStd, eloJq, statsStandardData, statsJieqiData };
}

export function buildPlayerDisplayState(params: {
  gameMode: GameModeOption;
  difficulty: BotDifficulty;
  isFlipped: boolean;
  userDisplayName: string | null | undefined;
  activeUserElo: number;
  localTopTimer: number;
  localBottomTimer: number;
  onlineRedTimer: number;
  onlineBlackTimer: number;
  roomState: RoomState | null;
  myColor: PieceColor | null;
  isSpectator: boolean;
}): PlayerDisplayState {
  const {
    gameMode,
    difficulty,
    isFlipped,
    userDisplayName,
    activeUserElo,
    localTopTimer,
    localBottomTimer,
    onlineRedTimer,
    onlineBlackTimer,
    roomState,
    myColor,
    isSpectator
  } = params;

  const isRedAtBottom = !isFlipped;
  const aiLabel = `Máy · ${DIFFICULTY_LABELS[difficulty]}`;
  const humanDisplayName = userDisplayName || 'Bạn';

  const redOwnerName =
    gameMode === 'online'
      ? roomState?.redPlayer?.name || (myColor === 'r' && !isSpectator ? 'Bạn' : 'Bên Đỏ')
      : gameMode === 'pvp'
      ? 'Người chơi 1 (Đỏ)'
      : gameMode === 'pve-black'
      ? aiLabel
      : humanDisplayName;

  const blackOwnerName =
    gameMode === 'online'
      ? roomState?.blackPlayer?.name || (myColor === 'b' && !isSpectator ? 'Bạn' : 'Bên Đen')
      : gameMode === 'pvp'
      ? 'Người chơi 2 (Đen)'
      : gameMode === 'pve-red'
      ? aiLabel
      : humanDisplayName;

  const redBadgeLabel =
    gameMode === 'online'
      ? isSpectator
        ? 'Quân Đỏ'
        : myColor === 'r'
        ? 'Bạn'
        : 'Đối thủ'
      : gameMode === 'pvp'
      ? 'P1'
      : gameMode === 'pve-black'
      ? aiLabel
      : 'Bạn';

  const blackBadgeLabel =
    gameMode === 'online'
      ? isSpectator
        ? 'Quân Đen'
        : myColor === 'b'
        ? 'Bạn'
        : 'Đối thủ'
      : gameMode === 'pvp'
      ? 'P2'
      : gameMode === 'pve-red'
      ? aiLabel
      : 'Bạn';

  const isTopAi =
    gameMode === 'pve-red'
      ? isRedAtBottom
      : gameMode === 'pve-black'
      ? !isRedAtBottom
      : false;
  const isBottomAi =
    gameMode === 'pve-red'
      ? !isRedAtBottom
      : gameMode === 'pve-black'
      ? isRedAtBottom
      : false;

  const bottomTimerValue =
    gameMode === 'online'
      ? isRedAtBottom
        ? onlineRedTimer
        : onlineBlackTimer
      : localBottomTimer;

  const topTimerValue =
    gameMode === 'online'
      ? !isRedAtBottom
        ? onlineRedTimer
        : onlineBlackTimer
      : localTopTimer;

  const topPlayerElo =
    gameMode === 'online'
      ? isRedAtBottom
        ? roomState?.blackPlayer?.elo
        : roomState?.redPlayer?.elo
      : isTopAi || (gameMode === 'pvp' && isRedAtBottom)
      ? undefined
      : activeUserElo;

  const bottomPlayerElo =
    gameMode === 'online'
      ? isRedAtBottom
        ? roomState?.redPlayer?.elo
        : roomState?.blackPlayer?.elo
      : isBottomAi || (gameMode === 'pvp' && !isRedAtBottom)
      ? undefined
      : activeUserElo;

  return {
    isRedAtBottom,
    isTopAi,
    isBottomAi,
    topPlayerName: isRedAtBottom ? blackOwnerName : redOwnerName,
    bottomPlayerName: isRedAtBottom ? redOwnerName : blackOwnerName,
    topBadgeLabel: isRedAtBottom ? blackBadgeLabel : redBadgeLabel,
    bottomBadgeLabel: isRedAtBottom ? redBadgeLabel : blackBadgeLabel,
    topTimerValue,
    bottomTimerValue,
    topPlayerElo,
    bottomPlayerElo
  };
}

export async function buildOpeningPresetState(openingId: string): Promise<OpeningPresetState> {
  const { OPENING_CATALOG, OPENING_PRACTICE_PRESETS } = await import('@/lib/xiangqi-openings');
  const preset = OPENING_PRACTICE_PRESETS[openingId] ?? {
    mode: 'pve-red' as const,
    moves: [{ fromR: 7, fromC: 7, toR: 7, toC: 4 }]
  };

  const emptyHidden: (string | null)[][] = Array.from({ length: 10 }, () =>
    Array<string | null>(9).fill(null)
  );
  const workingBoard: (string | null)[][] = INITIAL_BOARD.map((row) => [...row]);
  const presetRecords: MoveRecord[] = [];
  const presetUndoSnapshots: LocalUndoSnapshot[] = [
    {
      board: workingBoard.map((row) => [...row]),
      hiddenBoard: emptyHidden.map((row) => [...row]),
      capturedRecords: []
    }
  ];
  let currentSide: PieceColor = 'r';

  for (const move of preset.moves) {
    const piece = workingBoard[move.fromR]?.[move.fromC];
    if (!piece) break;
    const captured = workingBoard[move.toR]?.[move.toC] ?? null;
    const boardBefore = workingBoard.map((row) => [...row]);
    workingBoard[move.toR][move.toC] = piece;
    workingBoard[move.fromR][move.fromC] = null;
    const nextSide: PieceColor = currentSide === 'r' ? 'b' : 'r';
    const inCheck = isKingInCheck(workingBoard, nextSide);
    const notation = formatNotation(boardBefore, move, inCheck);
    presetRecords.push({
      move,
      piece,
      captured,
      notation,
      boardAfter: workingBoard.map((row) => [...row])
    });
    presetUndoSnapshots.push({
      board: workingBoard.map((row) => [...row]),
      hiddenBoard: emptyHidden.map((row) => [...row]),
      capturedRecords: []
    });
    currentSide = nextSide;
  }

  return {
    workingBoard,
    emptyHidden,
    presetRecords,
    presetUndoSnapshots,
    currentSide,
    mode: preset.mode,
    openingName: OPENING_CATALOG[openingId]?.nameVn || 'khai cuộc đã chọn',
    sideLabel: preset.mode === 'pve-black' ? 'Đen' : 'Đỏ'
  };
}
