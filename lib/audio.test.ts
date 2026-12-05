import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioEngine } from './audio';

interface StartedBufferRecord {
  when: number | undefined;
  buffer: unknown;
  gainValue: number | null;
}

interface StartedOscillatorRecord {
  type: OscillatorType;
  startFreq: number | null;
  endFreq: number | null;
  peakGain: number | null;
  startTime: number | undefined;
  stopTime: number | undefined;
}

interface MockAudioStats {
  bufferStarts: StartedBufferRecord[];
  oscillatorStarts: number;
  oscillators: StartedOscillatorRecord[];
  resumeCalls: number;
  decodeCalls: number;
  htmlPlayCalls: number;
  htmlPauseCalls: number;
  htmlCloneCalls: number;
  lastHtmlMuted: boolean | null;
  lastHtmlVolume: number | null;
}

function createStats(): MockAudioStats {
  return {
    bufferStarts: [],
    oscillatorStarts: 0,
    oscillators: [],
    resumeCalls: 0,
    decodeCalls: 0,
    htmlPlayCalls: 0,
    htmlPauseCalls: 0,
    htmlCloneCalls: 0,
    lastHtmlMuted: null,
    lastHtmlVolume: null
  };
}

function createMockAudioContext(
  initialState: AudioContextState,
  stats: MockAudioStats,
  opts?: {
    currentTime?: number;
    resumeDelayMs?: number;
    resumeSucceeds?: boolean;
    decodeDelayMs?: number;
    decodedBuffer?: AudioBuffer;
  }
) {
  const resumeSucceeds = opts?.resumeSucceeds ?? true;
  const resumeDelayMs = opts?.resumeDelayMs ?? 0;
  const decodeDelayMs = opts?.decodeDelayMs ?? 0;
  const decodedBuffer = opts?.decodedBuffer ?? ({ length: 11520, duration: 0.261 } as AudioBuffer);

  const ctx = {
    state: initialState,
    currentTime: opts?.currentTime ?? 1.5,
    sampleRate: 44100,
    destination: {},
    resume: () => {
      stats.resumeCalls += 1;
      return new Promise<void>((resolve, reject) => {
        const finish = () => {
          if (!resumeSucceeds) {
            reject(new Error('resume blocked'));
            return;
          }
          ctx.state = 'running';
          resolve();
        };
        if (resumeDelayMs > 0) {
          setTimeout(finish, resumeDelayMs);
        } else {
          queueMicrotask(finish);
        }
      });
    },
    decodeAudioData: (
      buf: ArrayBuffer,
      onSuccess?: (decoded: AudioBuffer) => void,
      onError?: (err: unknown) => void
    ) => {
      stats.decodeCalls += 1;
      // Simulate real browser behavior by zeroing the passed buffer so tests verify .slice(0) isolation.
      new Uint8Array(buf).fill(0);
      return new Promise<AudioBuffer>((resolve, reject) => {
        const finish = () => {
          if (!decodedBuffer) {
            onError?.(new Error('decode failed'));
            reject(new Error('decode failed'));
            return;
          }
          onSuccess?.(decodedBuffer);
          resolve(decodedBuffer);
        };
        if (decodeDelayMs > 0) {
          setTimeout(finish, decodeDelayMs);
        } else {
          queueMicrotask(finish);
        }
      });
    },
    createBuffer: (_channels: number, length: number) => ({
      length,
      getChannelData: () => new Float32Array(length)
    }),
    createBufferSource: () => {
      let connectedGain: { gain: { value: number } } | null = null;
      const src = {
        buffer: null as unknown,
        connect: (target: unknown) => {
          if (target && typeof target === 'object' && 'gain' in target) {
            connectedGain = target as { gain: { value: number } };
          }
        },
        disconnect: () => {},
        start: (when?: number) => {
          stats.bufferStarts.push({
            when,
            buffer: src.buffer,
            gainValue: connectedGain ? connectedGain.gain.value : null
          });
        },
        stop: () => {}
      };
      return src;
    },
    createBiquadFilter: () => ({
      type: 'bandpass',
      frequency: { setValueAtTime: () => {} },
      Q: { setValueAtTime: () => {} },
      connect: () => {}
    }),
    createGain: () => {
      const gainNode = {
        peakGain: null as number | null,
        gain: {
          value: 1,
          setValueAtTime: (val: number) => {
            if (gainNode.peakGain === null) {
              gainNode.peakGain = val;
            }
          },
          exponentialRampToValueAtTime: () => {}
        },
        connect: () => {}
      };
      return gainNode;
    },
    createOscillator: () => {
      const record: StartedOscillatorRecord = {
        type: 'sine',
        startFreq: null,
        endFreq: null,
        peakGain: null,
        startTime: undefined,
        stopTime: undefined
      };
      let connectedGain: { peakGain: number | null } | null = null;
      const osc = {
        get type(): OscillatorType {
          return record.type;
        },
        set type(next: OscillatorType) {
          record.type = next;
        },
        frequency: {
          setValueAtTime: (val: number) => {
            record.startFreq = val;
          },
          exponentialRampToValueAtTime: (val: number) => {
            record.endFreq = val;
          }
        },
        connect: (target: unknown) => {
          if (target && typeof target === 'object' && 'peakGain' in target) {
            connectedGain = target as { peakGain: number | null };
          }
        },
        start: (when?: number) => {
          stats.oscillatorStarts += 1;
          record.startTime = when;
          record.peakGain = connectedGain ? connectedGain.peakGain : null;
          stats.oscillators.push(record);
        },
        stop: (when?: number) => {
          record.stopTime = when;
        }
      };
      return osc;
    }
  };
  return ctx as unknown as AudioContext;
}

