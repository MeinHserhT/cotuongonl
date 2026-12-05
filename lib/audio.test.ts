import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioEngine } from './audio';

interface StartedBufferRecord {
  when: number | undefined;
  buffer: unknown;
  stopped: boolean;
  disconnected: boolean;
}

interface MockAudioStats {
  bufferStarts: StartedBufferRecord[];
  oscillatorStarts: number;
  resumeCalls: number;
  decodeCalls: number;
  htmlPlayCalls: number;
  htmlPauseCalls: number;
  htmlCloneCalls: number;
}

function createStats(): MockAudioStats {
  return {
    bufferStarts: [],
    oscillatorStarts: 0,
    resumeCalls: 0,
    decodeCalls: 0,
    htmlPlayCalls: 0,
    htmlPauseCalls: 0,
    htmlCloneCalls: 0
  };
}

function createMockAudioContext(
  initialState: AudioContextState,
  stats: MockAudioStats,
  opts?: {
    currentTime?: number;
    resumeDelayMs?: number;
    resumeSucceeds?: boolean;
    decodedBuffer?: AudioBuffer;
  }
) {
  const resumeSucceeds = opts?.resumeSucceeds ?? true;
  const resumeDelayMs = opts?.resumeDelayMs ?? 0;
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
      if (onSuccess) {
        queueMicrotask(() => onSuccess(decodedBuffer));
        return Promise.resolve(decodedBuffer);
      }
      if (onError && !decodedBuffer) {
        queueMicrotask(() => onError(new Error('decode failed')));
      }
      return Promise.resolve(decodedBuffer);
    },
    createBuffer: (_channels: number, length: number) => ({
      length,
      getChannelData: () => new Float32Array(length)
    }),
    createBufferSource: () => {
      const record: StartedBufferRecord = {
        when: undefined,
        buffer: null,
        stopped: false,
        disconnected: false
      };
      const src = {
        buffer: null as unknown,
        onended: null as (() => void) | null,
        connect: () => {},
        disconnect: () => {
          record.disconnected = true;
        },
        start: (when?: number) => {
          record.when = when;
          record.buffer = src.buffer;
          stats.bufferStarts.push(record);
        },
        stop: () => {
          record.stopped = true;
        }
      };
      return src;
    },
    createBiquadFilter: () => ({
      type: 'bandpass',
      frequency: { setValueAtTime: () => {} },
      Q: { setValueAtTime: () => {} },
      connect: () => {}
    }),
    createGain: () => ({
      gain: {
        setValueAtTime: () => {},
        exponentialRampToValueAtTime: () => {}
      },
      connect: () => {}
    }),
    createOscillator: () => ({
      type: 'sine',
      frequency: {
        setValueAtTime: () => {},
        exponentialRampToValueAtTime: () => {}
      },
      connect: () => {},
      start: () => {
        stats.oscillatorStarts += 1;
      },
      stop: () => {}
    })
  };
  return ctx as unknown as AudioContext;
}

