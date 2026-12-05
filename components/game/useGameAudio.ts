'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioEngine } from '@/lib/audio';

export function useGameAudio() {
  const audioRef = useRef<AudioEngine | null>(null);
  const soundMutedRef = useRef<boolean>(false);
  const [soundMuted, setSoundMuted] = useState<boolean>(false);

  const getOrCreateAudioEngine = useCallback((): AudioEngine => {
    if (!audioRef.current) {
      const instance = new AudioEngine();
      instance.muted = soundMutedRef.current;
      audioRef.current = instance;
    }
    return audioRef.current;
  }, []);

  const ensureAudioEngine = useCallback((): AudioEngine => {
    const engine = getOrCreateAudioEngine();
    engine.setMuted(soundMutedRef.current);
    engine.unlock();
    return engine;
  }, [getOrCreateAudioEngine]);

  // Instantiate AudioEngine on mount and prefetch the 8KB MP3 assets into RAM (no AudioContext yet).
  useEffect(() => {
    const engine = getOrCreateAudioEngine();
    engine.prefetchAssets();
  }, [getOrCreateAudioEngine]);

  // Capture-phase unlock runs before React handlers so iOS Safari and Firefox permit immediate playback.
  useEffect(() => {
    const handleGesture = () => {
      if (soundMutedRef.current) return;
      const engine = audioRef.current;
      if (
        !engine ||
        !engine.ctx ||
        engine.ctx.state !== 'running' ||
        (!engine.moveBuffer && !engine.loadingMove) ||
        (!engine.captureBuffer && !engine.loadingCapture)
      ) {
        ensureAudioEngine();
      }
    };
    const capturePassive: AddEventListenerOptions = { capture: true, passive: true };
    const gestureEvents = ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'click', 'keydown'] as const;
    for (const evt of gestureEvents) {
      window.addEventListener(evt, handleGesture, capturePassive);
    }
    return () => {
      for (const evt of gestureEvents) {
        window.removeEventListener(evt, handleGesture, true);
      }
    };
  }, [ensureAudioEngine]);

  const handleToggleMute = useCallback(() => {
    const nextMuted = !soundMutedRef.current;
    soundMutedRef.current = nextMuted;
    setSoundMuted(nextMuted);
    if (nextMuted) {
      if (audioRef.current) {
        audioRef.current.setMuted(true);
      }
    } else {
      const engine = ensureAudioEngine();
      engine.setMuted(false);
    }
  }, [ensureAudioEngine]);

  return {
    audioRef,
    soundMuted,
    handleToggleMute
  };
}