function createMockAudioElement(
  stats: MockAudioStats,
  opts?: {
    paused?: boolean;
    muted?: boolean;
    readyState?: number;
    rejectPlay?: boolean;
  }
) {
  const rejectPlay = opts?.rejectPlay ?? false;
  const el: Record<string, unknown> = {
    paused: opts?.paused ?? true,
    muted: opts?.muted ?? false,
    currentTime: 0,
    volume: 1,
    error: null,
    play: () => {
      stats.htmlPlayCalls += 1;
      stats.lastHtmlMuted = Boolean(el.muted);
      stats.lastHtmlVolume = Number(el.volume);
      if (rejectPlay) {
        return Promise.reject(new Error('NotAllowedError'));
      }
      return Promise.resolve();
    },
    pause: () => {
      stats.htmlPauseCalls += 1;
    },
    cloneNode: () => {
      stats.htmlCloneCalls += 1;
      return createMockAudioElement(stats, {
        paused: true,
        readyState: opts?.readyState,
        rejectPlay
      });
    }
  };
  if (opts?.readyState !== undefined) {
    el.readyState = opts.readyState;
  }
  return el as unknown as HTMLAudioElement;
}

test('T1: synchronous playMove and playCapture start immediately at source.start(0) with running ctx and buffers', () => {
  const stats = createStats();
  const engine = new AudioEngine();
  const moveBuf = { length: 11520, duration: 0.261 } as AudioBuffer;
  const captureBuf = { length: 10368, duration: 0.235 } as AudioBuffer;
  engine.ctx = createMockAudioContext('running', stats);
  engine.moveBuffer = moveBuf;
  engine.captureBuffer = captureBuf;

  engine.playMove();
  engine.playCapture();

  assert.equal(stats.bufferStarts.length, 2, 'both move and capture should start synchronously');
  assert.equal(stats.bufferStarts[0].buffer, moveBuf);
  assert.equal(stats.bufferStarts[0].when, 0, 'move buffer must start immediately via source.start(0)');
  assert.equal(stats.bufferStarts[0].gainValue, 0.95);

  assert.equal(stats.bufferStarts[1].buffer, captureBuf);
  assert.equal(stats.bufferStarts[1].when, 0, 'capture buffer must start immediately via source.start(0)');
  assert.equal(stats.bufferStarts[1].gainValue, 1.0);
  assert.equal(stats.htmlPlayCalls, 0);
  assert.equal(stats.oscillatorStarts, 0);
});

