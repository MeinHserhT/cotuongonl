'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  PieceColor,
  PIECES,
  INITIAL_BOARD,
  Move,
  MoveRecord,
  BoardTheme,
  BotDifficulty,
  GameVariant
} from '@/lib/xiangqi-types';
import {
  isKingInCheck,
  getLegalMoves,
  getAllLegalMoves,
  formatNotation,
  findCannonScreenPiece,
  detectPerpetualCheck
} from '@/lib/xiangqi-rules';
import type { LocalUndoSnapshot } from '@/lib/game-serialization';
import { computeAIMoveAsync } from '@/lib/ai-worker-client';
import { triggerHaptic } from '@/lib/mobile-ergonomics';
import type { AudioEngine } from '@/lib/audio';
import { computeCurveTrajectory, computeStraightTrajectory } from '@/lib/trajectory';
import type { CannonJumpData } from '@/components/CannonJumpAnimation';
import type { ChariotChargeData } from '@/components/ChariotChargeAnimation';
import type { HorseKickData } from '@/components/HorseKickAnimation';
import type { AnimatingPieceData } from '@/components/XiangqiBoard';
import type { GameOverModalData } from '@/components/GameModals';

type JieqiRulesModule = typeof import('@/lib/jieqi-rules');
let cachedJieqiRules: JieqiRulesModule | null = null;
let jieqiRulesPromise: Promise<JieqiRulesModule> | null = null;

function loadJieqiRules(): Promise<JieqiRulesModule> {
  if (cachedJieqiRules) return Promise.resolve(cachedJieqiRules);
  if (!jieqiRulesPromise) {
    jieqiRulesPromise = import('@/lib/jieqi-rules')
      .then((mod) => {
        cachedJieqiRules = mod;
        return mod;
      })
      .catch((err) => {
        jieqiRulesPromise = null;
        throw err;
      });
  }
  return jieqiRulesPromise;
}

function isHiddenPieceCode(pieceCode: string | null | undefined): boolean {
  return pieceCode === 'r_u' || pieceCode === 'b_u';
}

