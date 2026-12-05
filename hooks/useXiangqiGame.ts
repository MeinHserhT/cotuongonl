'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  PieceColor,
  INITIAL_BOARD,
  Move,
  MoveRecord,
  BotDifficulty,
  GameVariant
} from '@/lib/xiangqi-types';
import { isKingInCheck, getLegalMoves } from '@/lib/xiangqi-rules';
import type { LocalUndoSnapshot } from '@/lib/game-serialization';
import { triggerHaptic } from '@/lib/mobile-ergonomics';
import type { AudioEngine } from '@/lib/audio';
import type { GameOverModalData } from '@/components/GameModals';
import type {
  BoardSquare,
  CapturedPieceRecord,
  GameMode,
  RestoreSavedGameParams,
  UseXiangqiGameOptions
} from './game/game-types';
import {
  createInitialJieqiVisibleBoardFallback,
  getCachedJieqiRules,
  loadJieqiRules
} from './game/jieqi-loader';
import {
  appendCapturedRecord,
  cloneBoard,
  computeLocalMoveResult,
  computeUndoPlan,
  createEmptyBoard,
  createUndoSnapshot,
  evaluatePostMoveOutcome,
  resolveCapturedPiecesForViewer
} from './game/board-helpers';
import {
  buildMoveTrajectory,
  buildSpecialCaptureAnims
} from './game/move-animation';
import {
  playGameOverFeedback,
  playMoveImpactFeedback
} from './game/sound-haptics';
import {
  canTriggerAiTurn,
  getAiThinkDelayMs,
  requestAiMove
} from './game/ai-turn-helpers';
import { useGameSettings } from './game/useGameSettings';
import { useGameAnimations } from './game/useGameAnimations';
import { useGameTimers } from './game/useGameTimers';

export type { UseXiangqiGameOptions, CapturedPieceRecord };