test('T2: running ctx with slow decode falls back to synth without stalling on readyState 0 HTMLAudio, while fast decode plays buffer', async () => {
  const origWindow = (globalThis as Record<string, unknown>).window;
  const origFetch = globalThis.fetch;

  const decodedMove = { length: 11520, duration: 0.261 } as AudioBuffer;
  (globalThis as Record<string, unknown>).window = {};
  globalThis.fetch = (async () => {
    const payload = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
    return {
      ok: true,
      arrayBuffer: async () => payload.buffer
    } as Response;
  }) as typeof fetch;

  try {
    // Slow decode (>40ms) with unbuffered HTMLAudio should fall back to crisp synth quickly.
    const slowStats = createStats();
    const slowEngine = new AudioEngine();
    slowEngine.ctx = createMockAudioContext('running', slowStats, {
      decodeDelayMs: 90,
      decodedBuffer: decodedMove
    });
    slowEngine.moveAudioEl = createMockAudioElement(slowStats, { paused: true, readyState: 0 });
    slowEngine.prefetchAssets();
    await new Promise((r) => setTimeout(r, 15));

    slowEngine.playMove();
    await new Promise((r) => setTimeout(r, 60));

    assert.equal(slowStats.htmlPlayCalls, 0, 'must not stall on readyState 0 HTMLAudio');
    assert.equal(slowStats.oscillatorStarts, 1, 'slow decode should play crisp synth fallback');

    // Wait for slow decode to finish so we also confirm zero double-play afterward.
    await new Promise((r) => setTimeout(r, 60));
    assert.equal(
      slowStats.bufferStarts.filter((s) => s.buffer === decodedMove).length,
      0,
      'late decode must not double-play after synth fallback fired'
    );

    // Fast decode (<40ms) with unbuffered HTMLAudio should play decoded buffer directly.
    const fastStats = createStats();
    const fastEngine = new AudioEngine();
    fastEngine.ctx = createMockAudioContext('running', fastStats, {
      decodeDelayMs: 5,
      decodedBuffer: decodedMove
    });
    fastEngine.moveAudioEl = createMockAudioElement(fastStats, { paused: true, readyState: 0 });
    fastEngine.prefetchAssets();
    await new Promise((r) => setTimeout(r, 15));

    fastEngine.playMove();
    await new Promise((r) => setTimeout(r, 30));

    const fastMoveStarts = fastStats.bufferStarts.filter((s) => s.buffer === decodedMove);
    assert.equal(fastMoveStarts.length, 1, 'fast decode should play decoded move buffer');
    assert.equal(fastMoveStarts[0].when, 0);
    assert.equal(fastStats.oscillatorStarts, 0);
  } finally {
    if (origWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = origWindow;
    }
    globalThis.fetch = origFetch;
  }
});

test('T3: running ctx with missing buffer uses buffered HTMLAudio (unmuted, cloning when busy) and falls back to synth on reject', async () => {
  const stats = createStats();
  const engine = new AudioEngine();
  engine.ctx = createMockAudioContext('running', stats);
  engine.moveBuffer = null;
  engine.captureBuffer = null;
  engine.moveAudioEl = createMockAudioElement(stats, { paused: true, muted: true, readyState: 4, rejectPlay: true });
  engine.captureAudioEl = createMockAudioElement(stats, { paused: true, muted: true, readyState: 4, rejectPlay: true });

  engine.playMove();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(stats.htmlPlayCalls, 1);
  assert.equal(stats.lastHtmlMuted, false, 'HTMLAudio must be unmuted before play()');
  assert.equal(stats.lastHtmlVolume, 0.95);
  assert.equal(stats.oscillatorStarts, 1, 'synth move tone should fire when HTMLAudio rejects');

  engine.playCapture();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(stats.htmlPlayCalls, 2);
  assert.equal(stats.lastHtmlMuted, false);
  assert.equal(stats.lastHtmlVolume, 1.0);
  assert.equal(stats.oscillatorStarts, 2, 'synth capture tone should fire when HTMLAudio rejects');

  // Cloning path when HTMLAudio is currently playing (paused === false).
  const stats2 = createStats();
  const engine2 = new AudioEngine();
  engine2.ctx = createMockAudioContext('running', stats2);
  engine2.moveBuffer = null;
  engine2.moveAudioEl = createMockAudioElement(stats2, {
    paused: false,
    readyState: 4,
    rejectPlay: false
  });

  engine2.playMove();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(stats2.htmlCloneCalls, 1, 'should clone non-paused audio element to avoid AbortError');
  assert.equal(stats2.htmlPlayCalls, 1, 'cloned audio element should play');
  assert.equal(stats2.oscillatorStarts, 0);
});

