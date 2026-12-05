export type MoveSoundKind = 'move' | 'capture';

export interface ScheduledSoundHandle {
  /** Ensures the impact sound plays (or is already scheduled/played) when the piece lands. */
  flushOnLanding: () => void;
  /** Cancels a scheduled or pending impact sound (e.g., on reset, unmount, or mute). */
  cancel: () => void;
  /** True once a sound has been scheduled on Web Audio, played, or cancelled. */
  isSettled: () => boolean;
}

const NOOP_SCHEDULED_HANDLE: ScheduledSoundHandle = {
  flushOnLanding: () => {},
  cancel: () => {},
  isSettled: () => true
};

const STALE_RESUME_CUTOFF_MS = 1200;

export class AudioEngine {
  ctx: AudioContext | null = null;
  muted = false;
  moveBuffer: AudioBuffer | null = null;
  captureBuffer: AudioBuffer | null = null;
  loadingMove = false;
  loadingCapture = false;
  moveAudioEl: HTMLAudioElement | null = null;
  captureAudioEl: HTMLAudioElement | null = null;
  private hasPlayedSilentUnlock = false;
  private lastMoveTime = -Infinity;
  private lastCaptureTime = -Infinity;
  private lastMoveLoadFailAt = -Infinity;
  private lastCaptureLoadFailAt = -Infinity;
  private rawMoveBytes: ArrayBuffer | null = null;
  private rawCaptureBytes: ArrayBuffer | null = null;
  private rawMoveFetchPromise: Promise<ArrayBuffer | null> | null = null;
  private rawCaptureFetchPromise: Promise<ArrayBuffer | null> | null = null;
  private moveDecodePromise: Promise<AudioBuffer | null> | null = null;
  private captureDecodePromise: Promise<AudioBuffer | null> | null = null;
  private primedMoveEl = false;
  private primedCaptureEl = false;
  private primingMoveEl = false;
  private primingCaptureEl = false;
  private activeScheduledHandles = new Set<ScheduledSoundHandle>();

  constructor(existingCtx?: AudioContext | null) {
    if (existingCtx) {
      this.ctx = existingCtx;
    }
    if (typeof window !== 'undefined') {
      try {
        this.moveAudioEl = new Audio('/sounds/move.mp3');
        this.moveAudioEl.preload = 'auto';
        this.moveAudioEl.volume = 1.0;
        this.moveAudioEl.setAttribute('playsinline', 'true');

        this.captureAudioEl = new Audio('/sounds/capture.mp3');
        this.captureAudioEl.preload = 'auto';
        this.captureAudioEl.volume = 1.0;
        this.captureAudioEl.setAttribute('playsinline', 'true');
      } catch {
        // Ignored in SSR
      }
    }
  }