export function useXiangqiGame(
  audioEngineRef: React.RefObject<AudioEngine | null>,
  options?: UseXiangqiGameOptions
) {
  const onMoveRef = useRef(options?.onMove);
  const onWrongTurnClickRef = useRef(options?.onWrongTurnClick);
  const onPerpetualCheckWarningRef = useRef(options?.onPerpetualCheckWarning);
  const onGameEndRef = useRef(options?.onGameEnd);
  const onBoardImpactRef = useRef(options?.onBoardImpact);

  useEffect(() => {
    onMoveRef.current = options?.onMove;
    onWrongTurnClickRef.current = options?.onWrongTurnClick;
    onPerpetualCheckWarningRef.current = options?.onPerpetualCheckWarning;
    onGameEndRef.current = options?.onGameEnd;
    onBoardImpactRef.current = options?.onBoardImpact;
  }, [
    options?.onMove,
    options?.onWrongTurnClick,
    options?.onPerpetualCheckWarning,
    options?.onGameEnd,
    options?.onBoardImpact
  ]);

  const [variant, setVariant] = useState<GameVariant>(options?.initialVariant || 'standard');
  const [jieqiRulesReady, setJieqiRulesReady] = useState<boolean>(
    () => getCachedJieqiRules() !== null
  );
  const jieqiInitSeqRef = useRef<number>(0);
  const pendingJieqiInitSeqRef = useRef<number>(0);
  const [hiddenBoard, setHiddenBoard] = useState<(string | null)[][]>(() => createEmptyBoard());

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

  const [board, setBoard] = useState<(string | null)[][]>(() => cloneBoard(INITIAL_BOARD));
  const [turn, setTurn] = useState<PieceColor>('r');
  const [selectedSquare, setSelectedSquare] = useState<BoardSquare | null>(null);
  const [validMoves, setValidMoves] = useState<Move[]>([]);
  const [lastMove, setLastMove] = useState<Move | null>(null);
  const [moveHistory, setMoveHistory] = useState<MoveRecord[]>([]);
  const [inspectMoveIndex, setInspectMoveIndex] = useState<number | null>(null);
  const [capturedRecords, setCapturedRecords] = useState<CapturedPieceRecord[]>([]);
  const [undoSnapshots, setUndoSnapshots] = useState<LocalUndoSnapshot[]>(() => [
    createUndoSnapshot(INITIAL_BOARD, createEmptyBoard())
  ]);

  const [gameMode, setGameMode] = useState<GameMode>('pve-red');
  const [difficulty, setDifficulty] = useState<BotDifficulty>('medium');
  const [autoFlip, setAutoFlip] = useState<boolean>(false);
  const [isFlipped, setIsFlipped] = useState<boolean>(false);
  const [isGameOver, setIsGameOver] = useState<boolean>(false);
  const [isAiThinking, setIsAiThinking] = useState<boolean>(false);
  const [modalData, setModalData] = useState<GameOverModalData | null>(null);
  const gameOverFiredRef = useRef<boolean>(false);

  const {
    theme,
    setTheme,
    enablePieceAnimations,
    enablePieceAnimationsRef,
    toggleEnablePieceAnimations,
    enableHaptics,
    enableHapticsRef,
    toggleEnableHaptics,
    enableWakeLock,
    toggleEnableWakeLock,
    boardShake,
    triggerBoardShake
  } = useGameSettings();

  const {
    animatingPiece,
    setAnimatingPiece,
    landingEffect,
    justRevealedSquare,
    animatingPieceRef,
    cannonJumpAnim,
    setCannonJumpAnim,
    chariotChargeAnim,
    setChariotChargeAnim,
    horseKickAnim,
    setHorseKickAnim,
    pendingMoveTimeoutRef,
    onAnimationCompleteRef,
    pendingOnlineMoveSoundRef,
    latestAuthoritativeBoardRef,
    isOnlineAnimatingRef,
    lastOnlineSoundKeyRef,
    applySpecialCaptureAnims,
    scheduleRevealHighlight,
    scheduleCaptureLanding,
    clearPendingAnimations
  } = useGameAnimations();

  const boardRef = useRef(board);
  const variantRef = useRef(variant);
  const isFlippedRef = useRef(isFlipped);
  useEffect(() => {
    boardRef.current = board;
  }, [board]);
  useEffect(() => {
    variantRef.current = variant;
  }, [variant]);
  useEffect(() => {
    isFlippedRef.current = isFlipped;
  }, [isFlipped]);

  const isPaused = !!options?.isPaused;

  const handleTimeOut = useCallback(
    (color: PieceColor) => {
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
        onGameEndRef.current?.(
          isHumanVictory ? 'win' : 'loss',
          Math.max(1, Math.ceil(moveHistory.length / 2))
        );
      }
    },
    [audioEngineRef, gameMode, moveHistory.length]
  );

  const {
    timeLimit,
    setTimeLimit,
    topTimer,
    setTopTimer,
    bottomTimer,
    setBottomTimer,
    resetTimers,
    resetPerTurnTimersIfShort
  } = useGameTimers({
    turn,
    isFlipped,
    isPaused,
    isGameOver,
    inspectMoveIndex,
    gameMode,
    moveCount: moveHistory.length,
    gameOverFiredRef,
    audioEngineRef,
    onTimeout: handleTimeOut
  });

  const displayBoard =
    inspectMoveIndex !== null && moveHistory[inspectMoveIndex]
      ? moveHistory[inspectMoveIndex].boardAfter ||
        moveHistory[inspectMoveIndex].boardSnapshot ||
        board
      : board;

  const cachedJieqi = getCachedJieqiRules();
  const isCheck =
    !isGameOver &&
    (variant === 'jieqi'
      ? jieqiRulesReady && cachedJieqi
        ? cachedJieqi.isJieqiKingInCheck(displayBoard, turn)
        : false
      : isKingInCheck(displayBoard, turn));

  const executeMove = useCallback(
    (m: Move, isFromBot: boolean = false, isRemote: boolean = false) => {
      if (isGameOver) return;

      const isLocalPlayerMove = !isFromBot && !isRemote;

      if (gameMode === 'online') {
        if (isLocalPlayerMove) {
          audioEngineRef.current?.unlock();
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

      const jieqiRules = variant === 'jieqi' ? getCachedJieqiRules() : null;
      if (variant === 'jieqi' && !jieqiRules) {
        if (isLocalPlayerMove) {
          audioEngineRef.current?.unlock();
        }
        void loadJieqiRules()
          .then(() => setJieqiRulesReady(true))
          .catch(() => {});
        return;
      }

      // Trigger local player move/capture sound synchronously inside the click gesture
      // using the exact same immediate playback path as AI moves.
      if (isLocalPlayerMove) {
        if (isCapture) {
          audioEngineRef.current?.playCapture();
        } else {
          audioEngineRef.current?.playMove();
        }
      }

      const computed = computeLocalMoveResult({
        variant,
        jieqiRules,
        board,
        hiddenBoard,
        move: m,
        currentPiece,
        targetPiece,
        nextTurn
      });

      if (computed.revealedPiece) {
        scheduleRevealHighlight(m.toR, m.toC);
      }

      applySpecialCaptureAnims(
        buildSpecialCaptureAnims(
          board,
          m,
          currentPiece,
          targetPiece,
          isFlipped,
          enablePieceAnimations
        )
      );

      const { trajectory, duration } = buildMoveTrajectory(
        m,
        currentPiece,
        isCapture,
        isFlipped,
        enablePieceAnimations
      );

      if (pendingMoveTimeoutRef.current) {
        clearTimeout(pendingMoveTimeoutRef.current);
        pendingMoveTimeoutRef.current = null;
      }
      onAnimationCompleteRef.current = null;

      const nextAnim = {
        move: m,
        pieceCode: currentPiece,
        targetPiece,
        trajectory,
        startTime: performance.now(),
        duration
      };

      let committed = false;
      const commitMove = () => {
        if (committed) return;
        committed = true;
        if (pendingMoveTimeoutRef.current) {
          clearTimeout(pendingMoveTimeoutRef.current);
          pendingMoveTimeoutRef.current = null;
        }
        if (onAnimationCompleteRef.current?.target === nextAnim) {
          onAnimationCompleteRef.current = null;
        }

        setBoard(computed.newBoard);
        setHiddenBoard(computed.newHiddenBoard);
        setLastMove(m);
        setSelectedSquare(null);
        setValidMoves([]);
        setAnimatingPiece(null);

        const nextCapturedRecords = appendCapturedRecord(
          capturedRecords,
          targetPiece,
          computed.capturedActual,
          turn
        );
        if (isCapture && targetPiece) {
          setCapturedRecords(nextCapturedRecords);
        }

        setUndoSnapshots((prev) => [
          ...prev,
          createUndoSnapshot(computed.newBoard, computed.newHiddenBoard, nextCapturedRecords)
        ]);

        playMoveImpactFeedback({
          isCapture,
          nextInCheck: computed.nextInCheck,
          audioEngine: audioEngineRef.current,
          enableHaptics,
          triggerBoardShake,
          onCaptureLanding: () => scheduleCaptureLanding(m.toR, m.toC),
          onBoardImpact: onBoardImpactRef.current,
          skipImpactAudio: isLocalPlayerMove
        });

        const record: MoveRecord = {
          move: m,
          piece: currentPiece,
          captured: targetPiece,
          revealedPiece: computed.revealedPiece,
          capturedActual: computed.capturedActual,
          notation: computed.notation,
          boardAfter: computed.newBoard
        };
        setMoveHistory((prev) => [...prev, record]);

        const outcome = evaluatePostMoveOutcome({
          variant,
          jieqiRules,
          newBoard: computed.newBoard,
          moveHistoryBefore: moveHistory,
          move: m,
          currentPiece,
          targetPiece,
          turn,
          nextTurn,
          nextInCheck: computed.nextInCheck,
          gameMode
        });

        if (outcome.kind === 'game_over') {
          gameOverFiredRef.current = true;
          setIsGameOver(true);
          playGameOverFeedback(
            outcome.resultType,
            audioEngineRef.current,
            enableHaptics,
            outcome.triggerVictoryHaptic
          );
          setModalData(outcome.modal);
          onGameEndRef.current?.(outcome.gameEndResult, outcome.turnsCount);
          return;
        }

        if (outcome.kind === 'perpetual_warning') {
          onPerpetualCheckWarningRef.current?.(outcome.repeatCount, outcome.checkingColor);
        }

        setTurn(nextTurn);
        resetPerTurnTimersIfShort(timeLimit);

        if (autoFlip && gameMode === 'pvp') {
          setIsFlipped((prev) => !prev);
        }
      };

      onAnimationCompleteRef.current = { target: nextAnim, fn: commitMove };
      pendingMoveTimeoutRef.current = setTimeout(commitMove, duration + 140);

      setSelectedSquare(null);
      setValidMoves([]);
      setAnimatingPiece(nextAnim);
    },
    [
      board,
      hiddenBoard,
      capturedRecords,
      animatingPiece,
      pendingMoveTimeoutRef,
      onAnimationCompleteRef,
      setAnimatingPiece,
      applySpecialCaptureAnims,
      scheduleRevealHighlight,
      scheduleCaptureLanding,
      turn,
      variant,
      isGameOver,
      isFlipped,
      autoFlip,
      gameMode,
      timeLimit,
      resetPerTurnTimersIfShort,
      audioEngineRef,
      triggerBoardShake,
      enablePieceAnimations,
      enableHaptics,
      moveHistory
    ]
  );

  const applyAuthoritativeMove = useCallback(
    (
      m: Move,
      finalBoard: (string | null)[][],
      capturedPiece: string | null,
      revealedPiece?: string | null,
      byColor?: PieceColor
    ) => {
      const clonedFinal = cloneBoard(finalBoard);

      // Flush any prior in-flight online animation so sourceBoard matches the server state
      // without dropping the interrupted move's impact sound.
      let sourceBoard: (string | null)[][];
      if (pendingMoveTimeoutRef.current || onAnimationCompleteRef.current) {
        if (pendingMoveTimeoutRef.current) {
          clearTimeout(pendingMoveTimeoutRef.current);
          pendingMoveTimeoutRef.current = null;
        }
        onAnimationCompleteRef.current = null;
        const interruptedSound = pendingOnlineMoveSoundRef.current;
        pendingOnlineMoveSoundRef.current = null;
        if (interruptedSound && lastOnlineSoundKeyRef.current !== interruptedSound.key) {
          lastOnlineSoundKeyRef.current = interruptedSound.key;
          if (interruptedSound.isCapture) {
            audioEngineRef.current?.playCapture();
          } else {
            audioEngineRef.current?.playMove();
          }
        }
        sourceBoard = cloneBoard(latestAuthoritativeBoardRef.current || boardRef.current);
        setBoard(sourceBoard);
        boardRef.current = sourceBoard;
      } else {
        sourceBoard = boardRef.current;
      }

      latestAuthoritativeBoardRef.current = clonedFinal;

      const onlineMoveSoundKey = `${m.fromR},${m.fromC}->${m.toR},${m.toC}:${capturedPiece ?? ''}:${revealedPiece ?? ''}:${byColor ?? ''}`;
      const movingPiece = sourceBoard[m.fromR]?.[m.fromC];
      if (!movingPiece) {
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

      applySpecialCaptureAnims(
        buildSpecialCaptureAnims(sourceBoard, m, movingPiece, targetPiece, flipped, animEnabled)
      );

      const { trajectory, duration } = buildMoveTrajectory(
        m,
        movingPiece,
        isCapture,
        flipped,
        animEnabled
      );

      const nextAnim = {
        move: m,
        pieceCode: movingPiece,
        targetPiece,
        trajectory,
        startTime: performance.now(),
        duration
      };

      let committed = false;
      const commitOnlineMove = () => {
        if (committed) return;
        committed = true;
        if (pendingMoveTimeoutRef.current) {
          clearTimeout(pendingMoveTimeoutRef.current);
          pendingMoveTimeoutRef.current = null;
        }
        if (onAnimationCompleteRef.current?.target === nextAnim) {
          onAnimationCompleteRef.current = null;
        }
        pendingOnlineMoveSoundRef.current = null;
        isOnlineAnimatingRef.current = false;

        const committedBoard = cloneBoard(latestAuthoritativeBoardRef.current || clonedFinal);
        boardRef.current = committedBoard;
        setBoard(committedBoard);
        setLastMove(m);
        setAnimatingPiece(null);

        if (revealedPiece) {
          scheduleRevealHighlight(m.toR, m.toC);
        }

        const movedSide: PieceColor = byColor ?? (movingPiece.startsWith('r') ? 'r' : 'b');
        const nextTurn: PieceColor = movedSide === 'r' ? 'b' : 'r';
        const jieqiMod = getCachedJieqiRules();
        const nextInCheck =
          variantRef.current === 'jieqi'
            ? jieqiMod
              ? jieqiMod.isJieqiKingInCheck(committedBoard, nextTurn)
              : false
            : isKingInCheck(committedBoard, nextTurn);

        lastOnlineSoundKeyRef.current = onlineMoveSoundKey;
        playMoveImpactFeedback({
          isCapture,
          nextInCheck,
          audioEngine: audioEngineRef.current,
          enableHaptics: enableHapticsRef.current,
          triggerBoardShake,
          onCaptureLanding: () => scheduleCaptureLanding(m.toR, m.toC),
          onBoardImpact: onBoardImpactRef.current
        });
      };

      isOnlineAnimatingRef.current = true;
      pendingOnlineMoveSoundRef.current = { key: onlineMoveSoundKey, isCapture };
      onAnimationCompleteRef.current = { target: nextAnim, fn: commitOnlineMove };
      pendingMoveTimeoutRef.current = setTimeout(commitOnlineMove, duration + 140);

      setSelectedSquare(null);
      setValidMoves([]);
      setAnimatingPiece(nextAnim);
    },
    [
      pendingMoveTimeoutRef,
      onAnimationCompleteRef,
      pendingOnlineMoveSoundRef,
      latestAuthoritativeBoardRef,
      isOnlineAnimatingRef,
      lastOnlineSoundKeyRef,
      setAnimatingPiece,
      applySpecialCaptureAnims,
      scheduleRevealHighlight,
      scheduleCaptureLanding,
      enablePieceAnimationsRef,
      enableHapticsRef,
      triggerBoardShake,
      audioEngineRef
    ]
  );

  const syncOnlineBoard = useCallback(
    (
      serverBoard: (string | null)[][],
      opts?: { force?: boolean; lastMove?: Move | null }
    ) => {
      const cloned = cloneBoard(serverBoard);
      latestAuthoritativeBoardRef.current = cloned;

      if (opts?.force) {
        pendingJieqiInitSeqRef.current = 0;
        clearPendingAnimations({ keepLatestBoard: true });
      }

      if (opts?.force || !isOnlineAnimatingRef.current) {
        boardRef.current = cloned;
        setBoard(cloned);
        if (opts && 'lastMove' in opts) {
          setLastMove(opts.lastMove ?? null);
        }
      }
    },
    [clearPendingAnimations, isOnlineAnimatingRef, latestAuthoritativeBoardRef]
  );

  useEffect(() => {
    if (
      animatingPiece ||
      pendingMoveTimeoutRef.current ||
      !canTriggerAiTurn({
        isPaused,
        isGameOver,
        gameMode,
        turn,
        inspectMoveIndex,
        variant,
        jieqiRulesReady,
        hasPendingJieqiInit: pendingJieqiInitSeqRef.current !== 0
      })
    ) {
      return;
    }

    let isCancelled = false;
    const thinkDelay = getAiThinkDelayMs(difficulty);

    const timer = setTimeout(async () => {
      if (isCancelled) return;
      setIsAiThinking(true);
      try {
        const botMove = await requestAiMove(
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
        setIsAiThinking(false);
      }
    }, thinkDelay);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [
    isPaused,
    turn,
    board,
    variant,
    jieqiRulesReady,
    gameMode,
    difficulty,
    isGameOver,
    inspectMoveIndex,
    moveHistory.length,
    animatingPiece,
    pendingMoveTimeoutRef,
    executeMove
  ]);

  const handleSquareClick = useCallback(
    (r: number, c: number) => {
      if (
        isGameOver ||
        isAiThinking ||
        inspectMoveIndex !== null ||
        animatingPiece ||
        pendingMoveTimeoutRef.current
      ) {
        return;
      }

      if (selectedSquare) {
        const targetMove = validMoves.find((m) => m.toR === r && m.toC === c);
        if (targetMove) {
          executeMove(targetMove);
          return;
        }
      }

      const pieceCode = board[r][c];
      if (pieceCode) {
        const pieceCol: PieceColor = pieceCode.startsWith('r') ? 'r' : 'b';
        if (pieceCol === turn) {
          if (variant === 'jieqi') {
            const jieqiMod = getCachedJieqiRules();
            if (!jieqiMod || pendingJieqiInitSeqRef.current !== 0) {
              const expectedSeq = pendingJieqiInitSeqRef.current;
              void loadJieqiRules()
                .then((mod) => {
                  if (expectedSeq !== 0 && pendingJieqiInitSeqRef.current === expectedSeq) {
                    pendingJieqiInitSeqRef.current = 0;
                    const { board: jBoard, hiddenBoard: jHidden } = mod.createInitialJieqiGame();
                    setBoard(jBoard);
                    setHiddenBoard(jHidden);
                    setUndoSnapshots([createUndoSnapshot(jBoard, jHidden)]);
                  }
                  setJieqiRulesReady(true);
                })
                .catch(() => {});
              return;
            }
            audioEngineRef.current?.playSelect();
            triggerHaptic('select', enableHaptics);
            setSelectedSquare({ r, c });
            setValidMoves(jieqiMod.getJieqiLegalMoves(board, r, c));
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

      setSelectedSquare(null);
      setValidMoves([]);
    },
    [
      board,
      turn,
      variant,
      selectedSquare,
      validMoves,
      isGameOver,
      isAiThinking,
      inspectMoveIndex,
      animatingPiece,
      pendingMoveTimeoutRef,
      executeMove,
      audioEngineRef,
      enableHaptics
    ]
  );

  const startNewGame = useCallback(
    (newMode?: GameMode, newVariant?: GameVariant, newTimeLimit?: number) => {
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
        const jieqiMod = getCachedJieqiRules();
        if (targetMode === 'online') {
          pendingJieqiInitSeqRef.current = 0;
          initBoard = createInitialJieqiVisibleBoardFallback();
          initHidden = createEmptyBoard();
          if (!jieqiMod) {
            void loadJieqiRules()
              .then(() => setJieqiRulesReady(true))
              .catch(() => {});
          }
        } else if (jieqiMod) {
          pendingJieqiInitSeqRef.current = 0;
          const { board: jBoard, hiddenBoard: jHidden } = jieqiMod.createInitialJieqiGame();
          initBoard = jBoard;
          initHidden = jHidden;
        } else {
          const initSeq = ++jieqiInitSeqRef.current;
          pendingJieqiInitSeqRef.current = initSeq;
          initBoard = createInitialJieqiVisibleBoardFallback();
          initHidden = createEmptyBoard();
          void loadJieqiRules()
            .then((mod) => {
              if (pendingJieqiInitSeqRef.current === initSeq) {
                pendingJieqiInitSeqRef.current = 0;
                const { board: jBoard, hiddenBoard: jHidden } = mod.createInitialJieqiGame();
                setBoard(jBoard);
                setHiddenBoard(jHidden);
                setUndoSnapshots([createUndoSnapshot(jBoard, jHidden)]);
              }
              setJieqiRulesReady(true);
            })
            .catch(() => {});
        }
      } else {
        pendingJieqiInitSeqRef.current = 0;
        initBoard = cloneBoard(INITIAL_BOARD);
        initHidden = createEmptyBoard();
      }

      setBoard(initBoard);
      setHiddenBoard(initHidden);
      setUndoSnapshots([createUndoSnapshot(initBoard, initHidden)]);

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
      resetTimers(effectiveLimit);
      setIsFlipped(targetMode === 'pve-black');
    },
    [clearPendingAnimations, gameMode, variant, timeLimit, setTimeLimit, resetTimers]
  );

  const restoreSavedGameState = useCallback(
    (params: RestoreSavedGameParams) => {
      clearPendingAnimations();
      pendingJieqiInitSeqRef.current = 0;
      gameOverFiredRef.current = false;

      const effectiveLimit = params.timeLimit !== undefined ? params.timeLimit : timeLimit;
      setVariant(params.variant);
      if (params.variant === 'jieqi' && !getCachedJieqiRules()) {
        void loadJieqiRules()
          .then(() => setJieqiRulesReady(true))
          .catch(() => {});
      }
      setGameMode(params.gameMode);
      if (params.difficulty) setDifficulty(params.difficulty);
      if (params.timeLimit !== undefined) setTimeLimit(params.timeLimit);

      const clonedBoard = cloneBoard(params.board);
      const clonedHidden = cloneBoard(params.hiddenBoard);
      setBoard(clonedBoard);
      setHiddenBoard(clonedHidden);
      setMoveHistory(params.moveHistory);
      setCapturedRecords(params.capturedRecords);
      setUndoSnapshots(
        params.undoSnapshots.length > 0
          ? params.undoSnapshots
          : [createUndoSnapshot(clonedBoard, clonedHidden, params.capturedRecords)]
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
      resetTimers(effectiveLimit);
      setIsFlipped(params.gameMode === 'pve-black');
    },
    [clearPendingAnimations, timeLimit, setTimeLimit, resetTimers]
  );

  const handleToggleVariant = useCallback(
    (targetVariant: GameVariant) => {
      startNewGame(gameMode, targetVariant);
    },
    [gameMode, startNewGame]
  );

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

    const plan = computeUndoPlan(moveHistory, undoSnapshots, gameMode);
    if (plan.snapshot && plan.nextSnapshots) {
      setBoard(cloneBoard(plan.snapshot.board));
      setHiddenBoard(cloneBoard(plan.snapshot.hiddenBoard));
      setCapturedRecords(plan.snapshot.capturedRecords.map((rec) => ({ ...rec })));
      setUndoSnapshots(plan.nextSnapshots);
    } else {
      setBoard(plan.fallbackBoard);
    }

    setTurn(plan.nextTurn);
    setLastMove(plan.lastRecord ? plan.lastRecord.move : null);
    setSelectedSquare(null);
    setValidMoves([]);
    setMoveHistory(plan.newHistory);
    setInspectMoveIndex(null);
    resetPerTurnTimersIfShort(timeLimit);
    audioEngineRef.current?.playMove();
  }, [
    moveHistory,
    undoSnapshots,
    gameMode,
    isAiThinking,
    isGameOver,
    animatingPiece,
    pendingMoveTimeoutRef,
    timeLimit,
    resetPerTurnTimersIfShort,
    audioEngineRef
  ]);

  const getCapturedPiecesForViewer = useCallback(
    (viewerColor: PieceColor | 'spectator') =>
      resolveCapturedPiecesForViewer(capturedRecords, viewerColor),
    [capturedRecords]
  );

  const myPerspective: PieceColor = gameMode === 'pve-black' ? 'b' : 'r';
  const { redPieces: capturedRed, blackPieces: capturedBlack } =
    getCapturedPiecesForViewer(myPerspective);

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
    lastMove:
      inspectMoveIndex !== null && moveHistory[inspectMoveIndex]
        ? moveHistory[inspectMoveIndex].move
        : lastMove,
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