test('T4: suspended ctx plays buffered HTMLAudio synchronously in gesture without double-playing after ctx.resume()', async () => {
  const stats = createStats();
  const engine = new AudioEngine();
  const moveBuf = { length: 11520, duration: 0.261 } as AudioBuffer;
  engine.ctx = createMockAudioContext('suspended', stats, {
    resumeDelayMs: 25,
    resumeSucceeds: true
  });
  engine.moveBuffer = moveBuf;
  engine.moveAudioEl = createMockAudioElement(stats, {
    paused: true,
    muted: true,
    readyState: 4,
    rejectPlay: false
  });

  engine.playMove();
  assert.equal(stats.htmlPlayCalls, 1, 'HTMLAudio.play() must fire synchronously inside gesture');
  assert.equal(stats.lastHtmlMuted, false, 'HTMLAudio must force muted=false');
  assert.equal(stats.lastHtmlVolume, 0.95);

  // Wait for ctx.resume() to resolve; must NOT double-play Web Audio buffer.
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(engine.ctx.state, 'running', 'ctx should still wake up for subsequent moves');
  assert.equal(
    stats.bufferStarts.filter((s) => s.buffer === moveBuf).length,
    0,
    'must not double-play Web Audio buffer after HTMLAudio succeeded'
  );
  assert.equal(stats.oscillatorStarts, 0);
});

test('T5: suspended ctx with rejected HTMLAudio plays decoded buffer once ctx.resume() completes', async () => {
  const stats = createStats();
  const engine = new AudioEngine();
  const moveBuf = { length: 11520, duration: 0.261 } as AudioBuffer;
  const captureBuf = { length: 10368, duration: 0.235 } as AudioBuffer;
  engine.ctx = createMockAudioContext('suspended', stats, {
    resumeDelayMs: 110,
    resumeSucceeds: true
  });
  engine.moveBuffer = moveBuf;
  engine.captureBuffer = captureBuf;
  engine.moveAudioEl = createMockAudioElement(stats, {
    paused: true,
    readyState: 4,
    rejectPlay: true
  });

  engine.playMove();
  await new Promise((r) => setTimeout(r, 170));

  const moveStarts = stats.bufferStarts.filter((s) => s.buffer === moveBuf);
  assert.equal(stats.resumeCalls >= 1, true, 'should call ctx.resume()');
  assert.equal(moveStarts.length, 1, 'rejected HTMLAudio must fall back to resumed Web Audio playback');
  assert.equal(moveStarts[0].when, 0);

  // Subsequent AI/player capture now runs directly on running ctx.
  engine.playCapture();
  const captureStarts = stats.bufferStarts.filter((s) => s.buffer === captureBuf);
  assert.equal(captureStarts.length, 1);
  assert.equal(captureStarts[0].when, 0);
});

test('T6: prefetchAssets caches raw bytes and slices a copy so re-decoding after closed AudioContext needs no refetch', async () => {
  const origWindow = (globalThis as Record<string, unknown>).window;
  const origFetch = globalThis.fetch;
  const stats = createStats();
  let fetchMoveCount = 0;
  let fetchCaptureCount = 0;
  let createdCtxCount = 0;
  const decodedMove = { length: 11520, duration: 0.261 } as AudioBuffer;

  const mockWindow = {
    AudioContext: function MockAudioContextCtor() {
      createdCtxCount += 1;
      return createMockAudioContext('running', stats, { decodedBuffer: decodedMove });
    }
  };

  (globalThis as Record<string, unknown>).window = mockWindow;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const url = String(input);
    if (url.includes('move.mp3')) fetchMoveCount += 1;
    if (url.includes('capture.mp3')) fetchCaptureCount += 1;
    const payload = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
    return {
      ok: true,
      arrayBuffer: async () => payload.buffer
    } as Response;
  }) as typeof fetch;

  try {
    const engine = new AudioEngine();
    engine.prefetchAssets();
    assert.equal(engine.ctx, null, 'prefetchAssets must NOT create AudioContext before user gesture');
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(fetchMoveCount, 1);
    assert.equal(fetchCaptureCount, 1);

    await engine.unlock();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(createdCtxCount, 1);
    assert.equal(engine.moveBuffer, decodedMove);
    assert.equal(fetchMoveCount, 1, 'should decode move.mp3 from prefetched RAM cache');

    (engine.ctx as unknown as { state: AudioContextState }).state = 'closed';
    await engine.init();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(createdCtxCount, 2);
    assert.equal(engine.moveBuffer, decodedMove, 'should re-decode cleanly using sliced ArrayBuffer copy');
    assert.equal(fetchMoveCount, 1, 'should reuse cached rawMoveBytes without refetching');
    assert.equal(fetchCaptureCount, 1, 'should reuse cached rawCaptureBytes without refetching');
  } finally {
    if (origWindow === undefined) {
      delete (globalThis as Record<string, unknown>).window;
    } else {
      (globalThis as Record<string, unknown>).window = origWindow;
    }
    globalThis.fetch = origFetch;
  }
});