  private nowMs(): number {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  setMuted(nextMuted: boolean) {
    this.muted = nextMuted;
    if (nextMuted) {
      const handles = Array.from(this.activeScheduledHandles);
      this.activeScheduledHandles.clear();
      for (const handle of handles) {
        handle.cancel();
      }
      if (this.moveAudioEl && !this.primingMoveEl && !this.moveAudioEl.paused) {
        try {
          if (typeof this.moveAudioEl.pause === 'function') {
            this.moveAudioEl.pause();
          }
        } catch {
          // Ignore pause errors
        }
      }
      if (this.captureAudioEl && !this.primingCaptureEl && !this.captureAudioEl.paused) {
        try {
          if (typeof this.captureAudioEl.pause === 'function') {
            this.captureAudioEl.pause();
          }
        } catch {
          // Ignore pause errors
        }
      }
    }
  }

  /**
   * Prefetches raw MP3 bytes into RAM without creating an AudioContext,
   * so the first user gesture can decode immediately with zero network wait.
   */
  prefetchAssets() {
    if (typeof window === 'undefined' || typeof fetch !== 'function') return;
    void this.fetchRawBytes('move');
    void this.fetchRawBytes('capture');
  }

  init(): Promise<void> {
    if (typeof window !== 'undefined') {
      if (!this.ctx || this.ctx.state === 'closed') {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
          this.hasPlayedSilentUnlock = false;
          this.moveBuffer = null;
          this.captureBuffer = null;
          this.loadingMove = false;
          this.loadingCapture = false;
          this.moveDecodePromise = null;
          this.captureDecodePromise = null;
          this.lastMoveLoadFailAt = -Infinity;
          this.lastCaptureLoadFailAt = -Infinity;
        }
      }
    }
    let resumePromise: Promise<void> = Promise.resolve();
    if (this.ctx && (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted')) {
      resumePromise = this.ctx.resume().then(
        () => undefined,
        () => undefined
      );
    }
    this.loadAudioBuffers();
    return resumePromise;
  }

  private primeHtmlAudioElement(kind: MoveSoundKind) {
    const el = kind === 'capture' ? this.captureAudioEl : this.moveAudioEl;
    if (!el || el.error) return;
    const isPrimed = kind === 'capture' ? this.primedCaptureEl : this.primedMoveEl;
    const isPriming = kind === 'capture' ? this.primingCaptureEl : this.primingMoveEl;
    if (isPrimed || isPriming || !el.paused) return;

    if (kind === 'capture') this.primingCaptureEl = true;
    else this.primingMoveEl = true;

    const prevMuted = el.muted;
    const prevVolume = el.volume;
    try {
      el.muted = true;
      el.volume = 0;
      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        void playPromise.then(
          () => {
            const stillPriming = kind === 'capture' ? this.primingCaptureEl : this.primingMoveEl;
            if (stillPriming) {
              try {
                if (typeof el.pause === 'function') el.pause();
                if (typeof el.readyState === 'number' && el.readyState > 0) {
                  el.currentTime = 0;
                }
              } catch {
                // Ignore seek/pause errors during unlock priming
              }
              el.muted = prevMuted;
              el.volume = prevVolume;
            }
            if (kind === 'capture') {
              this.primingCaptureEl = false;
              this.primedCaptureEl = true;
            } else {
              this.primingMoveEl = false;
              this.primedMoveEl = true;
            }
          },
          () => {
            const stillPriming = kind === 'capture' ? this.primingCaptureEl : this.primingMoveEl;
            if (stillPriming) {
              el.muted = prevMuted;
              el.volume = prevVolume;
            }
            if (kind === 'capture') this.primingCaptureEl = false;
            else this.primingMoveEl = false;
          }
        );
      } else {
        if (typeof el.pause === 'function') el.pause();
        el.muted = prevMuted;
        el.volume = prevVolume;
        if (kind === 'capture') {
          this.primingCaptureEl = false;
          this.primedCaptureEl = true;
        } else {
          this.primingMoveEl = false;
          this.primedMoveEl = true;
        }
      }
    } catch {
      el.muted = prevMuted;
      el.volume = prevVolume;
      if (kind === 'capture') this.primingCaptureEl = false;
      else this.primingMoveEl = false;
    }
  }

  unlock(): Promise<void> {
    const wasNotRunning = !this.ctx || this.ctx.state !== 'running';
    const resumePromise = this.init();
    if (this.ctx && (wasNotRunning || !this.hasPlayedSilentUnlock)) {
      try {
        // Playing a 1-sample silent buffer inside a user gesture reliably wakes audio hardware on iOS/WebKit.
        const silentBuf = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = silentBuf;
        src.connect(this.ctx.destination);
        src.start(0);
        if (this.ctx.state === 'running') {
          this.hasPlayedSilentUnlock = true;
        } else {
          void resumePromise.then(() => {
            if (this.ctx && this.ctx.state === 'running') {
              this.hasPlayedSilentUnlock = true;
            }
          });
        }
      } catch {
        // Ignore if browser rejects buffer start before resume completes
      }
    }
    if (!this.muted) {
      this.primeHtmlAudioElement('move');
      this.primeHtmlAudioElement('capture');
    }
    return resumePromise;
  }

  private decodeAudio(ctx: AudioContext, arrayBuffer: ArrayBuffer): Promise<AudioBuffer | null> {
    return new Promise((resolve) => {
      let done = false;
      const finish = (buf: AudioBuffer | null) => {
        if (done) return;
        done = true;
        resolve(buf);
      };
      try {
        const maybePromise = ctx.decodeAudioData(
          arrayBuffer,
          (decoded) => finish(decoded),
          () => finish(null)
        );
        if (maybePromise && typeof maybePromise.then === 'function') {
          maybePromise.then((decoded) => finish(decoded), () => finish(null));
        }
      } catch {
        finish(null);
      }
    });
  }