function createInitialJieqiVisibleBoardFallback(): (string | null)[][] {
  return INITIAL_BOARD.map((row) =>
    row.map((cell) => {
      if (!cell) return null;
      if (cell === 'r_k' || cell === 'b_k') return cell;
      return cell.startsWith('r') ? 'r_u' : 'b_u';
    })
  );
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

export function useXiangqiGame(
  audioEngineRef: React.RefObject<AudioEngine | null>,
  options?: UseXiangqiGameOptions
) {
  const onMoveRef = useRef(options?.onMove);
  useEffect(() => {
    onMoveRef.current = options?.onMove;
  }, [options?.onMove]);

  const onWrongTurnClickRef = useRef(options?.onWrongTurnClick);
  useEffect(() => {
    onWrongTurnClickRef.current = options?.onWrongTurnClick;
  }, [options?.onWrongTurnClick]);

  const onPerpetualCheckWarningRef = useRef(options?.onPerpetualCheckWarning);
  useEffect(() => {
    onPerpetualCheckWarningRef.current = options?.onPerpetualCheckWarning;
  }, [options?.onPerpetualCheckWarning]);

  const onGameEndRef = useRef(options?.onGameEnd);
  useEffect(() => {
    onGameEndRef.current = options?.onGameEnd;
  }, [options?.onGameEnd]);

  const onBoardImpactRef = useRef(options?.onBoardImpact);
  useEffect(() => {
    onBoardImpactRef.current = options?.onBoardImpact;
  }, [options?.onBoardImpact]);

  // Game Variant State: 'standard' (Cờ Sáng) | 'jieqi' (Cờ Úp)
  const [variant, setVariant] = useState<GameVariant>(options?.initialVariant || 'standard');
  const [jieqiRulesReady, setJieqiRulesReady] = useState<boolean>(() => cachedJieqiRules !== null);
  const jieqiInitSeqRef = useRef<number>(0);
  const pendingJieqiInitSeqRef = useRef<number>(0);
  const [hiddenBoard, setHiddenBoard] = useState<(string | null)[][]>(() =>
    Array.from({ length: 10 }, () => Array(9).fill(null))
  );
  const [justRevealedSquare, setJustRevealedSquare] = useState<{ r: number; c: number } | null>(null);

  useEffect(() => {
    if (variant !== 'jieqi' || jieqiRulesReady) return;
    let cancelled = false;
    void loadJieqiRules()
      .then(() => {
        if (!cancelled) setJieqiRulesReady(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [variant, jieqiRulesReady]);

  const [board, setBoard] = useState<(string | null)[][]>(() => INITIAL_BOARD.map(r => [...r]));
  const [turn, setTurn] = useState<PieceColor>('r');
  const [selectedSquare, setSelectedSquare] = useState<{ r: number; c: number } | null>(null);
  const [validMoves, setValidMoves] = useState<Move[]>([]);
  const [lastMove, setLastMove] = useState<Move | null>(null);
  const [moveHistory, setMoveHistory] = useState<MoveRecord[]>([]);
  const [inspectMoveIndex, setInspectMoveIndex] = useState<number | null>(null);

  // Danh sách quân bị ăn chi tiết
  const [capturedRecords, setCapturedRecords] = useState<CapturedPieceRecord[]>([]);
  const [undoSnapshots, setUndoSnapshots] = useState<LocalUndoSnapshot[]>(() => [
    {
      board: INITIAL_BOARD.map((r) => [...r]),
      hiddenBoard: Array.from({ length: 10 }, () => Array<string | null>(9).fill(null)),
      capturedRecords: []
    }
  ]);

  // Animation States
  const [animatingPiece, setAnimatingPiece] = useState<AnimatingPieceData | null>(null);
  const [landingEffect, setLandingEffect] = useState<{ r: number; c: number; isCapture: boolean } | null>(null);
  const animatingPieceRef = useRef<HTMLDivElement | null>(null);

  const [boardShake, setBoardShake] = useState<'check' | 'capture' | null>(null);
  const [cannonJumpAnim, setCannonJumpAnim] = useState<CannonJumpData | null>(null);
  const [chariotChargeAnim, setChariotChargeAnim] = useState<ChariotChargeData | null>(null);
  const [horseKickAnim, setHorseKickAnim] = useState<HorseKickData | null>(null);
  const pendingMoveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const revealTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const landingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestAuthoritativeBoardRef = useRef<(string | null)[][] | null>(null);
  const isOnlineAnimatingRef = useRef<boolean>(false);
  const lastOnlineSoundKeyRef = useRef<string | null>(null);
  const gameOverFiredRef = useRef<boolean>(false);

  // Piece animations & Mobile Ergonomics toggles
  const [enablePieceAnimations, setEnablePieceAnimations] = useState<boolean>(true);
  const [enableHaptics, setEnableHaptics] = useState<boolean>(true);
  const [enableWakeLock, setEnableWakeLock] = useState<boolean>(true);

  // Match Configuration & Flow
  const [gameMode, setGameMode] = useState<'pve-red' | 'pve-black' | 'pvp' | 'online'>('pve-red');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [timeLimit, setTimeLimit] = useState<number>(60);
  const [redTimer, setRedTimer] = useState<number>(60);
  const [blackTimer, setBlackTimer] = useState<number>(60);
  const [autoFlip, setAutoFlip] = useState<boolean>(false);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [theme, setThemeState] = useState<BoardTheme>('imperial');

  const bottomTimer = isFlipped ? blackTimer : redTimer;
  const topTimer = isFlipped ? redTimer : blackTimer;
  const setTopTimer = useCallback(
    (next: number | ((prev: number) => number)) => {
      if (isFlipped) setRedTimer(next);
      else setBlackTimer(next);
    },
    [isFlipped]
  );
  const setBottomTimer = useCallback(
    (next: number | ((prev: number) => number)) => {
      if (isFlipped) setBlackTimer(next);
      else setRedTimer(next);
    },
    [isFlipped]
  );

  useEffect(() => {
    queueMicrotask(() => {
      try {
        const savedAnim = localStorage.getItem('xiangqi_enable_piece_animations');
        if (savedAnim !== null) setEnablePieceAnimations(savedAnim === 'true');
        const savedHaptics = localStorage.getItem('xiangqi_enable_haptics');
        if (savedHaptics !== null) setEnableHaptics(savedHaptics === 'true');
        const savedWake = localStorage.getItem('xiangqi_enable_wakelock');
        if (savedWake !== null) setEnableWakeLock(savedWake === 'true');
        const savedTheme = localStorage.getItem('xiangqi_board_theme') as BoardTheme | null;
        if (savedTheme && ['imperial', 'zen', 'marble', 'lacquer'].includes(savedTheme)) {
          setThemeState(savedTheme);
        }
      } catch {
        // ignore
      }
    });
  }, []);

  const setTheme = useCallback((next: BoardTheme | ((prev: BoardTheme) => BoardTheme)) => {
    setThemeState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      try {
        localStorage.setItem('xiangqi_board_theme', resolved);
      } catch {}
      return resolved;
    });
  }, []);

  const toggleEnablePieceAnimations = useCallback(() => {
    setEnablePieceAnimations((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('xiangqi_enable_piece_animations', String(next));
      } catch {}
      return next;
    });
  }, []);

  const enableHapticsRef = useRef<boolean>(enableHaptics);
  useEffect(() => {
    enableHapticsRef.current = enableHaptics;
  }, [enableHaptics]);

  const toggleEnableHaptics = useCallback(() => {
    setEnableHaptics((prev) => {
      const next = !prev;
      enableHapticsRef.current = next;
      try {
        localStorage.setItem('xiangqi_enable_haptics', String(next));
      } catch {}
      if (next) {
        triggerHaptic('select', true);
      } else {
        if (shakeTimeoutRef.current) {
          clearTimeout(shakeTimeoutRef.current);
          shakeTimeoutRef.current = null;
        }
        setBoardShake(null);
      }
      return next;
    });
  }, []);

  const toggleEnableWakeLock = useCallback(() => {
    setEnableWakeLock((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('xiangqi_enable_wakelock', String(next));
      } catch {}
      return next;
    });
  }, []);

  const [isGameOver, setIsGameOver] = useState<boolean>(false);
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);
  const [modalData, setModalData] = useState<GameOverModalData | null>(null);

  const shakeTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const triggerBoardShake = useCallback((type: 'check' | 'capture') => {
    if (!enableHapticsRef.current) {
      setBoardShake(null);
      return;
    }
    if (shakeTimeoutRef.current) {
      clearTimeout(shakeTimeoutRef.current);
    }
    setBoardShake(null);
    requestAnimationFrame(() => {
      if (!enableHapticsRef.current) return;
      setBoardShake(type);
      shakeTimeoutRef.current = setTimeout(() => {
        setBoardShake(null);
        shakeTimeoutRef.current = null;
      }, 350);
    });
  }, []);

  const boardRef = useRef(board);
  useEffect(() => {
    boardRef.current = board;
  }, [board]);

  const variantRef = useRef(variant);
  useEffect(() => {
    variantRef.current = variant;
  }, [variant]);

  const isFlippedRef = useRef(isFlipped);
  useEffect(() => {
    isFlippedRef.current = isFlipped;
  }, [isFlipped]);

  const enablePieceAnimationsRef = useRef(enablePieceAnimations);
  useEffect(() => {
    enablePieceAnimationsRef.current = enablePieceAnimations;
  }, [enablePieceAnimations]);

  useEffect(() => {
    return () => {
      if (shakeTimeoutRef.current) {
        clearTimeout(shakeTimeoutRef.current);
      }
      if (pendingMoveTimeoutRef.current) {
        clearTimeout(pendingMoveTimeoutRef.current);
      }
      if (revealTimeoutRef.current) {
        clearTimeout(revealTimeoutRef.current);
      }
      if (landingTimeoutRef.current) {
        clearTimeout(landingTimeoutRef.current);
      }
    };
  }, []);

  // Board display accounting for history inspection
  const displayBoard = inspectMoveIndex !== null && moveHistory[inspectMoveIndex]
    ? (moveHistory[inspectMoveIndex].boardAfter || moveHistory[inspectMoveIndex].boardSnapshot || board)
    : board;

  const isCheck = !isGameOver && (
    variant === 'jieqi'
      ? (jieqiRulesReady && cachedJieqiRules ? cachedJieqiRules.isJieqiKingInCheck(displayBoard, turn) : false)
      : isKingInCheck(displayBoard, turn)
  );

  // GPU-composited Parabolic Trajectory Animation Frame Loop (transform-only, zero layout thrash)
  useEffect(() => {
    if (!animatingPiece) return;

    let animId: number;
    const { trajectory, duration, startTime } = animatingPiece;
    const initPt = trajectory.getPoint(0);
    const el = animatingPieceRef.current;
    const parent = (el?.offsetParent as HTMLElement | null) ?? el?.parentElement ?? null;
    const parentW = parent?.clientWidth ?? 0;
    const parentH = parent?.clientHeight ?? 0;

    const animate = () => {
      const now = performance.now();
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const pt = trajectory.getPoint(t);

      const node = animatingPieceRef.current;
      if (node) {
        const dxPx = ((pt.pctX - initPt.pctX) / 100) * parentW;
        const dyPx = ((pt.pctY - initPt.pctY) / 100) * parentH;
        node.style.transform = `translate3d(calc(-50% + ${dxPx.toFixed(2)}px), calc(-50% + ${dyPx.toFixed(2)}px), 0) scale(${pt.scale.toFixed(3)})`;
      }

      if (t < 1) {
        animId = requestAnimationFrame(animate);
      }
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [animatingPiece]);

  const isPaused = !!options?.isPaused;

  const handleTimeOut = useCallback((color: PieceColor) => {
    setIsGameOver(true);
    const humanColor: PieceColor = gameMode === 'pve-black' ? 'b' : 'r';
    const isHumanVictory = gameMode === 'pvp' ? true : color !== humanColor;
    if (isHumanVictory) {
      audioEngineRef.current?.playVictory();
    } else {
      audioEngineRef.current?.playDefeat();
    }
    setModalData({
      title: 'Hết giờ!',
      desc: `Bên ${color === 'r' ? 'Đỏ' : 'Đen'} đã hết thời gian đi quân. Bên ${color === 'r' ? 'Đen' : 'Đỏ'} giành chiến thắng!`,
      resultType: isHumanVictory ? 'victory' : 'defeat'
    });
    if (gameMode !== 'online') {
      onGameEndRef.current?.(isHumanVictory ? 'win' : 'loss', Math.max(1, Math.ceil(moveHistory.length / 2)));
    }
  }, [audioEngineRef, gameMode, moveHistory.length]);

  // Turn timers countdown loop (pure state decrements only; side effects handled in dedicated effect below)
  useEffect(() => {
    if (
      isPaused ||
      isGameOver ||
      timeLimit === 0 ||
      inspectMoveIndex !== null ||
      gameMode === 'online' ||
      moveHistory.length === 0
    ) {
      return;
    }

    const timer = setInterval(() => {
      if (turn === 'r') {
        setRedTimer((prev) => (prev > 0 ? prev - 1 : 0));
      } else {
        setBlackTimer((prev) => (prev > 0 ? prev - 1 : 0));
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isPaused, isGameOver, timeLimit, turn, inspectMoveIndex, gameMode, moveHistory.length]);

  // StrictMode-safe timeout and countdown audio trigger
  useEffect(() => {
    if (
      isPaused ||
      isGameOver ||
      timeLimit === 0 ||
      inspectMoveIndex !== null ||
      gameMode === 'online' ||
      moveHistory.length === 0
    ) {
      return;
    }

    const activeTimer = turn === 'r' ? redTimer : blackTimer;
    if (activeTimer === 5) {
      audioEngineRef.current?.playCountdown();
    } else if (activeTimer === 0 && !gameOverFiredRef.current) {
      gameOverFiredRef.current = true;
      queueMicrotask(() => handleTimeOut(turn));
    }
  }, [
    redTimer,
    blackTimer,
    turn,
    isPaused,
    isGameOver,
    timeLimit,
    inspectMoveIndex,
    gameMode,
    moveHistory.length,
    handleTimeOut,
    audioEngineRef
  ]);

  // Execute Move
  const executeMove = useCallback((m: Move, isFromBot: boolean = false, isRemote: boolean = false) => {
    if (isGameOver) return;

    if (!isFromBot && !isRemote) {
      audioEngineRef.current?.unlock();
    }

    if (gameMode === 'online') {
      if (!isFromBot && !isRemote) {
        if (animatingPiece || pendingMoveTimeoutRef.current) return;
        setSelectedSquare(null);
        setValidMoves([]);
        onMoveRef.current?.({
          fromR: m.fromR,
          fromC: m.fromC,
          toR: m.toR,
          toC: m.toC
        });
      }
      return;
    }

    if (!isRemote && (animatingPiece || pendingMoveTimeoutRef.current)) return;

    const currentPiece = board[m.fromR][m.fromC];
    if (!currentPiece) return;

    const targetPiece = board[m.toR][m.toC];
    const isCapture = !!targetPiece;
    const nextTurn: PieceColor = turn === 'r' ? 'b' : 'r';

    const jieqiRules = variant === 'jieqi' ? cachedJieqiRules : null;
    if (variant === 'jieqi' && !jieqiRules) {
      void loadJieqiRules()
        .then(() => setJieqiRulesReady(true))
        .catch(() => {});
      return;
    }

    let newBoard: (string | null)[][];
    let newHiddenBoard: (string | null)[][];
    let revealedPiece: string | null = null;
    let capturedActual: string | null = null;

    if (variant === 'jieqi' && jieqiRules) {
      const res = jieqiRules.executeJieqiMove(board, hiddenBoard, m);
      newBoard = res.newBoard;
      newHiddenBoard = res.newHiddenBoard;
      revealedPiece = res.revealedPiece;
      capturedActual = res.capturedActual;

      if (revealedPiece) {
        if (revealTimeoutRef.current) clearTimeout(revealTimeoutRef.current);
        setJustRevealedSquare({ r: m.toR, c: m.toC });
        revealTimeoutRef.current = setTimeout(() => {
          setJustRevealedSquare(null);
          revealTimeoutRef.current = null;
        }, 800);
      }
    } else {
      newBoard = board.map(row => [...row]);
      newBoard[m.toR][m.toC] = currentPiece;
      newBoard[m.fromR][m.fromC] = null;
      newHiddenBoard = hiddenBoard;
      capturedActual = targetPiece;
    }

    const nextInCheck = variant === 'jieqi' && jieqiRules
      ? jieqiRules.isJieqiKingInCheck(newBoard, nextTurn)
      : isKingInCheck(newBoard, nextTurn);

    const notation = variant === 'jieqi' && jieqiRules
      ? jieqiRules.formatJieqiNotation(board, m, revealedPiece, nextInCheck)
      : formatNotation(board, m, nextInCheck);

    // Special animations for Chariot, Cannon, Horse on capture
    const pieceInfo = PIECES[currentPiece];
    if (isCapture && enablePieceAnimations && pieceInfo) {
      if (pieceInfo.type === 'c') {
        const screenPos = findCannonScreenPiece(board, m.fromR, m.fromC, m.toR, m.toC);
        if (screenPos) {
          const screenPiece = board[screenPos.r][screenPos.c];
          setCannonJumpAnim({
            fromR: m.fromR,
            fromC: m.fromC,
            toR: m.toR,
            toC: m.toC,
            screenR: screenPos.r,
            screenC: screenPos.c,
            screenPieceCode: screenPiece || 'r_c',
            targetPieceCode: targetPiece || 'b_p',
            isFlipped
          });
        }
      } else if (pieceInfo.type === 'r') {
        setChariotChargeAnim({
          fromR: m.fromR,
          fromC: m.fromC,
          toR: m.toR,
          toC: m.toC,
          isFlipped
        });
      } else if (pieceInfo.type === 'h') {
        setHorseKickAnim({
          fromR: m.fromR,
          fromC: m.fromC,
          toR: m.toR,
          toC: m.toC,
          victimPieceCode: targetPiece || 'b_p',
          victimColor: targetPiece ? (targetPiece.startsWith('r') ? 'r' : 'b') : 'b',
          isFlipped
        });
      }
    }

    // Trajectory animation
    const trajectory = (isCapture && enablePieceAnimations && (pieceInfo?.type === 'c' || pieceInfo?.type === 'h'))
      ? computeCurveTrajectory(m.fromR, m.fromC, m.toR, m.toC, isFlipped, pieceInfo.type, isCapture)
      : computeStraightTrajectory(m.fromR, m.fromC, m.toR, m.toC, isFlipped);
    const duration =
      (isCapture
        ? Math.max(160, Math.min(300, trajectory.dist * 0.85))
        : Math.max(120, Math.min(220, trajectory.dist * 0.6))) + 50;

    setSelectedSquare(null);
    setValidMoves([]);
    setAnimatingPiece({
      move: m,
      pieceCode: currentPiece,
      targetPiece,
      trajectory,
      startTime: performance.now(),
      duration
    });

    if (pendingMoveTimeoutRef.current) {
      clearTimeout(pendingMoveTimeoutRef.current);
    }

    pendingMoveTimeoutRef.current = setTimeout(() => {
      pendingMoveTimeoutRef.current = null;
      setBoard(newBoard);
      setHiddenBoard(newHiddenBoard);
      setLastMove(m);
      setSelectedSquare(null);
      setValidMoves([]);
      setAnimatingPiece(null);

      if (isCapture) {
        audioEngineRef.current?.playCapture();
        triggerHaptic('capture', enableHaptics);
        if (landingTimeoutRef.current) clearTimeout(landingTimeoutRef.current);
        setLandingEffect({ r: m.toR, c: m.toC, isCapture: true });
        landingTimeoutRef.current = setTimeout(() => {
          setLandingEffect(null);
          landingTimeoutRef.current = null;
        }, 400);
        triggerBoardShake('capture');
      } else {
        audioEngineRef.current?.playMove();
        triggerHaptic('move', enableHaptics);
      }

      const nextCapturedRecords: CapturedPieceRecord[] = isCapture && targetPiece
        ? [
            ...capturedRecords,
            {
              id: `${Date.now()}_${capturedRecords.length}`,
              actualCode: capturedActual || targetPiece,
              capturedBy: turn,
              wasHidden: isHiddenPieceCode(targetPiece)
            }
          ]
        : capturedRecords;

      if (isCapture && targetPiece) {
        setCapturedRecords(nextCapturedRecords);
      }

      setUndoSnapshots((prev) => [
        ...prev,
        {
          board: newBoard.map((row) => [...row]),
          hiddenBoard: newHiddenBoard.map((row) => [...row]),
          capturedRecords: nextCapturedRecords.map((rec) => ({ ...rec }))
        }
      ]);

      if (nextInCheck) {
        audioEngineRef.current?.playCheck();
        triggerHaptic('check', enableHaptics);
        triggerBoardShake('check');
        onBoardImpactRef.current?.('check');
      } else if (isCapture) {
        onBoardImpactRef.current?.('capture');
      }

      const record: MoveRecord = {
        move: m,
        piece: currentPiece,
        captured: targetPiece,
        revealedPiece,
        capturedActual,
        notation,
        boardAfter: newBoard
      };
      setMoveHistory(prev => [...prev, record]);

      const turnsCount = Math.max(1, Math.ceil((moveHistory.length + 1) / 2));

      // 1. Evaluate Checkmate / Stalemate BEFORE Perpetual Check
      const opponentMoves = variant === 'jieqi' && jieqiRules
        ? jieqiRules.getAllJieqiLegalMoves(newBoard, nextTurn)
        : getAllLegalMoves(newBoard, nextTurn);

      if (opponentMoves.length === 0) {
        gameOverFiredRef.current = true;
        setIsGameOver(true);
        const winner = turn === 'r' ? 'Đỏ' : 'Đen';
        const loser = nextTurn === 'r' ? 'Đỏ' : 'Đen';
        const humanColor: PieceColor = gameMode === 'pve-black' ? 'b' : 'r';
        const isHumanVictory = gameMode === 'pvp' ? true : turn === humanColor;
        if (isHumanVictory) {
          audioEngineRef.current?.playVictory();
          triggerHaptic('victory', enableHaptics);
        } else {
          audioEngineRef.current?.playDefeat();
        }
        setModalData({
          title: nextInCheck ? 'CHIẾU BÍ!' : 'KHỐN BÍ!',
          desc: nextInCheck
            ? `Bên ${winner} đã chiếu bí thành công và giành chiến thắng vẻ vang!`
            : `Khốn bí (Hết nước đi)! Bên ${loser} không còn nước đi hợp lệ. Bên ${winner} giành chiến thắng!`,
          resultType: isHumanVictory ? 'victory' : 'defeat'
        });
        onGameEndRef.current?.(isHumanVictory ? 'win' : 'loss', turnsCount);
        return;
      }

      // 2. Official Xiangqi Perpetual Check Rule (3-fold = Loss for checker; mutual = Draw)
      if (nextInCheck) {
        const perpetual = detectPerpetualCheck(
          moveHistory,
          { ...m, captured: targetPiece },
          currentPiece,
          newBoard,
          true,
          turn
        );

        if (perpetual.status === 'loss') {
          gameOverFiredRef.current = true;
          setIsGameOver(true);
          const checkerName = turn === 'r' ? 'Đỏ' : 'Đen';
          const winnerName = nextTurn === 'r' ? 'Đỏ' : 'Đen';
          const humanColor: PieceColor = gameMode === 'pve-black' ? 'b' : 'r';
          const isHumanVictory = gameMode === 'pvp' ? true : nextTurn === humanColor;
          if (isHumanVictory) {
            audioEngineRef.current?.playVictory();
          } else {
            audioEngineRef.current?.playDefeat();
          }
          setModalData({
            title: 'Phạm Luật Trường Chiếu!',
            desc: `Bên ${checkerName} đã chiếu lặp lại ${perpetual.repeatCount} lần không đổi nước và bị xử Thua. Bên ${winnerName} giành chiến thắng!`,
            resultType: isHumanVictory ? 'victory' : 'defeat'
          });
          onGameEndRef.current?.(isHumanVictory ? 'win' : 'loss', turnsCount);
          return;
        } else if (perpetual.status === 'mutual_draw') {
          gameOverFiredRef.current = true;
          setIsGameOver(true);
          audioEngineRef.current?.playDraw();
          setModalData({
            title: 'Hòa cờ (Lưỡng chiếu)',
            desc: 'Cả hai bên liên tục chiếu Tướng không thay đổi thế cờ. Ván đấu kết thúc với kết quả Hòa.',
            resultType: 'draw'
          });
          onGameEndRef.current?.('draw', turnsCount);
          return;
        } else if (perpetual.status === 'warning') {
          onPerpetualCheckWarningRef.current?.(perpetual.repeatCount, turn);
        }
      }

      // Switch turn; reset per-move clock only when using short per-turn mode (<= 60s)
      setTurn(nextTurn);
      if (timeLimit > 0 && timeLimit <= 60) {
        setRedTimer(timeLimit);
        setBlackTimer(timeLimit);
      }

      if (autoFlip && gameMode === 'pvp') {
        setIsFlipped(prev => !prev);
      }
    }, duration);
  }, [
    board,
    hiddenBoard,
    capturedRecords,
    animatingPiece,
    turn,
    variant,
    isGameOver,
    isFlipped,
    autoFlip,
    gameMode,
    timeLimit,
    audioEngineRef,
    triggerBoardShake,
    enablePieceAnimations,
    enableHaptics,
    moveHistory
  ]);

  const applyAuthoritativeMove = useCallback((
    m: Move,
    finalBoard: (string | null)[][],
    capturedPiece: string | null,
    revealedPiece?: string | null,
    byColor?: PieceColor
  ) => {
    const clonedFinal = finalBoard.map((row) => [...row]);

    // Flush any prior in-flight online animation so sourceBoard is exact
    let sourceBoard: (string | null)[][];
    if (pendingMoveTimeoutRef.current) {
      clearTimeout(pendingMoveTimeoutRef.current);
      pendingMoveTimeoutRef.current = null;
      sourceBoard = (latestAuthoritativeBoardRef.current || boardRef.current).map((row) => [...row]);
      setBoard(sourceBoard);
      boardRef.current = sourceBoard;
    } else {
      sourceBoard = boardRef.current;
    }

    latestAuthoritativeBoardRef.current = clonedFinal;

    const onlineMoveSoundKey = `${m.fromR},${m.fromC}->${m.toR},${m.toC}:${capturedPiece ?? ''}:${revealedPiece ?? ''}:${byColor ?? ''}`;
    const movingPiece = sourceBoard[m.fromR]?.[m.fromC];
    if (!movingPiece) {
      // Already committed or jumped position (e.g. ROOM_STATE arrived just before MOVE_BROADCAST)
      isOnlineAnimatingRef.current = false;
      boardRef.current = clonedFinal;
      setBoard(clonedFinal);
      setLastMove(m);
      setSelectedSquare(null);
      setValidMoves([]);
      setAnimatingPiece(null);
      if (lastOnlineSoundKeyRef.current !== onlineMoveSoundKey) {
        lastOnlineSoundKeyRef.current = onlineMoveSoundKey;
        if (capturedPiece) {
          audioEngineRef.current?.playCapture();
        } else {
          audioEngineRef.current?.playMove();
        }
      }
      return;
    }

    const targetPiece = capturedPiece ?? sourceBoard[m.toR]?.[m.toC] ?? null;
    const isCapture = Boolean(targetPiece);
    const flipped = isFlippedRef.current;
    const animEnabled = enablePieceAnimationsRef.current;

    const pieceInfo = PIECES[movingPiece];
    if (isCapture && animEnabled && pieceInfo) {
      if (pieceInfo.type === 'c') {
        const screenPos = findCannonScreenPiece(sourceBoard, m.fromR, m.fromC, m.toR, m.toC);
        if (screenPos) {
          setCannonJumpAnim({
            fromR: m.fromR,
            fromC: m.fromC,
            toR: m.toR,
            toC: m.toC,
            screenR: screenPos.r,
            screenC: screenPos.c,
            screenPieceCode: sourceBoard[screenPos.r][screenPos.c] || 'r_c',
            targetPieceCode: targetPiece || 'b_p',
            isFlipped: flipped
          });
        }
      } else if (pieceInfo.type === 'r') {
        setChariotChargeAnim({
          fromR: m.fromR,
          fromC: m.fromC,
          toR: m.toR,
          toC: m.toC,
          isFlipped: flipped
        });
      } else if (pieceInfo.type === 'h') {
        setHorseKickAnim({
          fromR: m.fromR,
          fromC: m.fromC,
          toR: m.toR,
          toC: m.toC,
          victimPieceCode: targetPiece || 'b_p',
          victimColor: targetPiece ? (targetPiece.startsWith('r') ? 'r' : 'b') : 'b',
          isFlipped: flipped
        });
      }
    }

    const trajectory = (isCapture && animEnabled && (pieceInfo?.type === 'c' || pieceInfo?.type === 'h'))
      ? computeCurveTrajectory(m.fromR, m.fromC, m.toR, m.toC, flipped, pieceInfo.type, isCapture)
      : computeStraightTrajectory(m.fromR, m.fromC, m.toR, m.toC, flipped);
    const duration =
      (isCapture
        ? Math.max(160, Math.min(300, trajectory.dist * 0.85))
        : Math.max(120, Math.min(220, trajectory.dist * 0.6))) + 50;

    isOnlineAnimatingRef.current = true;
    setSelectedSquare(null);
    setValidMoves([]);
    setAnimatingPiece({
      move: m,
      pieceCode: movingPiece,
      targetPiece,
      trajectory,
      startTime: performance.now(),
      duration
    });

    pendingMoveTimeoutRef.current = setTimeout(() => {
      pendingMoveTimeoutRef.current = null;
      isOnlineAnimatingRef.current = false;

      const committedBoard = (latestAuthoritativeBoardRef.current || clonedFinal).map((row) => [...row]);
      boardRef.current = committedBoard;
      setBoard(committedBoard);
      setLastMove(m);
      setAnimatingPiece(null);

      if (revealedPiece) {
        if (revealTimeoutRef.current) clearTimeout(revealTimeoutRef.current);
        setJustRevealedSquare({ r: m.toR, c: m.toC });
        revealTimeoutRef.current = setTimeout(() => {
          setJustRevealedSquare(null);
          revealTimeoutRef.current = null;
        }, 800);
      }

      const hapticsOn = enableHapticsRef.current;
      lastOnlineSoundKeyRef.current = onlineMoveSoundKey;
      if (isCapture) {
        audioEngineRef.current?.playCapture();
        triggerHaptic('capture', hapticsOn);
        if (landingTimeoutRef.current) clearTimeout(landingTimeoutRef.current);
        setLandingEffect({ r: m.toR, c: m.toC, isCapture: true });
        landingTimeoutRef.current = setTimeout(() => {
          setLandingEffect(null);
          landingTimeoutRef.current = null;
        }, 400);
        triggerBoardShake('capture');
      } else {
        audioEngineRef.current?.playMove();
        triggerHaptic('move', hapticsOn);
      }

      const movedSide: PieceColor = byColor ?? (movingPiece.startsWith('r') ? 'r' : 'b');
      const nextTurn: PieceColor = movedSide === 'r' ? 'b' : 'r';
      const nextInCheck = variantRef.current === 'jieqi'
        ? (cachedJieqiRules ? cachedJieqiRules.isJieqiKingInCheck(committedBoard, nextTurn) : false)
        : isKingInCheck(committedBoard, nextTurn);
      if (nextInCheck) {
        audioEngineRef.current?.playCheck();
        triggerHaptic('check', hapticsOn);
        triggerBoardShake('check');
        onBoardImpactRef.current?.('check');
      } else if (isCapture) {
        onBoardImpactRef.current?.('capture');
      }
    }, duration);
  }, [audioEngineRef, triggerBoardShake]);

  const syncOnlineBoard = useCallback((
    serverBoard: (string | null)[][],
    opts?: { force?: boolean; lastMove?: Move | null }
  ) => {
    const cloned = serverBoard.map((row) => [...row]);
    latestAuthoritativeBoardRef.current = cloned;

    if (opts?.force) {
      pendingJieqiInitSeqRef.current = 0;
      if (pendingMoveTimeoutRef.current) {
        clearTimeout(pendingMoveTimeoutRef.current);
        pendingMoveTimeoutRef.current = null;
      }
      if (revealTimeoutRef.current) {
        clearTimeout(revealTimeoutRef.current);
        revealTimeoutRef.current = null;
      }
      if (landingTimeoutRef.current) {
        clearTimeout(landingTimeoutRef.current);
        landingTimeoutRef.current = null;
      }
      isOnlineAnimatingRef.current = false;
      lastOnlineSoundKeyRef.current = null;
      setAnimatingPiece(null);
      setCannonJumpAnim(null);
      setChariotChargeAnim(null);
      setHorseKickAnim(null);
      setLandingEffect(null);
      setJustRevealedSquare(null);
    }

    if (opts?.force || !isOnlineAnimatingRef.current) {
      boardRef.current = cloned;
      setBoard(cloned);
      if (opts && 'lastMove' in opts) {
        setLastMove(opts.lastMove ?? null);
      }
    }
  }, []);

  // AI bot move trigger (Offloaded to Web Worker via computeAIMoveAsync so UI stays at 60fps)
  useEffect(() => {
    if (
      isPaused ||
      isGameOver ||
      gameMode === 'pvp' ||
      gameMode === 'online' ||
      inspectMoveIndex !== null ||
      (variant === 'jieqi' && (!jieqiRulesReady || pendingJieqiInitSeqRef.current !== 0))
    ) {
      return;
    }

    const isBotTurn = (gameMode === 'pve-red' && turn === 'b') || (gameMode === 'pve-black' && turn === 'r');
    if (!isBotTurn) return;

    let isCancelled = false;
    const thinkDelay = difficulty === 'easy' ? 280 : difficulty === 'medium' ? 420 : 550;

    const timer = setTimeout(async () => {
      if (isCancelled) return;
      setIsAiThinking(true);
      try {
        const botMove = await computeAIMoveAsync(
          variant,
          board,
          turn,
          difficulty,
          moveHistory.length
        );
        if (!isCancelled && botMove) {
          executeMove(botMove, true);
        }
      } catch (e) {
        console.error('AI Move calculation error:', e);
      } finally {
        if (!isCancelled) {
          setIsAiThinking(false);
        }
      }
    }, thinkDelay);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [isPaused, turn, board, variant, jieqiRulesReady, gameMode, difficulty, isGameOver, inspectMoveIndex, moveHistory.length, executeMove]);

  // Square Click Interaction
  const handleSquareClick = useCallback((r: number, c: number) => {
    if (isGameOver || isAiThinking || inspectMoveIndex !== null || animatingPiece || pendingMoveTimeoutRef.current) return;

    // Check if clicking on an allowed target square
    if (selectedSquare) {
      const targetMove = validMoves.find(m => m.toR === r && m.toC === c);
      if (targetMove) {
        executeMove(targetMove);
        return;
      }
    }

    // Select piece
    const pieceCode = board[r][c];
    if (pieceCode) {
      const pieceCol: PieceColor = pieceCode.startsWith('r') ? 'r' : 'b';
      if (pieceCol === turn) {
        if (variant === 'jieqi') {
          if (!cachedJieqiRules || pendingJieqiInitSeqRef.current !== 0) {
            const expectedSeq = pendingJieqiInitSeqRef.current;
            void loadJieqiRules()
              .then((mod) => {
                if (expectedSeq !== 0 && pendingJieqiInitSeqRef.current === expectedSeq) {
                  pendingJieqiInitSeqRef.current = 0;
                  const { board: jBoard, hiddenBoard: jHidden } = mod.createInitialJieqiGame();
                  setBoard(jBoard);
                  setHiddenBoard(jHidden);
                  setUndoSnapshots([
                    {
                      board: jBoard.map((row) => [...row]),
                      hiddenBoard: jHidden.map((row) => [...row]),
                      capturedRecords: []
                    }
                  ]);
                }
                setJieqiRulesReady(true);
              })
              .catch(() => {});
            return;
          }
          audioEngineRef.current?.playSelect();
          triggerHaptic('select', enableHaptics);
          setSelectedSquare({ r, c });
          setValidMoves(cachedJieqiRules.getJieqiLegalMoves(board, r, c));
          return;
        }
        audioEngineRef.current?.playSelect();
        triggerHaptic('select', enableHaptics);
        setSelectedSquare({ r, c });
        setValidMoves(getLegalMoves(board, r, c));
        return;
      } else {
        onWrongTurnClickRef.current?.(pieceCol, turn);
      }
    }

    // Deselect if clicking empty space or invalid piece
    setSelectedSquare(null);
    setValidMoves([]);
  }, [board, turn, variant, selectedSquare, validMoves, isGameOver, isAiThinking, inspectMoveIndex, animatingPiece, executeMove, audioEngineRef, enableHaptics]);

  const clearPendingAnimations = useCallback(() => {
    if (pendingMoveTimeoutRef.current) {
      clearTimeout(pendingMoveTimeoutRef.current);
      pendingMoveTimeoutRef.current = null;
    }
    if (revealTimeoutRef.current) {
      clearTimeout(revealTimeoutRef.current);
      revealTimeoutRef.current = null;
    }
    if (landingTimeoutRef.current) {
      clearTimeout(landingTimeoutRef.current);
      landingTimeoutRef.current = null;
    }
    isOnlineAnimatingRef.current = false;
    latestAuthoritativeBoardRef.current = null;
    lastOnlineSoundKeyRef.current = null;
    setAnimatingPiece(null);
    setCannonJumpAnim(null);
    setChariotChargeAnim(null);
    setHorseKickAnim(null);
    setLandingEffect(null);
    setJustRevealedSquare(null);
  }, []);

  // Reset & Start New Game (hỗ trợ chuyển đổi giữa Cờ Sáng và Cờ Úp + timeLimit không stale)
  const startNewGame = useCallback((
    newMode?: 'pve-red' | 'pve-black' | 'pvp' | 'online',
    newVariant?: GameVariant,
    newTimeLimit?: number
  ) => {
    clearPendingAnimations();
    gameOverFiredRef.current = false;

    const targetMode = newMode || gameMode;
    const targetVariant = newVariant || variant;
    const effectiveLimit = newTimeLimit !== undefined ? newTimeLimit : timeLimit;

    if (newMode) setGameMode(newMode);
    if (newVariant) setVariant(newVariant);
    if (newTimeLimit !== undefined) setTimeLimit(newTimeLimit);

    let initBoard: (string | null)[][];
    let initHidden: (string | null)[][];

    if (targetVariant === 'jieqi') {
      if (targetMode === 'online') {
        pendingJieqiInitSeqRef.current = 0;
        initBoard = createInitialJieqiVisibleBoardFallback();
        initHidden = Array.from({ length: 10 }, () => Array<string | null>(9).fill(null));
        if (!cachedJieqiRules) {
          void loadJieqiRules()
            .then(() => setJieqiRulesReady(true))
            .catch(() => {});
        }
      } else if (cachedJieqiRules) {
        pendingJieqiInitSeqRef.current = 0;
        const { board: jBoard, hiddenBoard: jHidden } = cachedJieqiRules.createInitialJieqiGame();
        initBoard = jBoard;
        initHidden = jHidden;
      } else {
        const initSeq = ++jieqiInitSeqRef.current;
        pendingJieqiInitSeqRef.current = initSeq;
        initBoard = createInitialJieqiVisibleBoardFallback();
        initHidden = Array.from({ length: 10 }, () => Array<string | null>(9).fill(null));
        void loadJieqiRules()
          .then((mod) => {
            if (pendingJieqiInitSeqRef.current === initSeq) {
              pendingJieqiInitSeqRef.current = 0;
              const { board: jBoard, hiddenBoard: jHidden } = mod.createInitialJieqiGame();
              setBoard(jBoard);
              setHiddenBoard(jHidden);
              setUndoSnapshots([
                {
                  board: jBoard.map((r) => [...r]),
                  hiddenBoard: jHidden.map((r) => [...r]),
                  capturedRecords: []
                }
              ]);
            }
            setJieqiRulesReady(true);
          })
          .catch(() => {});
      }
    } else {
      pendingJieqiInitSeqRef.current = 0;
      initBoard = INITIAL_BOARD.map((r) => [...r]);
      initHidden = Array.from({ length: 10 }, () => Array<string | null>(9).fill(null));
    }

    setBoard(initBoard);
    setHiddenBoard(initHidden);
    setUndoSnapshots([
      {
        board: initBoard.map((r) => [...r]),
        hiddenBoard: initHidden.map((r) => [...r]),
        capturedRecords: []
      }
    ]);

    setTurn('r');
    setSelectedSquare(null);
    setValidMoves([]);
    setLastMove(null);
    setMoveHistory([]);
    setInspectMoveIndex(null);
    setCapturedRecords([]);
    setIsGameOver(false);
    setIsAiThinking(false);
    setModalData(null);
    setRedTimer(effectiveLimit);
    setBlackTimer(effectiveLimit);

    if (targetMode === 'pve-black') {
      setIsFlipped(true);
    } else {
      setIsFlipped(false);
    }
  }, [clearPendingAnimations, gameMode, variant, timeLimit]);

  const restoreSavedGameState = useCallback((params: {
    board: (string | null)[][];
    hiddenBoard: (string | null)[][];
    variant: GameVariant;
    turn: PieceColor;
    moveHistory: MoveRecord[];
    capturedRecords: CapturedPieceRecord[];
    undoSnapshots: LocalUndoSnapshot[];
    gameMode: 'pve-red' | 'pve-black' | 'pvp' | 'online';
    difficulty?: BotDifficulty;
    timeLimit?: number;
  }) => {
    clearPendingAnimations();
    pendingJieqiInitSeqRef.current = 0;
    gameOverFiredRef.current = false;

    const effectiveLimit = params.timeLimit !== undefined ? params.timeLimit : timeLimit;
    setVariant(params.variant);
    if (params.variant === 'jieqi' && !cachedJieqiRules) {
      void loadJieqiRules()
        .then(() => setJieqiRulesReady(true))
        .catch(() => {});
    }
    setGameMode(params.gameMode);
    if (params.difficulty) setDifficulty(params.difficulty);
    if (params.timeLimit !== undefined) setTimeLimit(params.timeLimit);

    const clonedBoard = params.board.map((r) => [...r]);
    const clonedHidden = params.hiddenBoard.map((r) => [...r]);
    setBoard(clonedBoard);
    setHiddenBoard(clonedHidden);
    setMoveHistory(params.moveHistory);
    setCapturedRecords(params.capturedRecords);
    setUndoSnapshots(
      params.undoSnapshots.length > 0
        ? params.undoSnapshots
        : [
            {
              board: clonedBoard.map((r) => [...r]),
              hiddenBoard: clonedHidden.map((r) => [...r]),
              capturedRecords: params.capturedRecords.map((rec) => ({ ...rec }))
            }
          ]
    );
    setTurn(params.turn);
    setLastMove(
      params.moveHistory.length > 0
        ? params.moveHistory[params.moveHistory.length - 1].move
        : null
    );
    setSelectedSquare(null);
    setValidMoves([]);
    setInspectMoveIndex(null);
    setIsGameOver(false);
    setIsAiThinking(false);
    setModalData(null);
    setRedTimer(effectiveLimit);
    setBlackTimer(effectiveLimit);
    setIsFlipped(params.gameMode === 'pve-black');
  }, [clearPendingAnimations, timeLimit]);

  // Toggle variant helper
  const handleToggleVariant = useCallback((targetVariant: GameVariant) => {
    startNewGame(gameMode, targetVariant);
  }, [gameMode, startNewGame]);

  // Undo Move (restores exact board, Jieqi hiddenBoard, and capturedRecords from undoSnapshots)
  const handleUndo = useCallback(() => {
    if (
      moveHistory.length === 0 ||
      isAiThinking ||
      isGameOver ||
      animatingPiece ||
      pendingMoveTimeoutRef.current ||
      gameMode === 'online'
    ) {
      return;
    }

    let steps = 1;
    if ((gameMode === 'pve-red' || gameMode === 'pve-black') && moveHistory.length >= 2) {
      steps = 2;
    }

    const targetLen = Math.max(0, moveHistory.length - steps);
    const newHistory = moveHistory.slice(0, targetLen);
    const lastRecord = newHistory.length > 0 ? newHistory[newHistory.length - 1] : null;
    const snapshot = undoSnapshots[targetLen];

    if (snapshot) {
      setBoard(snapshot.board.map((r) => [...r]));
      setHiddenBoard(snapshot.hiddenBoard.map((r) => [...r]));
      setCapturedRecords(snapshot.capturedRecords.map((rec) => ({ ...rec })));
      setUndoSnapshots(undoSnapshots.slice(0, targetLen + 1));
    } else {
      const targetBoard = lastRecord ? (lastRecord.boardAfter || lastRecord.boardSnapshot) : null;
      if (targetBoard) {
        setBoard(targetBoard.map((r) => [...r]));
      } else {
        setBoard(INITIAL_BOARD.map((r) => [...r]));
      }
    }

    setTurn(newHistory.length % 2 === 0 ? 'r' : 'b');
    setLastMove(lastRecord ? lastRecord.move : null);
    setSelectedSquare(null);
    setValidMoves([]);
    setMoveHistory(newHistory);
    setInspectMoveIndex(null);
    if (timeLimit > 0 && timeLimit <= 60) {
      setRedTimer(timeLimit);
      setBlackTimer(timeLimit);
    }
    audioEngineRef.current?.playMove();
  }, [moveHistory, undoSnapshots, gameMode, isAiThinking, isGameOver, animatingPiece, timeLimit, audioEngineRef]);

  // Danh sách quân bị ăn theo từng góc nhìn (Perspective FOW):
  // "các quân chưa được lật thì khi vào khay tù binh sẽ được lật cho bên ăn còn bên bị ăn thì sẽ không thấy"
  const getCapturedPiecesForViewer = useCallback((viewerColor: PieceColor | 'spectator') => {
    // Quân Đỏ bị ăn (nằm ở khay của Đen)
    const redPieces = capturedRecords
      .filter(rec => rec.actualCode.startsWith('r'))
      .map(rec => {
        if (rec.wasHidden) {
          if (viewerColor === 'b') return rec.actualCode;
          return 'r_u';
        }
        return rec.actualCode;
      });

    // Quân Đen bị ăn (nằm ở khay của Đỏ)
    const blackPieces = capturedRecords
      .filter(rec => rec.actualCode.startsWith('b'))
      .map(rec => {
        if (rec.wasHidden) {
          if (viewerColor === 'r') return rec.actualCode;
          return 'b_u';
        }
        return rec.actualCode;
      });

    return { redPieces, blackPieces };
  }, [capturedRecords]);

  // Mặc định góc nhìn người chơi hiện tại
  const myPerspective: PieceColor = gameMode === 'pve-black' ? 'b' : 'r';
  const { redPieces: capturedRed, blackPieces: capturedBlack } = getCapturedPiecesForViewer(myPerspective);

  return {
    board,
    displayBoard,
    setBoard,
    hiddenBoard,
    setHiddenBoard,
    variant,
    setVariant,
    handleToggleVariant,
    justRevealedSquare,
    turn,
    setTurn,
    selectedSquare,
    setSelectedSquare,
    validMoves,
    setValidMoves,
    lastMove: inspectMoveIndex !== null && moveHistory[inspectMoveIndex] ? moveHistory[inspectMoveIndex].move : lastMove,
    setLastMove,
    moveHistory,
    setMoveHistory,
    inspectMoveIndex,
    setInspectMoveIndex,
    capturedRecords,
    setCapturedRecords,
    capturedRed,
    capturedBlack,
    getCapturedPiecesForViewer,
    isGameOver,
    setIsGameOver,
    isAiThinking,
    modalData,
    setModalData,
    gameMode,
    setGameMode,
    difficulty,
    setDifficulty,
    timeLimit,
    setTimeLimit,
    topTimer,
    setTopTimer,
    bottomTimer,
    setBottomTimer,
    autoFlip,
    setAutoFlip,
    isFlipped,
    setIsFlipped,
    theme,
    setTheme,
    animatingPiece,
    landingEffect,
    animatingPieceRef,
    boardShake,
    triggerBoardShake,
    cannonJumpAnim,
    setCannonJumpAnim,
    chariotChargeAnim,
    setChariotChargeAnim,
    horseKickAnim,
    setHorseKickAnim,
    enablePieceAnimations,
    toggleEnablePieceAnimations,
    enableHaptics,
    toggleEnableHaptics,
    enableWakeLock,
    toggleEnableWakeLock,
    isCheck,
    executeMove,
    applyAuthoritativeMove,
    syncOnlineBoard,
    handleSquareClick,
    startNewGame,
    restoreSavedGameState,
    handleUndo
  };
}
