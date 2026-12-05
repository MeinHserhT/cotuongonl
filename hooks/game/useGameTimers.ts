'use client';

import { useState, useEffect, useCallback, type MutableRefObject, type RefObject } from 'react';
import type { PieceColor } from '@/lib/xiangqi-types';
import type { AudioEngine } from '@/lib/audio';
import type { GameMode } from './game-types';

export interface UseGameTimersParams {
  turn: PieceColor;
  isFlipped: boolean;
  isPaused: boolean;
  isGameOver: boolean;
  inspectMoveIndex: number | null;
  gameMode: GameMode;
  moveCount: number;
  gameOverFiredRef: MutableRefObject<boolean>;
  audioEngineRef: RefObject<AudioEngine | null>;
  onTimeout: (color: PieceColor) => void;
}

export function useGameTimers({
  turn,
  isFlipped,
  isPaused,
  isGameOver,
  inspectMoveIndex,
  gameMode,
  moveCount,
  gameOverFiredRef,
  audioEngineRef,
  onTimeout
}: UseGameTimersParams) {
  const [timeLimit, setTimeLimit] = useState<number>(60);
  const [redTimer, setRedTimer] = useState<number>(60);
  const [blackTimer, setBlackTimer] = useState<number>(60);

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

  const resetTimers = useCallback((limit: number) => {
    setRedTimer(limit);
    setBlackTimer(limit);
  }, []);

  const resetPerTurnTimersIfShort = useCallback((limit: number) => {
    if (limit > 0 && limit <= 60) {
      setRedTimer(limit);
      setBlackTimer(limit);
    }
  }, []);

  const isClockRunning =
    !isPaused &&
    !isGameOver &&
    timeLimit !== 0 &&
    inspectMoveIndex === null &&
    gameMode !== 'online' &&
    moveCount > 0;

  // Pure countdown ticks; timeout side effects live in the effect below for StrictMode safety.
  useEffect(() => {
    if (!isClockRunning) return;

    const timer = setInterval(() => {
      if (turn === 'r') {
        setRedTimer((prev) => (prev > 0 ? prev - 1 : 0));
      } else {
        setBlackTimer((prev) => (prev > 0 ? prev - 1 : 0));
      }
    }, 1000);

    return () => clearInterval(timer);
  }, [isClockRunning, turn]);

  useEffect(() => {
    if (!isClockRunning) return;

    const activeTimer = turn === 'r' ? redTimer : blackTimer;
    if (activeTimer === 5) {
      audioEngineRef.current?.playCountdown();
    } else if (activeTimer === 0 && !gameOverFiredRef.current) {
      gameOverFiredRef.current = true;
      queueMicrotask(() => onTimeout(turn));
    }
  }, [isClockRunning, redTimer, blackTimer, turn, onTimeout, audioEngineRef, gameOverFiredRef]);

  return {
    timeLimit,
    setTimeLimit,
    topTimer,
    setTopTimer,
    bottomTimer,
    setBottomTimer,
    resetTimers,
    resetPerTurnTimersIfShort
  };
}