  private fetchRawBytes(kind: MoveSoundKind): Promise<ArrayBuffer | null> {
    const cached = kind === 'capture' ? this.rawCaptureBytes : this.rawMoveBytes;
    if (cached) return Promise.resolve(cached);

    const inFlight = kind === 'capture' ? this.rawCaptureFetchPromise : this.rawMoveFetchPromise;
    if (inFlight) return inFlight;

    if (typeof window === 'undefined' || typeof fetch !== 'function') {
      return Promise.resolve(null);
    }

    const src = kind === 'capture' ? '/sounds/capture.mp3' : '/sounds/move.mp3';
    const promise = fetch(src)
      .then((res) => (res.ok ? res.arrayBuffer() : null))
      .then((ab) => {
        if (ab && ab.byteLength > 0) {
          if (kind === 'capture') this.rawCaptureBytes = ab;
          else this.rawMoveBytes = ab;
          return ab;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        if (kind === 'capture') this.rawCaptureFetchPromise = null;
        else this.rawMoveFetchPromise = null;
      });

    if (kind === 'capture') this.rawCaptureFetchPromise = promise;
    else this.rawMoveFetchPromise = promise;
    return promise;
  }

  private ensureBufferDecoded(kind: MoveSoundKind): Promise<AudioBuffer | null> {
    const existing = kind === 'capture' ? this.captureBuffer : this.moveBuffer;
    if (existing) return Promise.resolve(existing);

    const inFlight = kind === 'capture' ? this.captureDecodePromise : this.moveDecodePromise;
    if (inFlight) return inFlight;

    const targetCtx = this.ctx;
    if (!targetCtx || targetCtx.state === 'closed' || typeof window === 'undefined') {
      return Promise.resolve(null);
    }

    const now = this.nowMs();
    const lastFailAt = kind === 'capture' ? this.lastCaptureLoadFailAt : this.lastMoveLoadFailAt;
    if (now - lastFailAt < 5000) {
      return Promise.resolve(null);
    }

    if (kind === 'capture') this.loadingCapture = true;
    else this.loadingMove = true;

    const promise = this.fetchRawBytes(kind)
      .then((rawBytes) => {
        const activeCtx = this.ctx && this.ctx.state !== 'closed' ? this.ctx : targetCtx;
        if (!rawBytes || activeCtx.state === 'closed') return null;
        // Slice a fresh copy because decodeAudioData detaches the passed ArrayBuffer.
        return this.decodeAudio(activeCtx, rawBytes.slice(0));
      })
      .then((decoded) => {
        if (decoded) {
          if (kind === 'capture') this.captureBuffer = decoded;
          else this.moveBuffer = decoded;
          return decoded;
        }
        const failAt = this.nowMs();
        if (kind === 'capture') this.lastCaptureLoadFailAt = failAt;
        else this.lastMoveLoadFailAt = failAt;
        return null;
      })
      .catch(() => {
        const failAt = this.nowMs();
        if (kind === 'capture') this.lastCaptureLoadFailAt = failAt;
        else this.lastMoveLoadFailAt = failAt;
        return null;
      })
      .finally(() => {
        if (kind === 'capture') {
          this.loadingCapture = false;
          this.captureDecodePromise = null;
        } else {
          this.loadingMove = false;
          this.moveDecodePromise = null;
        }
      });

    if (kind === 'capture') this.captureDecodePromise = promise;
    else this.moveDecodePromise = promise;
    return promise;
  }

  private loadAudioBuffers() {
    if (!this.ctx || this.ctx.state === 'closed' || typeof window === 'undefined') return;
    if (!this.moveBuffer) {
      void this.ensureBufferDecoded('move');
    }
    if (!this.captureBuffer) {
      void this.ensureBufferDecoded('capture');
    }
  }

  private runWithRunningContext(fn: (ctx: AudioContext) => void) {
    const resumePromise = this.init();
    if (!this.ctx) return;

    if (this.ctx.state === 'running') {
      fn(this.ctx);
      return;
    }

    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      const requestedAt = this.nowMs();
      void resumePromise.then(() => {
        // Drop stale queued sounds if AudioContext only resumed much later on a subsequent gesture.
        if (this.nowMs() - requestedAt > STALE_RESUME_CUTOFF_MS) return;
        if (!this.muted && this.ctx && this.ctx.state === 'running') {
          fn(this.ctx);
        }
      });
    }
  }

