'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Flame,
  Lightbulb,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { XiangqiBoard } from '@/components/XiangqiBoard';
import { useColorMode } from '@/components/game/useColorMode';
import {
  BoardTheme,
  Move,
  PIECES,
  PieceColor,
  cloneBoardMatrix,
} from '@/lib/xiangqi-types';
import {
  formatNotation,
  getAllLegalMoves,
  getLegalMoves,
  isKingInCheck,
  simulateMove,
} from '@/lib/xiangqi-rules';
import { getDailyPuzzle } from '@/lib/xiangqi-puzzles';
import {
  DailyStreakState,
  loadMasteredOpenings,
  loadSolvedPuzzles,
  markOpeningMastered,
  markPuzzleSolved,
} from '@/lib/trainer-storage';

export interface InteractiveTrainerBoardProps {
  mode: 'puzzle' | 'opening';
  itemId: string;
  title: string;
  subtitle?: string;
  initialBoard: (string | null)[][];
  playerSide: PieceColor;
  solution: Move[];
  stepNotes?: string[];
  hintText?: string;
  explanation?: string;
  isDaily?: boolean;
  nextHref?: string;
  nextLabel?: string;
}

type FeedbackState =
  | { kind: 'info' | 'success' | 'error'; message: string }
  | null;

const VALID_BOARD_THEMES: BoardTheme[] = ['imperial', 'zen', 'marble', 'lacquer'];
const NOOP = () => {};

function isSameMove(a: Move, b: Move): boolean {
  return (
    a.fromR === b.fromR &&
    a.fromC === b.fromC &&
    a.toR === b.toR &&
    a.toC === b.toC
  );
}

