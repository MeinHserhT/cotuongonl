export class AudioEngine {
  ctx: AudioContext | null = null;
  muted = false;
  moveBuffer: AudioBuffer | null = null;
  captureBuffer: AudioBuffer | null = null;
  loadingMove = false;
  loadingCapture = false;
  moveAudioEl: HTMLAudioElement | null = null;
  captureAudioEl: HTMLAudioElement | null = null;
  private lastMoveTime = 0;
  private lastCaptureTime = 0;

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

  init() {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted')) {
      this.ctx.resume().catch(() => {});
    }
    this.loadAudioBuffers();
  }

  unlock() {
    this.init();
  }

  private loadAudioBuffers() {
    if (!this.ctx || typeof window === 'undefined') return;

    // Load move audio buffer directly from static sound asset
    if (!this.moveBuffer && !this.loadingMove) {
      this.loadingMove = true;
      fetch('/sounds/move.mp3')
        .then(res => res.ok ? res.arrayBuffer() : null)
        .then(arrayBuffer => arrayBuffer ? this.ctx?.decodeAudioData(arrayBuffer) : null)
        .then(decoded => {
          if (decoded) this.moveBuffer = decoded;
        })
        .catch(() => {})
        .finally(() => {
          this.loadingMove = false;
        });
    }

    // Load capture audio buffer directly from static sound asset
    if (!this.captureBuffer && !this.loadingCapture) {
      this.loadingCapture = true;
      fetch('/sounds/capture.mp3')
        .then(res => res.ok ? res.arrayBuffer() : null)
        .then(arrayBuffer => arrayBuffer ? this.ctx?.decodeAudioData(arrayBuffer) : null)
        .then(decoded => {
          if (decoded) this.captureBuffer = decoded;
        })
        .catch(() => {})
        .finally(() => {
          this.loadingCapture = false;
        });
    }
  }

  private runWithRunningContext(fn: (ctx: AudioContext) => void) {
    this.init();
    if (!this.ctx) return;

    if (this.ctx.state === 'running') {
      fn(this.ctx);
      return;
    }

    if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
      this.ctx.resume()
        .then(() => {
          if (!this.muted && this.ctx && this.ctx.state === 'running') {
            fn(this.ctx);
          }
        })
        .catch(() => {});
    }
  }

  private playBufferNow(buffer: AudioBuffer, gainValue: number): boolean {
    if (!this.ctx || this.ctx.state !== 'running') return false;
    try {
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      const gainNode = this.ctx.createGain();
      gainNode.gain.setValueAtTime(gainValue, this.ctx.currentTime);
      source.connect(gainNode);
      gainNode.connect(this.ctx.destination);
      source.start(0);
      return true;
    } catch (e) {
      console.warn('WebAudio buffer playback failed, falling back:', e);
      return false;
    }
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

  private playSynthFallback(kind: 'move' | 'capture') {
    if (this.muted) return;
    this.runWithRunningContext((ctx) => {
      if (kind === 'capture') {
        this.playSynthCapture(ctx);
      } else {
        this.playSynthMove(ctx);
      }
    });
  }

  private playHtmlAudioFallback(kind: 'move' | 'capture') {
    if (this.muted) return;

    const baseEl = kind === 'capture' ? this.captureAudioEl : this.moveAudioEl;
    const src = kind === 'capture' ? '/sounds/capture.mp3' : '/sounds/move.mp3';
    const volume = kind === 'capture' ? 1.0 : 0.95;

    if (baseEl) {
      try {
        const audioEl = baseEl.paused ? baseEl : (baseEl.cloneNode(true) as HTMLAudioElement);
        if (audioEl === baseEl) {
          audioEl.currentTime = 0;
        }
        audioEl.volume = volume;
        const playPromise = audioEl.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            this.playSynthFallback(kind);
          });
        }
        return;
      } catch {
        // Fall through to fresh Audio instance / synth fallback
      }
    }

    if (typeof Audio !== 'undefined') {
      try {
        const directAudio = new Audio(src);
        directAudio.volume = volume;
        const playPromise = directAudio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            this.playSynthFallback(kind);
          });
        }
        return;
      } catch {
        // Fall through to synth fallback
      }
    }

    this.playSynthFallback(kind);
  }

  private playSample(kind: 'move' | 'capture') {
    this.init();

    const gainValue = kind === 'capture' ? 1.0 : 0.95;
    const getBuffer = () => (kind === 'capture' ? this.captureBuffer : this.moveBuffer);

    if (this.ctx) {
      if (this.ctx.state === 'running') {
        const buffer = getBuffer();
        if (buffer && this.playBufferNow(buffer, gainValue)) {
          return;
        }
        this.playHtmlAudioFallback(kind);
        return;
      }

      if (this.ctx.state === 'suspended' || (this.ctx.state as string) === 'interrupted') {
        this.ctx.resume()
          .then(() => {
            if (this.muted) return;
            const buffer = getBuffer();
            if (this.ctx && this.ctx.state === 'running' && buffer && this.playBufferNow(buffer, gainValue)) {
              return;
            }
            this.playHtmlAudioFallback(kind);
          })
          .catch(() => {
            this.playHtmlAudioFallback(kind);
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
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (now - this.lastMoveTime < 60) return;
    this.lastMoveTime = now;

    this.playSample('move');
  }

  playCapture() {
    if (this.muted) return;

    // Debounce rapid double-triggers within 80ms
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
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