  private playBufferAt(
    buffer: AudioBuffer,
    gainValue: number,
    whenCtxTime?: number
  ): AudioBufferSourceNode | null {
    if (!this.ctx || this.ctx.state !== 'running') return null;
    try {
      const startAt =
        whenCtxTime !== undefined
          ? Math.max(this.ctx.currentTime, whenCtxTime)
          : this.ctx.currentTime;
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const gainNode = this.ctx.createGain();
      gainNode.gain.setValueAtTime(gainValue, startAt);
      source.connect(gainNode);
      gainNode.connect(this.ctx.destination);
      source.start(startAt);
      return source;
    } catch (e) {
      console.warn('WebAudio buffer playback failed, falling back:', e);
      return null;
    }
  }

  private playBufferNow(buffer: AudioBuffer, gainValue: number): boolean {
    return this.playBufferAt(buffer, gainValue) !== null;
  }

  private playSynthMove(ctx: AudioContext) {
    const t = ctx.currentTime;
    this.createWoodClick(t, 2250, 4.5, 0.52, 0.016);
    this.createWoodTone(t, 460, 0.55, 0.055, 'triangle');
  }

  private playSynthCapture(ctx: AudioContext) {
    const t = ctx.currentTime;
    this.createWoodClick(t, 1950, 3.8, 0.72, 0.022);
    this.createWoodTone(t, 340, 0.68, 0.075, 'triangle');
    this.createWoodClick(t + 0.018, 2500, 4.2, 0.42, 0.014);
  }

  private playSynthFallback(kind: MoveSoundKind) {
    if (this.muted) return;
    this.runWithRunningContext((ctx) => {
      if (kind === 'capture') {
        this.playSynthCapture(ctx);
      } else {
        this.playSynthMove(ctx);
      }
    });
  }

  private isHtmlAudioBuffered(el: HTMLAudioElement | null): boolean {
    if (!el || el.error) return false;
    // Allow unit test mocks that omit readyState, while avoiding readyState 0/1 network stalls in real browsers.
    return typeof el.readyState !== 'number' || el.readyState >= 2;
  }

  private tryPlayHtmlAudio(kind: MoveSoundKind): Promise<boolean> {
    if (this.muted) return Promise.resolve(false);

    const baseEl = kind === 'capture' ? this.captureAudioEl : this.moveAudioEl;
    const src = kind === 'capture' ? '/sounds/capture.mp3' : '/sounds/move.mp3';
    const volume = kind === 'capture' ? 1.0 : 0.95;
    const wasPriming = kind === 'capture' ? this.primingCaptureEl : this.primingMoveEl;

    if (kind === 'capture') this.primingCaptureEl = false;
    else this.primingMoveEl = false;

    if (baseEl && !baseEl.error) {
      try {
        const audioEl =
          baseEl.paused || wasPriming ? baseEl : (baseEl.cloneNode(true) as HTMLAudioElement);
        if (audioEl === baseEl && (typeof audioEl.readyState !== 'number' || audioEl.readyState > 0)) {
          try {
            audioEl.currentTime = 0;
          } catch {
            // Ignore InvalidStateError if media is not seekable yet
          }
        }
        audioEl.muted = false;
        audioEl.volume = volume;
        const playPromise = audioEl.play();
        if (playPromise && typeof playPromise.then === 'function') {
          return playPromise.then(
            () => true,
            () => false
          );
        }
        return Promise.resolve(true);
      } catch {
        // Fall through to fresh Audio instance
      }
    }

    if (typeof Audio !== 'undefined') {
      try {
        const directAudio = new Audio(src);
        directAudio.preload = 'auto';
        directAudio.muted = false;
        directAudio.volume = volume;
        if (typeof directAudio.setAttribute === 'function') {
          directAudio.setAttribute('playsinline', 'true');
        }
        if (kind === 'capture') {
          this.captureAudioEl = directAudio;
        } else {
          this.moveAudioEl = directAudio;
        }
        const playPromise = directAudio.play();
        if (playPromise && typeof playPromise.then === 'function') {
          return playPromise.then(
            () => true,
            () => false
          );
        }
        return Promise.resolve(true);
      } catch {
        return Promise.resolve(false);
      }
    }

    return Promise.resolve(false);
  }

