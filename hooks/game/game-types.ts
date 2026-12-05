import type {
  BotDifficulty,
  GameVariant,
  Move,
  MoveRecord,
  PieceColor
} from '@/lib/xiangqi-types';
import type { LocalUndoSnapshot } from '@/lib/game-serialization';
import type { CannonJumpData } from '@/components/CannonJumpAnimation';
import type { ChariotChargeData } from '@/components/ChariotChargeAnimation';
import type { HorseKickData } from '@/components/HorseKickAnimation';

export type GameMode = 'pve-red' | 'pve-black' | 'pvp' | 'online';

export interface BoardSquare {
  r: number;
  c: number;
}

export interface LandingEffectState {
  r: number;
  c: number;
  isCapture: boolean;
}

export interface UseXiangqiGameOptions {
  initialVariant?: GameVariant;
  isPaused?: boolean;
  onMove?: (move: Move) => void;
  onWrongTurnClick?: (clickedColor: PieceColor, currentTurn: PieceColor) => void;
  onPerpetualCheckWarning?: (count: number, color: PieceColor) => void;
  onGameEnd?: (result: 'win' | 'loss' | 'draw', movesCount: number) => void;
  onBoardImpact?: (type: 'capture' | 'check') => void;
}

export interface CapturedPieceRecord {
  id: string;
  actualCode: string;
  capturedBy: PieceColor;
  wasHidden: boolean;
}

export interface RestoreSavedGameParams {
  board: (string | null)[][];
  hiddenBoard: (string | null)[][];
  variant: GameVariant;
  turn: PieceColor;
  moveHistory: MoveRecord[];
  capturedRecords: CapturedPieceRecord[];
  undoSnapshots: LocalUndoSnapshot[];
  gameMode: GameMode;
  difficulty?: BotDifficulty;
  timeLimit?: number;
}

export interface SpecialCaptureAnims {
  cannonJump?: CannonJumpData;
  chariotCharge?: ChariotChargeData;
  horseKick?: HorseKickData;
}
