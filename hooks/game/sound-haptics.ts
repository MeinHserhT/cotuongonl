import type { BoardTheme } from '@/lib/xiangqi-types';
import type { AudioEngine } from '@/lib/audio';
import { triggerHaptic } from '@/lib/mobile-ergonomics';

export interface PersistedGameSettings {
  enablePieceAnimations?: boolean;
  enableHaptics?: boolean;
  enableWakeLock?: boolean;
  showEvalBar?: boolean;
  theme?: BoardTheme;
}

const VALID_BOARD_THEMES: ReadonlySet<BoardTheme> = new Set([
  'imperial',
  'zen',
  'marble',
  'lacquer'
]);

export function readPersistedGameSettings(): PersistedGameSettings {
  const result: PersistedGameSettings = {};
  try {
    const savedAnim = localStorage.getItem('xiangqi_enable_piece_animations');
    if (savedAnim !== null) result.enablePieceAnimations = savedAnim === 'true';

    const savedHaptics = localStorage.getItem('xiangqi_enable_haptics');
    if (savedHaptics !== null) result.enableHaptics = savedHaptics === 'true';

    const savedWake = localStorage.getItem('xiangqi_enable_wakelock');
    if (savedWake !== null) result.enableWakeLock = savedWake === 'true';

    const savedEvalBar = localStorage.getItem('xiangqi_show_eval_bar');
    if (savedEvalBar !== null) result.showEvalBar = savedEvalBar === 'true';

    const savedTheme = localStorage.getItem('xiangqi_board_theme') as BoardTheme | null;
    if (savedTheme && VALID_BOARD_THEMES.has(savedTheme)) {
      result.theme = savedTheme;
    }
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return result;
}

export function persistGameSetting(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Ignore storage write errors
  }
}

export function playMoveImpactFeedback(params: {
  isCapture: boolean;
  nextInCheck: boolean;
  audioEngine: AudioEngine | null;
  enableHaptics: boolean;
  triggerBoardShake: (type: 'check' | 'capture') => void;
  onCaptureLanding: () => void;
  onBoardImpact?: (type: 'capture' | 'check') => void;
  skipImpactAudio?: boolean;
}): void {
  const {
    isCapture,
    nextInCheck,
    audioEngine,
    enableHaptics,
    triggerBoardShake,
    onCaptureLanding,
    onBoardImpact,
    skipImpactAudio = false
  } = params;

  if (isCapture) {
    if (!skipImpactAudio) {
      audioEngine?.playCapture();
    }
    triggerHaptic('capture', enableHaptics);
    onCaptureLanding();
  } else {
    if (!skipImpactAudio) {
      audioEngine?.playMove();
    }
    triggerHaptic('move', enableHaptics);
  }

  if (nextInCheck) {
    audioEngine?.playCheck();
    triggerHaptic('check', enableHaptics);
    triggerBoardShake('check');
    onBoardImpact?.('check');
  } else if (isCapture) {
    onBoardImpact?.('capture');
  }
}

export function playGameOverFeedback(
  resultType: 'victory' | 'defeat' | 'draw',
  audioEngine: AudioEngine | null,
  enableHaptics: boolean,
  triggerVictoryHaptic: boolean
): void {
  if (resultType === 'draw') {
    audioEngine?.playDraw();
    return;
  }
  if (resultType === 'victory') {
    audioEngine?.playVictory();
    if (triggerVictoryHaptic) {
      triggerHaptic('victory', enableHaptics);
    }
  } else {
    audioEngine?.playDefeat();
  }
}