  private playHtmlAudioFallback(kind: MoveSoundKind) {
    if (this.muted) return;
    void this.tryPlayHtmlAudio(kind).then((ok) => {
      if (!ok) {
        this.playSynthFallback(kind);
      }
    });
  }

  private playMissingBufferFallback(kind: MoveSoundKind) {
    if (this.muted) return;
    const baseEl = kind === 'capture' ? this.captureAudioEl : this.moveAudioEl;
    if (this.ctx && this.ctx.state === 'running' && !this.isHtmlAudioBuffered(baseEl)) {
      this.playSynthFallback(kind);
      return;
    }
    this.playHtmlAudioFallback(kind);
  }

  /**
   * Schedules a player move/capture impact sound synchronously inside the user click gesture.
   * Uses Web Audio clock scheduling when ready, chains onto the gesture-blessed resume/decode
   * promises when waking up, and falls back to crisp synth on landing if assets are still loading.
   */
  scheduleMoveImpact(kind: MoveSoundKind, delayMs: number): ScheduledSoundHandle {
    if (this.muted) return NOOP_SCHEDULED_HANDLE;

    const resumePromise = this.unlock();
    const clampedDelayMs = Math.max(0, delayMs);
    const landingAtMs = this.nowMs() + clampedDelayMs;
    const gainValue = kind === 'capture' ? 1.0 : 0.95;
    const getBuffer = () => (kind === 'capture' ? this.captureBuffer : this.moveBuffer);

    let state: 'pending' | 'scheduled' | 'played' | 'cancelled' = 'pending';
    let scheduledSource: AudioBufferSourceNode | null = null;

    const stampDebounce = () => {
      const t = this.nowMs();
      if (kind === 'capture') this.lastCaptureTime = t;
      else this.lastMoveTime = t;
    };

    const cleanup = () => {
      this.activeScheduledHandles.delete(handle);
    };

    const scheduleWithRunningCtx = (buf: AudioBuffer): 'scheduled' | 'played' | null => {
      if (state !== 'pending' || this.muted || !this.ctx || this.ctx.state !== 'running') {
        return null;
      }
      const remainingSec = Math.max(0, (landingAtMs - this.nowMs()) / 1000);
      const source = this.playBufferAt(buf, gainValue, this.ctx.currentTime + remainingSec);
      if (!source) return null;
      scheduledSource = source;
      const nextState: 'scheduled' | 'played' = remainingSec > 0 ? 'scheduled' : 'played';
      state = nextState;
      stampDebounce();
      if (nextState === 'played') {
        scheduledSource = null;
        cleanup();
      } else if ('onended' in source) {
        source.onended = () => {
          if (scheduledSource === source) {
            scheduledSource = null;
          }
          if (state === 'scheduled') {
            state = 'played';
          }
          cleanup();
        };
      }
      return nextState;
    };

    const playSynthNow = (): boolean => {
      if (state !== 'pending' || this.muted || !this.ctx || this.ctx.state !== 'running') {
        return false;
      }
      if (kind === 'capture') this.playSynthCapture(this.ctx);
      else this.playSynthMove(this.ctx);
      state = 'played';
      stampDebounce();
      cleanup();
      return true;
    };

    const handle: ScheduledSoundHandle = {
      flushOnLanding: () => {
        if (state !== 'pending') {
          if (state === 'scheduled') {
            state = 'played';
            scheduledSource = null;
            cleanup();
          }
          return;
        }
        if (this.muted) {
          state = 'cancelled';
          cleanup();
          return;
        }

        if (this.ctx && this.ctx.state === 'running') {
          const buf = getBuffer();
          if (buf && scheduleWithRunningCtx(buf) !== null) return;
          const baseEl = kind === 'capture' ? this.captureAudioEl : this.moveAudioEl;
          if (this.isHtmlAudioBuffered(baseEl)) {
            void this.tryPlayHtmlAudio(kind).then((ok) => {
              if (ok) {
                if (state === 'pending') {
                  state = 'played';
                  stampDebounce();
                  cleanup();
                }
              } else {
                playSynthNow();
              }
            });
            return;
          }
          playSynthNow();
          return;
        }

        // AudioContext is still suspended/interrupted (or unavailable). Only settle if HTMLAudio
        // actually succeeds so a rejected NotAllowedError never cancels the gesture-blessed resume.
        const baseEl = kind === 'capture' ? this.captureAudioEl : this.moveAudioEl;
        if (!this.ctx || this.isHtmlAudioBuffered(baseEl)) {
          void this.tryPlayHtmlAudio(kind).then((ok) => {
            if (ok && state === 'pending') {
              state = 'played';
              stampDebounce();
              cleanup();
            }
          });
        }
      },
      cancel: () => {
        if (state === 'cancelled') return;
        state = 'cancelled';
        if (scheduledSource) {
          try {
            scheduledSource.stop();
          } catch {
            // Ignore if already stopped
          }
          try {
            scheduledSource.disconnect();
          } catch {
            // Ignore disconnect errors
          }
          scheduledSource = null;
        }
        cleanup();
      },
      isSettled: () => state !== 'pending'
    };

    if (this.ctx && this.ctx.state === 'running') {
      const buf = getBuffer();
      const outcome = buf ? scheduleWithRunningCtx(buf) : null;
      if (outcome !== null) {
        if (outcome === 'scheduled') {
          this.activeScheduledHandles.add(handle);
        }
        return handle;
      }
      this.activeScheduledHandles.add(handle);
      void this.ensureBufferDecoded(kind).then((decoded) => {
        if (state !== 'pending' || this.muted) return;
        if (decoded) {
          scheduleWithRunningCtx(decoded);
        }
      });
      return handle;
    }

    if (this.ctx && (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted')) {
      this.activeScheduledHandles.add(handle);
      const decodePromise = this.ensureBufferDecoded(kind);
      void resumePromise.then(async () => {
        if (state !== 'pending' || this.muted) return;
        if (this.nowMs() - landingAtMs > STALE_RESUME_CUTOFF_MS) {
          cleanup();
          return;
        }
        if (!this.ctx || this.ctx.state !== 'running') return;
        let buf = getBuffer();
        if (!buf) {
          const remainingMs = landingAtMs - this.nowMs();
          const waitMs = Math.max(40, Math.min(200, remainingMs));
          buf = await Promise.race([
            decodePromise,
            new Promise<null>((resolve) => setTimeout(() => resolve(null), waitMs))
          ]);
        }
        if (state !== 'pending' || this.muted) return;
        if (buf && scheduleWithRunningCtx(buf)) return;
        playSynthNow();
      });
      return handle;
    }

    this.activeScheduledHandles.add(handle);
    return handle;
  }

  private playSample(kind: MoveSoundKind) {
    const resumePromise = this.init();

    const gainValue = kind === 'capture' ? 1.0 : 0.95;
    const getBuffer = () => (kind === 'capture' ? this.captureBuffer : this.moveBuffer);

    if (this.ctx) {
      if (this.ctx.state === 'running') {
        const buffer = getBuffer();
        if (buffer && this.playBufferNow(buffer, gainValue)) {
          return;
        }
        const canAwaitDecode =
          typeof window !== 'undefined' &&
          (Boolean(kind === 'capture' ? this.captureDecodePromise || this.rawCaptureBytes : this.moveDecodePromise || this.rawMoveBytes));
        if (canAwaitDecode) {
          const decodePromise = this.ensureBufferDecoded(kind);
          let resolved = false;
          const waitTimer = setTimeout(() => {
            if (resolved) return;
            resolved = true;
            this.playMissingBufferFallback(kind);
          }, 80);
          void decodePromise.then((decoded) => {
            if (resolved) return;
            resolved = true;
            clearTimeout(waitTimer);
            if (this.muted) return;
            if (decoded && this.ctx && this.ctx.state === 'running' && this.playBufferNow(decoded, gainValue)) {
              return;
            }
            this.playMissingBufferFallback(kind);
          });
          return;
        }
        this.playMissingBufferFallback(kind);
        return;
      }

      if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
        // AudioContext.resume() can stay pending indefinitely when suspended outside a user gesture
        // (e.g., AI/opponent moves, strict autoplay). Try primed HTMLAudio quickly, but ONLY mark
        // played if HTMLAudio actually succeeds so a slow valid resume still plays cleanly.
        let played = false;
        const requestedAt = this.nowMs();
        const fallbackTimer = setTimeout(() => {
          if (played || this.muted) return;
          const baseEl = kind === 'capture' ? this.captureAudioEl : this.moveAudioEl;
          if (!this.isHtmlAudioBuffered(baseEl)) return;
          void this.tryPlayHtmlAudio(kind).then((ok) => {
            if (ok) {
              played = true;
            }
          });
        }, 60);

        void resumePromise.then(() => {
          clearTimeout(fallbackTimer);
          if (played || this.muted) return;
          if (this.nowMs() - requestedAt > STALE_RESUME_CUTOFF_MS) return;
          if (this.ctx && this.ctx.state === 'running') {
            const buffer = getBuffer();
            if (buffer && this.playBufferNow(buffer, gainValue)) {
              played = true;
              return;
            }
            played = true;
            this.playMissingBufferFallback(kind);
            return;
          }
          void this.tryPlayHtmlAudio(kind).then((ok) => {
            if (ok) {
              played = true;
            } else {
              this.playSynthFallback(kind);
            }
          });
        });
        return;
      }
    }

    this.playHtmlAudioFallback(kind);
  }

