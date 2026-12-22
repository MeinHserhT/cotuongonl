'use client';

import type React from 'react';
import { useCallback, useRef, useState } from 'react';
import type { KoiPondController } from '@/components/KoiPondBackground';

export function useKoiPond(params: {
  boardContainerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { boardContainerRef } = params;
  const pondControllerRef = useRef<KoiPondController | null>(null);
  const [enableKoiPond, setEnableKoiPond] = useState<boolean>(false);
  const [isKoiPondPaused, setIsKoiPondPaused] = useState<boolean>(false);
  const enableKoiPondRef = useRef<boolean>(false);
  const isKoiPondPausedRef = useRef<boolean>(false);

  const hydrateKoiPondFromStorage = useCallback(() => {
    try {
      const savedPond = localStorage.getItem('xiangqi_enable_koi_pond');
      const pondEnabled = savedPond !== 'false';
      enableKoiPondRef.current = pondEnabled;
      setEnableKoiPond(pondEnabled);
    } catch {
      enableKoiPondRef.current = true;
      setEnableKoiPond(true);
    }
  }, []);

  const handleToggleKoiPond = useCallback(() => {
    setEnableKoiPond((prev) => {
      const next = !prev;
      enableKoiPondRef.current = next;
      try {
        localStorage.setItem('xiangqi_enable_koi_pond', String(next));
      } catch {}
      return next;
    });
  }, []);

  const handleToggleKoiPondPause = useCallback(() => {
    setIsKoiPondPaused((prev) => {
      const next = !prev;
      isKoiPondPausedRef.current = next;
      return next;
    });
  }, []);

  const handleBoardImpact = useCallback(
    (type: 'capture' | 'check') => {
      if (!enableKoiPondRef.current || isKoiPondPausedRef.current) return;
      pondControllerRef.current?.triggerBoardEvent(
        type,
        boardContainerRef.current?.getBoundingClientRect() ?? null
      );
    },
    [boardContainerRef]
  );

  const createPondPointerHandler = useCallback(
    (isBlocked: boolean) => (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enableKoiPondRef.current || isKoiPondPausedRef.current || isBlocked) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const target = e.target as HTMLElement | null;
      if (
        target?.closest(
          '[data-pond-solid], button, a, input, select, textarea, [role="dialog"], [role="grid"], header, aside'
        )
      ) {
        return;
      }
      pondControllerRef.current?.spawnClickRipple(e.clientX, e.clientY);
    },
    []
  );

  return {
    pondControllerRef,
    enableKoiPond,
    isKoiPondPaused,
    hydrateKoiPondFromStorage,
    handleToggleKoiPond,
    handleToggleKoiPondPause,
    handleBoardImpact,
    createPondPointerHandler
  };
}
