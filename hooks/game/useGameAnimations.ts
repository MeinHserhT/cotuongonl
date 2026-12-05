'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import type { CannonJumpData } from '@/components/CannonJumpAnimation';
import type { ChariotChargeData } from '@/components/ChariotChargeAnimation';
import type { HorseKickData } from '@/components/HorseKickAnimation';
import type { AnimatingPieceData } from '@/components/XiangqiBoard';
import { startTrajectoryAnimationLoop } from './move-animation';
import type { BoardSquare, LandingEffectState, SpecialCaptureAnims } from './game-types';

export interface PendingOnlineMoveSound {
  key: string;
  isCapture: boolean;
}

export interface PendingAnimationCompletion {
  target: AnimatingPieceData;
  fn: () => void;
}

export function useGameAnimations() {
  const [animatingPiece, setAnimatingPiece] = useState<AnimatingPieceData | null>(null);
  const [landingEffect, setLandingEffect] = useState<LandingEffectState | null>(null);
  const [justRevealedSquare, setJustRevealedSquare] = useState<BoardSquare | null>(null);
  const [cannonJumpAnim, setCannonJumpAnim] = useState<CannonJumpData | null>(null);
  const [chariotChargeAnim, setChariotChargeAnim] = useState<ChariotChargeData | null>(null);
  const [horseKickAnim, setHorseKickAnim] = useState<HorseKickData | null>(null);

  const animatingPieceRef = useRef<HTMLDivElement | null>(null);
  const pendingMoveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onAnimationCompleteRef = useRef<PendingAnimationCompletion | null>(null);
  const pendingOnlineMoveSoundRef = useRef<PendingOnlineMoveSound | null>(null);
  const revealTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const landingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestAuthoritativeBoardRef = useRef<(string | null)[][] | null>(null);
  const isOnlineAnimatingRef = useRef<boolean>(false);
  const lastOnlineSoundKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!animatingPiece) return;
    return startTrajectoryAnimationLoop(animatingPiece, animatingPieceRef, () => {
      const pending = onAnimationCompleteRef.current;
      if (pending && pending.target === animatingPiece) {
        onAnimationCompleteRef.current = null;
        pending.fn();
      }
    });
  }, [animatingPiece]);

  useEffect(() => {
    return () => {
      if (pendingMoveTimeoutRef.current) clearTimeout(pendingMoveTimeoutRef.current);
      if (revealTimeoutRef.current) clearTimeout(revealTimeoutRef.current);
      if (landingTimeoutRef.current) clearTimeout(landingTimeoutRef.current);
      onAnimationCompleteRef.current = null;
      pendingOnlineMoveSoundRef.current = null;
    };
  }, []);

  const applySpecialCaptureAnims = useCallback((anims: SpecialCaptureAnims) => {
    if (anims.cannonJump) setCannonJumpAnim(anims.cannonJump);
    if (anims.chariotCharge) setChariotChargeAnim(anims.chariotCharge);
    if (anims.horseKick) setHorseKickAnim(anims.horseKick);
  }, []);

  const scheduleRevealHighlight = useCallback((r: number, c: number) => {
    if (revealTimeoutRef.current) clearTimeout(revealTimeoutRef.current);
    setJustRevealedSquare({ r, c });
    revealTimeoutRef.current = setTimeout(() => {
      setJustRevealedSquare(null);
      revealTimeoutRef.current = null;
    }, 800);
  }, []);

  const scheduleCaptureLanding = useCallback((r: number, c: number) => {
    if (landingTimeoutRef.current) clearTimeout(landingTimeoutRef.current);
    setLandingEffect({ r, c, isCapture: true });
    landingTimeoutRef.current = setTimeout(() => {
      setLandingEffect(null);
      landingTimeoutRef.current = null;
    }, 400);
  }, []);

  const clearPendingAnimations = useCallback((opts?: { keepLatestBoard?: boolean }) => {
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
    onAnimationCompleteRef.current = null;
    pendingOnlineMoveSoundRef.current = null;
    isOnlineAnimatingRef.current = false;
    if (!opts?.keepLatestBoard) {
      latestAuthoritativeBoardRef.current = null;
    }
    lastOnlineSoundKeyRef.current = null;
    setAnimatingPiece(null);
    setCannonJumpAnim(null);
    setChariotChargeAnim(null);
    setHorseKickAnim(null);
    setLandingEffect(null);
    setJustRevealedSquare(null);
  }, []);

  return {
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
  };
}