  /**
   * Tạo tiếng va chạm bề mặt gỗ (wood impact click / transient)
   * Sử dụng xung nhiễu tắt dần qua bộ lọc băng thông cao tần
   */
  private createWoodClick(t: number, freq: number, q: number, gainVal: number, duration: number) {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const bufferSize = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.setValueAtTime(q, t);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainVal, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    noise.start(t);
    noise.stop(t + duration);
  }

  /**
   * Tạo cộng hưởng thân gỗ đặc trưng (hardwood resonant body mode)
   */
  private createWoodTone(t: number, freq: number, gainVal: number, duration: number, type: OscillatorType = 'sine') {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freq * 0.92), t + duration);

    gain.gain.setValueAtTime(gainVal, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(t);
    osc.stop(t + duration);
  }

  playSelect() {
    if (this.muted) return;
    this.runWithRunningContext((ctx) => {
      const t = ctx.currentTime;
      // Chạm tay nhẹ vào quân cờ gỗ (Soft wooden touch)
      this.createWoodClick(t, 1800, 4.5, 0.16, 0.012);
      this.createWoodTone(t, 510, 0.18, 0.035, 'sine');
    });
  }

  playMove() {
    if (this.muted) return;

    // Debounce rapid double-triggers within 60ms
    const now = this.nowMs();
    if (now - this.lastMoveTime < 60) return;
    this.lastMoveTime = now;

    this.playSample('move');
  }

  playCapture() {
    if (this.muted) return;

    // Debounce rapid double-triggers within 80ms
    const now = this.nowMs();
    if (now - this.lastCaptureTime < 80) return;
    this.lastCaptureTime = now;

    this.playSample('capture');
  }

  playCheck() {
    if (this.muted) return;
    this.runWithRunningContext((ctx) => {
      const t = ctx.currentTime;
      [587.33, 880, 1174.66].forEach(freq => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.2, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.45);
      });
    });
  }

  playVictory() {
    if (this.muted) return;
    this.runWithRunningContext((ctx) => {
      [523.25, 659.25, 783.99, 1046.50].forEach((freq, idx) => {
        const t = ctx.currentTime + idx * 0.11;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.25, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.35);
      });
    });
  }

  playDefeat() {
    if (this.muted) return;
    this.runWithRunningContext((ctx) => {
      [587.33, 554.37, 523.25, 493.88].forEach((freq, idx) => {
        const t = ctx.currentTime + idx * 0.14;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.18, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    });
  }

  playDraw() {
    if (this.muted) return;
    this.runWithRunningContext((ctx) => {
      [440, 554.37, 659.25].forEach((freq, idx) => {
        const t = ctx.currentTime + idx * 0.12;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.18, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.3);
      });
    });
  }

  playCountdown() {
    if (this.muted) return;
    this.runWithRunningContext((ctx) => {
      const t = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, t);
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.08);
    });
  }
}