test('T7: debounce prevents rapid double-triggers within 60ms/80ms while permitting subsequent turns', async () => {
  const stats = createStats();
  const engine = new AudioEngine();
  const moveBuf = { length: 11520 } as AudioBuffer;
  const captureBuf = { length: 10368 } as AudioBuffer;
  engine.ctx = createMockAudioContext('running', stats);
  engine.moveBuffer = moveBuf;
  engine.captureBuffer = captureBuf;

  engine.playMove();
  engine.playMove();
  assert.equal(stats.bufferStarts.filter((s) => s.buffer === moveBuf).length, 1);

  engine.playCapture();
  engine.playCapture();
  assert.equal(stats.bufferStarts.filter((s) => s.buffer === captureBuf).length, 1);

  await new Promise((r) => setTimeout(r, 95));

  engine.playMove();
  engine.playCapture();
  assert.equal(stats.bufferStarts.filter((s) => s.buffer === moveBuf).length, 2);
  assert.equal(stats.bufferStarts.filter((s) => s.buffer === captureBuf).length, 2);
});

test('T8: unlock() is a no-op when ctx is already running and never touches HTMLAudioElement', async () => {
  const stats = createStats();
  const engine = new AudioEngine();
  engine.ctx = createMockAudioContext('running', stats);
  engine.moveAudioEl = createMockAudioElement(stats, { paused: true, readyState: 4 });
  engine.captureAudioEl = createMockAudioElement(stats, { paused: true, readyState: 4 });

  await engine.unlock();
  assert.equal(stats.bufferStarts.length, 0, 'running ctx must not trigger silent unlock buffer');
  assert.equal(stats.htmlPlayCalls, 0, 'unlock must never touch HTMLAudioElement');
  assert.equal(stats.htmlPauseCalls, 0);

  // Suspended ctx plays 1-sample silent wake buffer once without touching HTMLAudioElement.
  const suspendedStats = createStats();
  const suspendedEngine = new AudioEngine();
  suspendedEngine.ctx = createMockAudioContext('suspended', suspendedStats);
  suspendedEngine.moveAudioEl = createMockAudioElement(suspendedStats, { paused: true, readyState: 4 });
  suspendedEngine.captureAudioEl = createMockAudioElement(suspendedStats, { paused: true, readyState: 4 });

  await suspendedEngine.unlock();
  assert.equal(suspendedStats.resumeCalls, 1);
  assert.equal(suspendedStats.bufferStarts.length, 1, 'suspended ctx should play 1-sample wake buffer');
  assert.equal((suspendedStats.bufferStarts[0].buffer as { length: number }).length, 1);
  assert.equal(suspendedStats.htmlPlayCalls, 0, 'unlock must never call play() on HTMLAudioElement');
});

test('T9: setMuted(true) pauses playing HTMLAudioElement and silences all playback methods', async () => {
  const stats = createStats();
  const engine = new AudioEngine();
  engine.ctx = createMockAudioContext('running', stats);
  engine.moveBuffer = { length: 11520 } as AudioBuffer;
  engine.captureBuffer = { length: 10368 } as AudioBuffer;
  engine.moveAudioEl = createMockAudioElement(stats, { paused: false, readyState: 4 });
  engine.captureAudioEl = createMockAudioElement(stats, { paused: false, readyState: 4 });

  engine.setMuted(true);
  assert.equal(stats.htmlPauseCalls, 2, 'setMuted(true) should pause playing HTMLAudioElements');

  engine.playSelect();
  engine.playMove();
  engine.playCapture();
  engine.playCheck();
  await new Promise((r) => setTimeout(r, 20));

  assert.equal(stats.bufferStarts.length, 0);
  assert.equal(stats.oscillatorStarts, 0);
  assert.equal(stats.htmlPlayCalls, 0);
});

