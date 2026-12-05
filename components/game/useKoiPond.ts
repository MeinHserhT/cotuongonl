'use client';

import type React from 'react';
import { useCallback, useRef, useState } from 'react';
import type { KoiPondController } from '@/components/KoiPondBackground';

export function useKoiPond(params: {
  boardContainerRef: React.RefObject<HTMLDivElement | null>;
}) {
  const { boardContainerRef } = params;
  const pondControllerRef = useRef<KoiPondController | null>(null);
  const [enableKoiPond, setEnableKoiPond] = useState<boolean>(true);
  const enableKoiPondRef = useRef<boolean>(true);

  const hydrateKoiPondFromStorage = useCallback(() => {
    const savedPond = localStorage.getItem('xiangqi_enable_koi_pond');
    if (savedPond !== null) {
      const pondEnabled = savedPond === 'true';
      enableKoiPondRef.current = pondEnabled;
      setEnableKoiPond(pondEnabled);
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

  const handleBoardImpact = useCallback(
    (type: 'capture' | 'check') => {
      if (!enableKoiPondRef.current) return;
      pondControllerRef.current?.triggerBoardEvent(
        type,
        boardContainerRef.current?.getBoundingClientRect() ?? null
      );
    },
    [boardContainerRef]
  );

  const createPondPointerHandler = useCallback(
    (isBlocked: boolean) => (e: React.PointerEvent<HTMLDivElement>) => {
      if (!enableKoiPondRef.current || isBlocked) return;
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
    hydrateKoiPondFromStorage,
    handleToggleKoiPond,
    handleBoardImpact,
    createPondPointerHandler
  };
}
