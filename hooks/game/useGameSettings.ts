'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import type { BoardTheme } from '@/lib/xiangqi-types';
import { triggerHaptic } from '@/lib/mobile-ergonomics';
import { persistGameSetting, readPersistedGameSettings } from './sound-haptics';

export function useGameSettings() {
  const [enablePieceAnimations, setEnablePieceAnimations] = useState<boolean>(true);
  const [enableHaptics, setEnableHaptics] = useState<boolean>(true);
  const [enableWakeLock, setEnableWakeLock] = useState<boolean>(true);
  const [showEvalBar, setShowEvalBarState] = useState<boolean>(false);
  const [theme, setThemeState] = useState<BoardTheme>('imperial');
  const [boardShake, setBoardShake] = useState<'check' | 'capture' | null>(null);

  const shakeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enableHapticsRef = useRef<boolean>(enableHaptics);
  const enablePieceAnimationsRef = useRef<boolean>(enablePieceAnimations);

  useEffect(() => {
    enableHapticsRef.current = enableHaptics;
  }, [enableHaptics]);

  useEffect(() => {
    enablePieceAnimationsRef.current = enablePieceAnimations;
  }, [enablePieceAnimations]);

  useEffect(() => {
    queueMicrotask(() => {
      const saved = readPersistedGameSettings();
      if (saved.enablePieceAnimations !== undefined) {
        setEnablePieceAnimations(saved.enablePieceAnimations);
      }
      if (saved.enableHaptics !== undefined) {
        setEnableHaptics(saved.enableHaptics);
      }
      if (saved.enableWakeLock !== undefined) {
        setEnableWakeLock(saved.enableWakeLock);
      }
      if (saved.showEvalBar !== undefined) {
        setShowEvalBarState(saved.showEvalBar);
      }
      if (saved.theme !== undefined) {
        setThemeState(saved.theme);
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      if (shakeTimeoutRef.current) {
        clearTimeout(shakeTimeoutRef.current);
      }
    };
  }, []);

  const setTheme = useCallback((next: BoardTheme | ((prev: BoardTheme) => BoardTheme)) => {
    setThemeState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      persistGameSetting('xiangqi_board_theme', resolved);
      return resolved;
    });
  }, []);

  const toggleEnablePieceAnimations = useCallback(() => {
    setEnablePieceAnimations((prev) => {
      const next = !prev;
      persistGameSetting('xiangqi_enable_piece_animations', String(next));
      return next;
    });
  }, []);

  const toggleEnableHaptics = useCallback(() => {
    setEnableHaptics((prev) => {
      const next = !prev;
      enableHapticsRef.current = next;
      persistGameSetting('xiangqi_enable_haptics', String(next));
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
      persistGameSetting('xiangqi_enable_wakelock', String(next));
      return next;
    });
  }, []);

  const setShowEvalBar = useCallback((next: boolean | ((prev: boolean) => boolean)) => {
    setShowEvalBarState((prev) => {
      const resolved = typeof next === 'function' ? next(prev) : next;
      persistGameSetting('xiangqi_show_eval_bar', String(resolved));
      return resolved;
    });
  }, []);

  const toggleShowEvalBar = useCallback(() => {
    setShowEvalBar((prev) => !prev);
  }, [setShowEvalBar]);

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
      }, 220);
    });
  }, []);

  return {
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
    showEvalBar,
    setShowEvalBar,
    toggleShowEvalBar,
    boardShake,
    triggerBoardShake
  };
}