export const InteractiveTrainerBoard: React.FC<InteractiveTrainerBoardProps> = ({
  mode,
  itemId,
  title,
  subtitle,
  initialBoard,
  playerSide,
  solution,
  stepNotes,
  hintText,
  explanation,
  isDaily = false,
  nextHref,
  nextLabel,
}) => {
  const { colorMode } = useColorMode();
  const opponentSide: PieceColor = playerSide === 'r' ? 'b' : 'r';
  const opponentStartsFirst = mode === 'opening' && playerSide === 'b';

  const [boardTheme, setBoardTheme] = useState<BoardTheme>('imperial');
  const [board, setBoard] = useState<(string | null)[][]>(() =>
    cloneBoardMatrix(initialBoard)
  );
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [turn, setTurn] = useState<PieceColor>(
    opponentStartsFirst ? 'r' : playerSide
  );
  const [selectedSquare, setSelectedSquare] = useState<{
    r: number;
    c: number;
  } | null>(null);
  const [lastMove, setLastMove] = useState<Move | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [isOpponentMoving, setIsOpponentMoving] = useState<boolean>(
    opponentStartsFirst && solution.length > 0
  );
  const [isSolved, setIsSolved] = useState<boolean>(false);
  const [wasPreviouslyCompleted, setWasPreviouslyCompleted] =
    useState<boolean>(false);
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [moveLog, setMoveLog] = useState<string[]>([]);
  const [landingEffect, setLandingEffect] = useState<{
    r: number;
    c: number;
    isCapture: boolean;
  } | null>(null);
  const [boardShake, setBoardShake] = useState<'check' | 'capture' | null>(
    null
  );
  const [streakState, setStreakState] = useState<DailyStreakState | null>(null);

  const animatingPieceRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    for (const t of timersRef.current) {
      clearTimeout(t);
    }
    timersRef.current = [];
  }, []);

  const scheduleTimer = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      timersRef.current = timersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  // Read saved board theme and completion history on client
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('xiangqi_theme');
      if (
        savedTheme &&
        VALID_BOARD_THEMES.includes(savedTheme as BoardTheme)
      ) {
        setBoardTheme(savedTheme as BoardTheme);
      }
    } catch {}

    if (mode === 'puzzle') {
      setWasPreviouslyCompleted(loadSolvedPuzzles().includes(itemId));
    } else {
      setWasPreviouslyCompleted(loadMasteredOpenings().includes(itemId));
    }
  }, [itemId, mode]);

  const finishTraining = useCallback(
    (praiseMessage: string) => {
      setIsSolved(true);
      setIsOpponentMoving(false);
      setSelectedSquare(null);
      setHintLevel(0);
      setWasPreviouslyCompleted(true);
      setFeedback({ kind: 'success', message: praiseMessage });

      if (mode === 'puzzle') {
        const hasDailyParam =
          typeof window !== 'undefined' &&
          new URLSearchParams(window.location.search).get('daily') === '1';
        const isTodayDaily =
          isDaily || hasDailyParam || getDailyPuzzle().id === itemId;
        const result = markPuzzleSolved(itemId, isTodayDaily);
        if (isTodayDaily) {
          setStreakState(result.streak);
        }
      } else {
        markOpeningMastered(itemId);
      }
    },
    [isDaily, itemId, mode]
  );

  const playOpponentStep = useCallback(
    (
      currentBoard: (string | null)[][],
      replyIndex: number,
      delayMs: number
    ) => {
      const replyMove = solution[replyIndex];
      if (!replyMove) {
        finishTraining(
          mode === 'puzzle'
            ? 'Xuất sắc! Bạn đã giải thành công thế cờ này.'
            : 'Hoàn thành! Bạn đã nắm vững chuỗi nước khai cuộc.'
        );
        return;
      }

      setIsOpponentMoving(true);
      scheduleTimer(() => {
        const nextBoard = simulateMove(currentBoard, replyMove);
        const oppCaptured = currentBoard[replyMove.toR]?.[replyMove.toC];
        const givesCheck = isKingInCheck(nextBoard, playerSide);
        const notation = formatNotation(currentBoard, replyMove, givesCheck);

        setBoard(nextBoard);
        setLastMove(replyMove);
        setLandingEffect({
          r: replyMove.toR,
          c: replyMove.toC,
          isCapture: Boolean(oppCaptured),
        });
        scheduleTimer(() => setLandingEffect(null), 420);

        if (notation.vn) {
          setMoveLog((prev) => [...prev, notation.vn]);
        }

        const nextStep = replyIndex + 1;
        setStepIndex(nextStep);
        setTurn(playerSide);
        setIsOpponentMoving(false);

        if (nextStep >= solution.length) {
          finishTraining(
            mode === 'puzzle'
              ? 'Xuất sắc! Bạn đã giải thành công thế cờ này.'
              : 'Hoàn thành! Bạn đã thuộc chuỗi nước khai cuộc này.'
          );
        } else if (replyIndex === 0 && opponentStartsFirst) {
          setFeedback({
            kind: 'info',
            message: `Bên Đỏ khai cuộc ${notation.vn}. Đến lượt bạn đáp trả!`,
          });
        }
      }, delayMs);
    },
    [
      finishTraining,
      mode,
      opponentStartsFirst,
      playerSide,
      scheduleTimer,
      solution,
    ]
  );

  // Reset state whenever the item changes or component mounts
  const resetTrainer = useCallback(() => {
    clearTimers();
    const freshBoard = cloneBoardMatrix(initialBoard);
    setBoard(freshBoard);
    setStepIndex(0);
    setTurn(opponentStartsFirst ? 'r' : playerSide);
    setSelectedSquare(null);
    setLastMove(null);
    setHintLevel(0);
    setIsSolved(false);
    setFeedback(null);
    setMoveLog([]);
    setLandingEffect(null);
    setBoardShake(null);
    setStreakState(null);

    if (opponentStartsFirst && solution.length > 0) {
      playOpponentStep(freshBoard, 0, 350);
    } else {
      setIsOpponentMoving(false);
    }
  }, [
    clearTimers,
    initialBoard,
    opponentStartsFirst,
    playOpponentStep,
    playerSide,
    solution.length,
  ]);

  useEffect(() => {
    resetTrainer();
    return () => {
      clearTimers();
    };
  }, [itemId, resetTrainer, clearTimers]);

  const isPlayerStepIdx = useCallback(
    (idx: number) => (opponentStartsFirst ? idx % 2 === 1 : idx % 2 === 0),
    [opponentStartsFirst]
  );

  const totalPlayerSteps = useMemo(() => {
    const count = solution.filter((_, idx) => isPlayerStepIdx(idx)).length;
    return Math.max(1, count);
  }, [solution, isPlayerStepIdx]);

  const completedPlayerSteps = useMemo(() => {
    if (isSolved) return totalPlayerSteps;
    return solution
      .slice(0, stepIndex)
      .filter((_, idx) => isPlayerStepIdx(idx)).length;
  }, [isSolved, totalPlayerSteps, solution, stepIndex, isPlayerStepIdx]);

  const currentPlayerStepDisplay = isSolved
    ? totalPlayerSteps
    : Math.min(totalPlayerSteps, completedPlayerSteps + 1);

  const progressPct = Math.round(
    (completedPlayerSteps / totalPlayerSteps) * 100
  );

  const validMoves = useMemo(() => {
    if (!selectedSquare || isSolved || isOpponentMoving || turn !== playerSide) {
      return [];
    }
    return getLegalMoves(board, selectedSquare.r, selectedSquare.c);
  }, [board, selectedSquare, isSolved, isOpponentMoving, turn, playerSide]);

  const isCheck = useMemo(() => isKingInCheck(board, turn), [board, turn]);

  const expectedMove = solution[stepIndex] ?? null;

  const expectedMoveHintNotation = useMemo(() => {
    if (!expectedMove) return '';
    return formatNotation(board, expectedMove, false).vn;
  }, [board, expectedMove]);

  const expectedPieceName = useMemo(() => {
    if (!expectedMove) return '';
    const code = board[expectedMove.fromR]?.[expectedMove.fromC];
    return code ? PIECES[code]?.nameVn ?? '' : '';
  }, [board, expectedMove]);

  const handleExecuteMove = useCallback(
    (move: Move) => {
      if (isSolved || isOpponentMoving || turn !== playerSide) return;

      const expected = solution[stepIndex];
      const nextBoard = simulateMove(board, move);
      const isExactMatch = expected ? isSameMove(move, expected) : false;
      const isImmediateCheckmate =
        mode === 'puzzle' &&
        isKingInCheck(nextBoard, opponentSide) &&
        getAllLegalMoves(nextBoard, opponentSide).length === 0;

      setSelectedSquare(null);

      if (isExactMatch || isImmediateCheckmate) {
        const capturedPiece = board[move.toR]?.[move.toC];
        const givesCheck = isKingInCheck(nextBoard, opponentSide);
        const notation = formatNotation(board, move, givesCheck);

        setBoard(nextBoard);
        setLastMove(move);
        setHintLevel(0);
        setLandingEffect({
          r: move.toR,
          c: move.toC,
          isCapture: Boolean(capturedPiece),
        });
        scheduleTimer(() => setLandingEffect(null), 420);

        if (givesCheck || capturedPiece) {
          setBoardShake(givesCheck ? 'check' : 'capture');
          scheduleTimer(() => setBoardShake(null), 220);
        }

        if (notation.vn) {
          setMoveLog((prev) => [...prev, notation.vn]);
        }

        const nextStep = stepIndex + 1;
        setStepIndex(nextStep);

        if (isImmediateCheckmate || nextStep >= solution.length) {
          finishTraining(
            isImmediateCheckmate
              ? `Chiếu bí tuyệt đẹp (${notation.vn})!`
              : mode === 'puzzle'
              ? 'Xuất sắc! Bạn đã giải thành công thế cờ này.'
              : 'Hoàn thành! Bạn đã thuộc chuẩn chuỗi nước khai cuộc.'
          );
          return;
        }

        const note = stepNotes?.[stepIndex];
        setFeedback({
          kind: 'success',
          message: note || `Chính xác (${notation.vn})! Chờ đối thủ đáp trả...`,
        });
        setTurn(opponentSide);
        playOpponentStep(nextBoard, nextStep, 380);
      } else {
        setFeedback({
          kind: 'error',
          message: 'Chưa chính xác — hãy thử lại hoặc xem gợi ý',
        });
        setBoardShake('capture');
        scheduleTimer(() => setBoardShake(null), 200);
      }
    },
    [
      board,
      finishTraining,
      isOpponentMoving,
      isSolved,
      mode,
      opponentSide,
      playOpponentStep,
      playerSide,
      scheduleTimer,
      solution,
      stepIndex,
      stepNotes,
      turn,
    ]
  );

  const handleSquareClick = useCallback(
    (r: number, c: number) => {
      if (isSolved || isOpponentMoving || turn !== playerSide) return;

      if (selectedSquare) {
        const matchedMove = validMoves.find((m) => m.toR === r && m.toC === c);
        if (matchedMove) {
          handleExecuteMove(matchedMove);
          return;
        }
        if (selectedSquare.r === r && selectedSquare.c === c) {
          setSelectedSquare(null);
          return;
        }
      }

      const code = board[r]?.[c];
      if (code && PIECES[code]?.color === playerSide) {
        setSelectedSquare({ r, c });
        if (feedback?.kind === 'error') {
          setFeedback(null);
        }
      } else {
        setSelectedSquare(null);
      }
    },
    [
      board,
      feedback?.kind,
      handleExecuteMove,
      isOpponentMoving,
      isSolved,
      playerSide,
      selectedSquare,
      turn,
      validMoves,
    ]
  );

  const handleHintClick = useCallback(() => {
    if (isSolved || isOpponentMoving || !expectedMove) return;

    if (hintLevel === 0) {
      setHintLevel(1);
      setSelectedSquare({ r: expectedMove.fromR, c: expectedMove.fromC });
      setFeedback(null);
    } else if (hintLevel === 1) {
      setHintLevel(2);
      setSelectedSquare({ r: expectedMove.fromR, c: expectedMove.fromC });
      setFeedback(null);
    }
  }, [expectedMove, hintLevel, isOpponentMoving, isSolved]);

  // When hintLevel === 2, highlight the destination square via lastMove indicator
  const displayLastMove =
    hintLevel === 2 && expectedMove ? expectedMove : lastMove;

  const sideLabel = playerSide === 'r' ? 'Cầm Đỏ (Tiên)' : 'Cầm Đen (Hậu)';

  return (
    <section
      aria-label={title}
      className="rounded-[var(--radius-lg)] border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 sm:p-6 shadow-[var(--shadow-surface)]"
    >
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_340px] gap-6 items-start">
        {/* Board Column */}
        <div className="flex flex-col items-center gap-3 min-w-0">
          <div className="w-full max-w-[460px] flex flex-wrap items-center justify-between gap-2 text-[length:var(--text-step-sm)]">
            <div className="inline-flex items-center gap-2">
              <span
                className={`inline-block w-2.5 h-2.5 rounded-full ${
                  playerSide === 'r' ? 'bg-[#DC2626]' : 'bg-[#0F172A] ring-1 ring-[var(--border-interactive)]'
                }`}
                aria-hidden="true"
              />
              <span className="font-semibold text-[var(--text-primary)]">
                {sideLabel}
              </span>
              {isOpponentMoving && (
                <span className="text-xs text-[var(--text-muted)]">
                  · Đối thủ đang đi...
                </span>
              )}
            </div>

            <div className="inline-flex items-center gap-2">
              {wasPreviouslyCompleted && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--bg-surface-active)] text-[var(--text-success)] border border-[var(--border-default)]">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{mode === 'puzzle' ? 'Đã giải' : 'Đã thuộc'}</span>
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold tabular-nums bg-[var(--bg-surface-subtle)] border border-[var(--border-subtle)] text-[var(--text-accent)]">
                Bước {currentPlayerStepDisplay}/{totalPlayerSteps}
              </span>
            </div>
          </div>

          <div className="w-full flex justify-center">
            <XiangqiBoard
              board={board}
              theme={boardTheme}
              colorMode={colorMode}
              isFlipped={playerSide === 'b'}
              selectedSquare={selectedSquare}
              validMoves={validMoves}
              lastMove={displayLastMove}
              turn={turn}
              isCheck={isCheck}
              disabled={isSolved || isOpponentMoving}
              onSquareClick={handleSquareClick}
              onExecuteMove={handleExecuteMove}
              animatingPiece={null}
              animatingPieceRef={animatingPieceRef}
              landingEffect={landingEffect}
              boardShake={boardShake}
              cannonJumpAnim={null}
              onCannonComplete={NOOP}
              chariotChargeAnim={null}
              onChariotComplete={NOOP}
              horseKickAnim={null}
              onHorseComplete={NOOP}
            />
          </div>
        </div>

        {/* Control & Guidance Sidebar */}
        <div className="flex flex-col gap-4 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface-subtle)] p-4 sm:p-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-accent)]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {mode === 'puzzle' ? 'Luyện giải cờ thế' : 'Luyện khai cuộc từng nước'}
              </span>
            </div>
            <h2 className="font-heading text-lg sm:text-xl font-bold text-[var(--text-primary)] leading-snug">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[length:var(--text-step-sm)] text-[var(--text-secondary)]">
                {subtitle}
              </p>
            )}
          </div>

          {/* Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
              <span>Tiến độ</span>
              <span className="tabular-nums text-[var(--text-primary)]">
                {completedPlayerSteps}/{totalPlayerSteps} nước
              </span>
            </div>
            <div
              role="progressbar"
              aria-label="Tiến độ hoàn thành bài tập"
              aria-valuenow={completedPlayerSteps}
              aria-valuemin={0}
              aria-valuemax={totalPlayerSteps}
              className="h-2 w-full rounded-full bg-[var(--bg-surface-active)] overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-[var(--dur-base)] ease-[var(--ease-out-smooth)]"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Live Feedback Banner */}
          {feedback && (
            <div
              role={feedback.kind === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              className={`rounded-[var(--radius-sm)] border p-3 text-[length:var(--text-step-sm)] flex items-start gap-2.5 ${
                feedback.kind === 'error'
                  ? 'border-[var(--text-danger)]/45 bg-[var(--text-danger)]/10 text-[var(--text-danger)]'
                  : feedback.kind === 'success'
                  ? 'border-[var(--text-success)]/45 bg-[var(--text-success)]/10 text-[var(--text-success)]'
                  : 'border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              {feedback.kind === 'error' ? (
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span className="font-medium leading-relaxed">{feedback.message}</span>
            </div>
          )}

          {/* Hint Box */}
          {hintLevel > 0 && !isSolved && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-[var(--radius-sm)] border border-[var(--border-strong)]/60 bg-[var(--bg-surface)] p-3 space-y-1.5 text-[length:var(--text-step-sm)]"
            >
              <div className="flex items-center gap-1.5 font-semibold text-[var(--text-accent)]">
                <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Gợi ý {hintLevel}/2</span>
              </div>
              <p className="text-[var(--text-secondary)] leading-relaxed">
                {hintText ||
                  (expectedPieceName
                    ? `Hãy chú ý di chuyển quân ${expectedPieceName} đang được đánh dấu trên bàn cờ.`
                    : 'Hãy di chuyển quân đang được đánh dấu trên bàn cờ.')}
              </p>
              {hintLevel === 2 && expectedMoveHintNotation && (
                <p className="font-semibold text-[var(--text-primary)] pt-1 border-t border-[var(--border-subtle)]">
                  Đích đến: <span className="text-[var(--text-accent)]">{expectedMoveHintNotation}</span>
                </p>
              )}
            </div>
          )}

          {/* Solved Card + Explanation */}
          {isSolved && (
            <div className="rounded-[var(--radius-md)] border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 space-y-3">
              <div className="flex items-center gap-2 text-[var(--text-victory)] font-bold">
                <Trophy className="w-5 h-5 shrink-0" aria-hidden="true" />
                <span>
                  {mode === 'puzzle' ? 'Giải thế cờ thành công!' : 'Hoàn thành bài luyện tập!'}
                </span>
              </div>

              {streakState && (
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--bg-surface-active)] text-[var(--text-accent)] border border-[var(--border-default)]">
                  <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    Chuỗi ngày: {streakState.currentStreak} · Kỷ lục: {streakState.bestStreak}
                  </span>
                </div>
              )}

              {explanation && (
                <p className="text-[length:var(--text-step-sm)] text-[var(--text-secondary)] leading-relaxed">
                  {explanation}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                {nextHref && (
                  <Link
                    href={nextHref}
                    className="ui-ease min-h-[44px] flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-[var(--radius-sm)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--text-inverse)] font-bold text-[length:var(--text-step-sm)] transition-[background-color,transform] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)] active:scale-[var(--press-scale)]"
                  >
                    <span>{nextLabel || 'Thế cờ tiếp theo'}</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={resetTrainer}
                  className="ui-ease min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-[var(--radius-sm)] border border-[var(--border-interactive)] bg-[var(--bg-surface-subtle)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-[length:var(--text-step-sm)] transition-[background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
                >
                  <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Làm lại</span>
                </button>
              </div>
            </div>
          )}

          {/* Action Controls (while playing) */}
          {!isSolved && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleHintClick}
                disabled={isOpponentMoving || hintLevel >= 2 || !expectedMove}
                className="ui-ease min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] disabled:opacity-50 text-[var(--text-accent)] font-semibold text-[length:var(--text-step-sm)] transition-[background-color,border-color,opacity] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {hintLevel === 0
                    ? 'Gợi ý'
                    : hintLevel === 1
                    ? 'Hiện đích đến'
                    : 'Đã gợi ý'}
                </span>
              </button>

              <button
                type="button"
                onClick={resetTrainer}
                className="ui-ease min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-[var(--radius-sm)] border border-[var(--border-interactive)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-active)] text-[var(--text-primary)] font-semibold text-[length:var(--text-step-sm)] transition-[background-color,border-color] duration-[var(--dur-fast)] ease-[var(--ease-out-smooth)]"
              >
                <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Làm lại</span>
              </button>
            </div>
          )}

          {/* Compact Move Log */}
          {moveLog.length > 0 && (
            <div className="pt-3 border-t border-[var(--border-subtle)] space-y-1.5">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                Các nước đã đi
              </h3>
              <ol className="flex flex-wrap gap-1.5 text-xs">
                {moveLog.map((entry, idx) => (
                  <li
                    key={`${idx}-${entry}`}
                    className="px-2 py-1 rounded bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-primary)] tabular-nums"
                  >
                    <span className="text-[var(--text-muted)] mr-1">
                      {idx + 1}.
                    </span>
                    {entry}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
