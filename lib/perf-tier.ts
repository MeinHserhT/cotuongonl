'use client';

import { useEffect, useState } from 'react';

export type PerfTier = 'high' | 'balanced' | 'low';

type NavigatorWithMemory = Navigator & {
  deviceMemory?: number;
};

export function detectPerfTier(): PerfTier {
  if (typeof navigator === 'undefined') {
    return 'balanced';
  }

  if (
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  ) {
    return 'low';
  }

  const rawCores = navigator.hardwareConcurrency;
  const cores = typeof rawCores === 'number' && rawCores > 0 ? rawCores : undefined;

  const rawMem = (navigator as NavigatorWithMemory).deviceMemory;
  const mem = typeof rawMem === 'number' && rawMem > 0 ? rawMem : undefined;

  if (
    (cores !== undefined && cores <= 2) ||
    (mem !== undefined && mem <= 2) ||
    (cores !== undefined && mem !== undefined && cores <= 4 && mem <= 4)
  ) {
    return 'low';
  }

  if (
    (cores !== undefined && cores <= 4) ||
    (mem !== undefined && mem <= 4) ||
    (cores === undefined && mem === undefined)
  ) {
    return 'balanced';
  }

  return 'high';
}

export function usePerfTier(): PerfTier {
  const [tier, setTier] = useState<PerfTier>('balanced');

  useEffect(() => {
    const sync = () => setTier(detectPerfTier());
    sync();

    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    mq.addEventListener?.('change', sync);
    return () => {
      mq.removeEventListener?.('change', sync);
    };
  }, []);

  return tier;
}