function createMockAudioElement(
  stats: MockAudioStats,
  opts?: {
    paused?: boolean;
    readyState?: number;
    rejectPlay?: boolean;
  }
) {
  const rejectPlay = opts?.rejectPlay ?? false;
  const el: Record<string, unknown> = {
    paused: opts?.paused ?? true,
    muted: false,
    currentTime: 0,
    volume: 1,
    error: null,
    play: () => {
      stats.htmlPlayCalls += 1;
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

test('T1: scheduleMoveImpact schedules Web Audio at exact ctx.currentTime + delay without double-playing on landing', () => {
  const stats = createStats();
  const engine = new AudioEngine();
  const moveBuf = { length: 11520, duration: 0.261 } as AudioBuffer;
  const captureBuf = { length: 10368, duration: 0.235 } as AudioBuffer;
  engine.ctx = createMockAudioContext('running', stats, { currentTime: 2.0 });
  engine.moveBuffer = moveBuf;
  engine.captureBuffer = captureBuf;

  const moveHandle = engine.scheduleMoveImpact('move', 200);
  const moveStarts = stats.bufferStarts.filter((s) => s.buffer === moveBuf);
  assert.equal(moveStarts.length, 1, 'move buffer should be scheduled synchronously inside gesture');
  assert.ok(
    moveStarts[0].when !== undefined && Math.abs(moveStarts[0].when - 2.2) < 0.02,
    `expected scheduled start near 2.2s, got ${moveStarts[0].when}`
  );
  assert.equal(moveHandle.isSettled(), true);

  // Landing callback should not trigger a duplicate move sound.
  moveHandle.flushOnLanding();
  assert.equal(
    stats.bufferStarts.filter((s) => s.buffer === moveBuf).length,
    1,
    'flushOnLanding must not double-play a scheduled move sound'
  );

  const captureHandle = engine.scheduleMoveImpact('capture', 250);
  const captureStarts = stats.bufferStarts.filter((s) => s.buffer === captureBuf);
  assert.equal(captureStarts.length, 1, 'capture buffer should be scheduled synchronously');
  assert.ok(
    captureStarts[0].when !== undefined && Math.abs(captureStarts[0].when - 2.25) < 0.02,
    `expected capture scheduled near 2.25s, got ${captureStarts[0].when}`
  );
  captureHandle.flushOnLanding();
  assert.equal(stats.bufferStarts.filter((s) => s.buffer === captureBuf).length, 1);
});

test('T2: cancel() and setMuted(true) stop a scheduled move sound before landing', () => {
  const stats = createStats();
  const engine = new AudioEngine();
  const moveBuf = { length: 11520, duration: 0.261 } as AudioBuffer;
  engine.ctx = createMockAudioContext('running', stats, { currentTime: 1.0 });
  engine.moveBuffer = moveBuf;

  const handle1 = engine.scheduleMoveImpact('move', 250);
  const firstRecord = stats.bufferStarts.find((s) => s.buffer === moveBuf);
  assert.ok(firstRecord, 'first move should be scheduled');
  handle1.cancel();
  assert.equal(firstRecord.stopped, true, 'cancel() must stop scheduled AudioBufferSourceNode');
  assert.equal(firstRecord.disconnected, true, 'cancel() must disconnect scheduled source');

  // Schedule a second move and mute mid-flight.
  engine.scheduleMoveImpact('move', 250);
  const secondRecord = stats.bufferStarts.filter((s) => s.buffer === moveBuf)[1];
  assert.ok(secondRecord, 'second move should be scheduled');
  engine.setMuted(true);
  assert.equal(secondRecord.stopped, true, 'setMuted(true) must cancel active scheduled sound');
});

test('T3: slow gesture-blessed ctx.resume() (>60ms) still plays moveBuffer even when HTMLAudio rejects', async () => {
  const stats = createStats();
  const engine = new AudioEngine();
  const moveBuf = { length: 11520, duration: 0.261 } as AudioBuffer;
  engine.ctx = createMockAudioContext('suspended', stats, {
    currentTime: 0.5,
    resumeDelayMs: 140,
    resumeSucceeds: true
  });
  engine.moveBuffer = moveBuf;
  engine.moveAudioEl = createMockAudioElement(stats, {
    paused: true,
    readyState: 4,
    rejectPlay: true
  });

  // Player clicks move with 80ms animation while AudioContext resume takes 140ms.
  const handle = engine.scheduleMoveImpact('move', 80);
  await new Promise((r) => setTimeout(r, 90));
  handle.flushOnLanding();

  // Wait for the slow resume (140ms) to finish.
  await new Promise((r) => setTimeout(r, 110));

  const realMoveStarts = stats.bufferStarts.filter((s) => s.buffer === moveBuf);
  assert.equal(
    realMoveStarts.length,
    1,
    'gesture-blessed resume should play moveBuffer once hardware wakes instead of going silent'
  );
});

test('T4: AI/non-gesture playMove() with slow ctx.resume() (>60ms) + rejected HTMLAudio still plays after resume', async () => {
  const stats = createStats();
  const engine = new AudioEngine();
  const moveBuf = { length: 11520, duration: 0.261 } as AudioBuffer;
  engine.ctx = createMockAudioContext('suspended', stats, {
    resumeDelayMs: 110,
    resumeSucceeds: true
  });
  engine.moveBuffer = moveBuf;
  engine.moveAudioEl = createMockAudioElement(stats, {
    paused: true,
    readyState: 4,
    rejectPlay: true
  });

  engine.playMove();
  await new Promise((r) => setTimeout(r, 180));

  const realMoveStarts = stats.bufferStarts.filter((s) => s.buffer === moveBuf);
  assert.equal(stats.resumeCalls >= 1, true, 'should attempt ctx.resume()');
  assert.equal(
    realMoveStarts.length,
    1,
    'rejected HTMLAudio fallback must not mark playback settled before resume resolves'
  );
});

test('T5: cold-load decode race falls back immediately to synth instead of stalling on readyState 0 HTMLAudio', async () => {
  const stats = createStats();
  const engine = new AudioEngine();
  engine.ctx = createMockAudioContext('running', stats);
  engine.moveBuffer = null;
  engine.moveAudioEl = createMockAudioElement(stats, {
    paused: true,
    readyState: 0,
    rejectPlay: false
  });

  // Unlock runs inside scheduleMoveImpact; simulate readyState 0 element not buffered yet.
  const handle = engine.scheduleMoveImpact('move', 40);
  const playsAfterUnlock = stats.htmlPlayCalls;
  handle.flushOnLanding();
  await new Promise((r) => setTimeout(r, 20));

  assert.equal(
    stats.htmlPlayCalls,
    playsAfterUnlock,
    'should not stall on readyState 0 HTMLAudioElement at landing when Web Audio ctx is running'
  );
  assert.equal(stats.oscillatorStarts, 1, 'should immediately play crisp Web Audio wood synth tone');
});

test('T6: playMove/playCapture fall back to synth when HTMLAudio rejects, and clone HTMLAudio when already playing', async () => {
  const stats = createStats();
  const engine = new AudioEngine();
  engine.ctx = createMockAudioContext('running', stats);
  engine.moveBuffer = null;
  engine.captureBuffer = null;
  engine.moveAudioEl = createMockAudioElement(stats, { paused: true, rejectPlay: true });
  engine.captureAudioEl = createMockAudioElement(stats, { paused: true, rejectPlay: true });

  engine.playMove();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(stats.htmlPlayCalls, 1);
  assert.equal(stats.oscillatorStarts, 1, 'synth move tone should fire when HTMLAudio rejects');

  engine.playCapture();
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(stats.htmlPlayCalls, 2);
  assert.equal(stats.oscillatorStarts, 2, 'synth capture tone should fire when HTMLAudio rejects');

  // Cloning path when previous HTMLAudio is still playing (paused === false).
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
});

test('T7: prefetchAssets caches raw bytes and slices a copy so re-decoding after closed AudioContext needs no refetch', async () => {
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

    // First user gesture decodes from cached RAM bytes without refetching.
    await engine.unlock();
    await new Promise((r) => setTimeout(r, 20));
    assert.equal(createdCtxCount, 1);
    assert.equal(engine.moveBuffer, decodedMove);
    assert.equal(fetchMoveCount, 1, 'should decode move.mp3 from prefetched RAM cache');

    // Simulate AudioContext closing; re-init should slice cached bytes again with zero new fetches.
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

test('T8: unlock() primes paused HTMLAudioElement safely without interrupting active playback', async () => {
  const stats = createStats();
  const engine = new AudioEngine();
  engine.ctx = createMockAudioContext('running', stats);
  const moveEl = createMockAudioElement(stats, { paused: true, readyState: 4 });
  const captureEl = createMockAudioElement(stats, { paused: false, readyState: 4 });
  engine.moveAudioEl = moveEl;
  engine.captureAudioEl = captureEl;

  await engine.unlock();
  await new Promise((r) => setTimeout(r, 20));

  assert.equal(stats.htmlPlayCalls, 1, 'only paused element should be primed');
  assert.equal(stats.htmlPauseCalls, 1, 'primed element should immediately pause');
  assert.equal(moveEl.muted, false, 'primed element must restore muted=false');
  assert.equal(moveEl.volume, 1, 'primed element must restore volume=1');
});

test('T9: muted AudioEngine plays nothing across all playback methods including scheduleMoveImpact', async () => {
  const stats = createStats();
  const engine = new AudioEngine();
  engine.setMuted(true);
  engine.ctx = createMockAudioContext('running', stats);
  engine.moveBuffer = { length: 11520 } as AudioBuffer;
  engine.captureBuffer = { length: 10368 } as AudioBuffer;
  engine.moveAudioEl = createMockAudioElement(stats, { paused: true, readyState: 4 });

  const handle = engine.scheduleMoveImpact('move', 150);
  handle.flushOnLanding();
  engine.playSelect();
  engine.playMove();
  engine.playCapture();
  engine.playCheck();
  await new Promise((r) => setTimeout(r, 20));

  assert.equal(stats.bufferStarts.length, 0);
  assert.equal(stats.oscillatorStarts, 0);
  assert.equal(stats.htmlPlayCalls, 0);
});