test('T10: suspended ctx recovers via fresh Audio instance when cached HTMLAudioElement has a post-playback MediaError', async () => {
  const origAudio = globalThis.Audio;
  const stats = createStats();
  let constructedCount = 0;

  (globalThis as unknown as { Audio: unknown }).Audio = function MockAudioCtor() {
    constructedCount += 1;
    return createMockAudioElement(stats, { paused: true, readyState: 4, rejectPlay: false });
  };

  try {
    const engine = new AudioEngine();
    engine.ctx = createMockAudioContext('suspended', stats, { resumeSucceeds: false });
    const erroredEl = createMockAudioElement(stats, { paused: true, readyState: 2 });
    (erroredEl as unknown as { error: { code: number } }).error = { code: 3 };
    engine.moveAudioEl = erroredEl;

    engine.playMove();
    await new Promise((r) => setTimeout(r, 20));

    assert.equal(constructedCount, 1, 'should instantiate a fresh Audio element to recover from MediaError');
    assert.equal(stats.htmlPlayCalls, 1, 'fresh Audio element should play synchronously');
  } finally {
    if (origAudio === undefined) {
      delete (globalThis as unknown as { Audio?: unknown }).Audio;
    } else {
      globalThis.Audio = origAudio;
    }
  }
});

test('T11: playReaction synthesizes taunt and beg cues, debounces within 150ms, and respects muted state', async () => {
  const stats = createStats();
  const engine = new AudioEngine();
  engine.ctx = createMockAudioContext('running', stats, { currentTime: 2.0 });

  engine.playReaction('taunt');
  assert.equal(stats.oscillators.length, 2, 'taunt should synthesize a 2-note rising double-pop chime');
  assert.equal(stats.oscillators[0].type, 'triangle');
  assert.equal(stats.oscillators[0].peakGain, 0.14);
  assert.ok(
    (stats.oscillators[0].endFreq ?? 0) > (stats.oscillators[0].startFreq ?? 0),
    'taunt note 1 should rise in pitch'
  );
  assert.ok(
    (stats.oscillators[1].startFreq ?? 0) > (stats.oscillators[0].startFreq ?? 0),
    'taunt note 2 should rise above note 1'
  );
  assert.ok(
    Math.abs(((stats.oscillators[1].stopTime ?? 0) - 2.0) - 0.12) < 0.02,
    'taunt cue duration should be around 120ms'
  );

  // Immediate follow-up within 150ms should be debounced.
  engine.playReaction('beg');
  assert.equal(stats.oscillators.length, 2, 'playReaction must debounce within 150ms');

  await new Promise((r) => setTimeout(r, 170));

  engine.playReaction('beg');
  assert.equal(stats.oscillators.length, 4, 'beg should synthesize a 2-note descending soft chime after debounce');
  const begNote1 = stats.oscillators[2];
  const begNote2 = stats.oscillators[3];
  assert.equal(begNote1.type, 'sine');
  assert.equal(begNote1.peakGain, 0.13);
  assert.ok(
    (begNote1.endFreq ?? 0) < (begNote1.startFreq ?? 0),
    'beg note 1 should descend softly'
  );
  assert.ok(
    (begNote2.startFreq ?? 0) < (begNote1.startFreq ?? 0),
    'beg note 2 should descend below note 1'
  );
  assert.ok(
    Math.abs(((begNote2.stopTime ?? 0) - 2.0) - 0.14) < 0.02,
    'beg cue duration should be around 140ms'
  );

  // Muted engine stays completely silent.
  await new Promise((r) => setTimeout(r, 170));
  engine.setMuted(true);
  engine.playReaction('taunt');
  engine.playReaction('beg');
  assert.equal(stats.oscillators.length, 4, 'muted engine must not play reaction sounds');
});
