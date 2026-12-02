import test from 'node:test';
import assert from 'node:assert/strict';
import { AudioEngine } from '../lib/audio';
import { PIECES } from '../lib/xiangqi-types';

interface MockAudioStats {
  bufferSourceStarts: number;
  oscillatorStarts: number;
  resumeCalls: number;
  htmlPlayCalls: number;
  htmlCloneCalls: number;
}

function createMockAudioContext(
  initialState: AudioContextState,
  stats: MockAudioStats,
  opts?: { resumeSucceeds?: boolean }
) {
  const resumeSucceeds = opts?.resumeSucceeds ?? true;
  const ctx = {
    state: initialState,
    currentTime: 0,
    sampleRate: 44100,
    destination: {},
    resume: async () => {
      stats.resumeCalls += 1;
      if (!resumeSucceeds) {
        throw new Error('resume blocked');
      }
      ctx.state = 'running';
    },
    createBuffer: (_channels: number, length: number) => ({
      getChannelData: () => new Float32Array(length)
    }),
    createBufferSource: () => ({
      buffer: null as unknown,
      connect: () => {},
      start: () => {
        stats.bufferSourceStarts += 1;
      },
      stop: () => {}
    }),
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
  opts?: { paused?: boolean; rejectPlay?: boolean }
) {
  const paused = opts?.paused ?? true;
  const rejectPlay = opts?.rejectPlay ?? false;
  const el = {
    paused,
    currentTime: 0,
    volume: 1,
    play: () => {
      stats.htmlPlayCalls += 1;
      if (rejectPlay) {
        return Promise.reject(new Error('NotAllowedError'));
      }
      return Promise.resolve();
    },
    cloneNode: () => {
      stats.htmlCloneCalls += 1;
      return createMockAudioElement(stats, { paused: true, rejectPlay });
    }
  };
  return el as unknown as HTMLAudioElement;
}

test('T1: Jieqi unflipped pieces r_u and b_u have empty display nameCn (no "Ẩn" text)', () => {
  assert.equal(PIECES.r_u.nameCn, '');
  assert.equal(PIECES.b_u.nameCn, '');
});

test('T2: AudioEngine awaits suspended AudioContext.resume() and plays move & capture buffers', async () => {
  const stats: MockAudioStats = {
    bufferSourceStarts: 0,
    oscillatorStarts: 0,
    resumeCalls: 0,
    htmlPlayCalls: 0,
    htmlCloneCalls: 0
  };
  const engine = new AudioEngine();
  engine.ctx = createMockAudioContext('suspended', stats);
  engine.moveBuffer = {} as AudioBuffer;
  engine.captureBuffer = {} as AudioBuffer;

  engine.playMove();
  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.equal(stats.resumeCalls >= 1, true, 'should resume suspended AudioContext');
  assert.equal(stats.bufferSourceStarts, 1, 'move buffer should play after resume resolves');

  // Simulate another suspension before capture
  (engine.ctx as unknown as { state: AudioContextState }).state = 'suspended';
  engine.playCapture();
  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.equal(stats.bufferSourceStarts, 2, 'capture buffer should play after resume resolves');
});

test('T3: AudioEngine falls back to synthesized wood sound when buffer is missing and HTMLAudio.play() rejects', async () => {
  const stats: MockAudioStats = {
    bufferSourceStarts: 0,
    oscillatorStarts: 0,
    resumeCalls: 0,
    htmlPlayCalls: 0,
    htmlCloneCalls: 0
  };
  const engine = new AudioEngine();
  engine.ctx = createMockAudioContext('running', stats);
  engine.moveBuffer = null;
  engine.captureBuffer = null;
  engine.moveAudioEl = createMockAudioElement(stats, { paused: true, rejectPlay: true });
  engine.captureAudioEl = createMockAudioElement(stats, { paused: true, rejectPlay: true });

  engine.playMove();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(stats.htmlPlayCalls, 1);
  assert.equal(stats.bufferSourceStarts, 1, 'synth move click should fire when HTMLAudio rejects');
  assert.equal(stats.oscillatorStarts, 1, 'synth move wood tone should fire when HTMLAudio rejects');

  engine.playCapture();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(stats.htmlPlayCalls, 2);
  assert.equal(stats.bufferSourceStarts, 3, 'synth capture double click should fire when HTMLAudio rejects');
  assert.equal(stats.oscillatorStarts, 2, 'synth capture wood tone should fire when HTMLAudio rejects');
});

test('T4: HTMLAudio fallback clones element when previous audio is still playing (paused === false)', async () => {
  const stats: MockAudioStats = {
    bufferSourceStarts: 0,
    oscillatorStarts: 0,
    resumeCalls: 0,
    htmlPlayCalls: 0,
    htmlCloneCalls: 0
  };
  const engine = new AudioEngine();
  engine.ctx = createMockAudioContext('running', stats);
  engine.moveBuffer = null;
  engine.moveAudioEl = createMockAudioElement(stats, { paused: false, rejectPlay: false });

  engine.playMove();
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.equal(stats.htmlCloneCalls, 1, 'should clone non-paused audio element to avoid AbortError');
  assert.equal(stats.htmlPlayCalls, 1, 'cloned audio element should play');
});

test('T5: Muted AudioEngine plays nothing', async () => {
  const stats: MockAudioStats = {
    bufferSourceStarts: 0,
    oscillatorStarts: 0,
    resumeCalls: 0,
    htmlPlayCalls: 0,
    htmlCloneCalls: 0
  };
  const engine = new AudioEngine();
  engine.muted = true;
  engine.ctx = createMockAudioContext('running', stats);
  engine.moveBuffer = {} as AudioBuffer;
  engine.captureBuffer = {} as AudioBuffer;

  engine.playSelect();
  engine.playMove();
  engine.playCapture();
  engine.playCheck();
  await new Promise((resolve) => setTimeout(resolve, 10));

  assert.equal(stats.bufferSourceStarts, 0);
  assert.equal(stats.oscillatorStarts, 0);
  assert.equal(stats.htmlPlayCalls, 0);
});
