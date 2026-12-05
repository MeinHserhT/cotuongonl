import test from 'node:test';
import assert from 'node:assert/strict';
import { GAME_REACTIONS } from '../lib/game-reactions';
import {
  DEFAULT_PLAYER_ELO,
  MAX_CHAT_TEXT_LENGTH,
  MAX_ID_TOKEN_LENGTH,
  MAX_PLAYER_ELO,
  MAX_PLAYER_NAME_LENGTH,
  MAX_PLAYER_TOKEN_LENGTH,
  MAX_ROOM_CODE_LENGTH,
  MIN_PLAYER_ELO,
  REACTION_COOLDOWN_MS,
  REMOTE_IP_HEADER,
  RateLimiter,
  clampElo,
  cryptoRandomBool,
  generateChatId,
  generatePlayerId,
  generateRoomCodeCandidate,
  generateSecureToken,
  isAllowedOrigin,
  isValidClientId,
  normalizeRemoteIp,
  resolveClientIpFromHeaders,
  resolveClientIpFromNodeRequest,
  safeSend,
  validateClientMessage
} from './security';

function withEnv(vars: Record<string, string | undefined>, fn: () => void): void {
  const previous = new Map<string, string | undefined>();
  for (const [key, value] of Object.entries(vars)) {
    previous.set(key, process.env[key]);
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
  try {
    fn();
  } finally {
    for (const [key, value] of previous.entries()) {
      if (value === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = value;
      }
    }
  }
}

test('isAllowedOrigin enforces host, proxy, configured allowlists, and dev-only loopback', () => {
  withEnv({ TRUST_PROXY: undefined, APP_URL: undefined, ALLOWED_ORIGINS: undefined }, () => {
    // Exact host matches across http/https, default ports, case, and IPv6.
    assert.equal(isAllowedOrigin('https://cotuong.example.com', 'cotuong.example.com', { isDev: false }), true);
    assert.equal(isAllowedOrigin('https://COTUONG.example.com:443', 'cotuong.example.com', { isDev: false }), true);
    assert.equal(isAllowedOrigin('http://cotuong.example.com:3000', 'cotuong.example.com:3000', { isDev: false }), true);
    assert.equal(isAllowedOrigin('http://[::1]:3000', '[::1]:3000', { isDev: false }), true);
    assert.equal(isAllowedOrigin('https://evil.example.com', 'cotuong.example.com', { isDev: false }), false);

    // Configured appUrl and comma-separated allowedOrigins.
    assert.equal(
      isAllowedOrigin('https://app.xiangqi.vn', 'api.xiangqi.vn', {
        isDev: false,
        appUrl: 'https://app.xiangqi.vn/play'
      }),
      true
    );
    assert.equal(
      isAllowedOrigin('https://staging.xiangqi.vn', 'api.xiangqi.vn', {
        isDev: false,
        allowedOrigins: 'invalid-entry, https://prod.xiangqi.vn, https://staging.xiangqi.vn/'
      }),
      true
    );

    // Loopback origins are permitted only in dev mode.
    assert.equal(isAllowedOrigin('http://localhost:3000', 'other.local', { isDev: true }), true);
    assert.equal(isAllowedOrigin('http://127.0.0.1:8080', 'other.local', { isDev: true }), true);
    assert.equal(isAllowedOrigin('http://[::1]:3000', 'other.local', { isDev: true }), true);
    assert.equal(isAllowedOrigin('http://localhost:3000', 'other.local', { isDev: false }), false);
    assert.equal(isAllowedOrigin('http://127.0.0.1:3000', 'other.local', { isDev: false }), false);

    // Forwarded host is ignored unless TRUST_PROXY=1.
    assert.equal(
      isAllowedOrigin('https://proxy.example.com', 'internal:3000', {
        isDev: false,
        forwardedHost: 'proxy.example.com'
      }),
      false
    );
  });

  withEnv({ TRUST_PROXY: '1', APP_URL: undefined, ALLOWED_ORIGINS: undefined }, () => {
    assert.equal(
      isAllowedOrigin('https://proxy.example.com', 'internal:3000', {
        isDev: false,
        forwardedHost: 'proxy.example.com'
      }),
      true
    );
  });

  // Malformed or non-HTTP origins must always be rejected.
  for (const badOrigin of [
    null,
    undefined,
    '',
    'null',
    'https://example.com/',
    'https://example.com/path',
    'https://example.com?a=1',
    'https://example.com#hash',
    'https://user:pass@example.com',
    'javascript://example.com',
    'ws://example.com',
    'file:///etc/passwd'
  ]) {
    assert.equal(isAllowedOrigin(badOrigin, 'example.com', { isDev: true }), false);
  }
});

test('normalizeRemoteIp handles IPv4, IPv6, mapped IPv4, ports, zones, XFF lists, and loopback', () => {
  assert.equal(normalizeRemoteIp(undefined), 'unknown');
  assert.equal(normalizeRemoteIp(null), 'unknown');
  assert.equal(normalizeRemoteIp('   '), 'unknown');
  assert.equal(normalizeRemoteIp('203.0.113.10'), '203.0.113.10');
  assert.equal(normalizeRemoteIp('203.0.113.10:54321'), '203.0.113.10');
  assert.equal(normalizeRemoteIp('::ffff:192.168.1.42'), '192.168.1.42');
  assert.equal(normalizeRemoteIp('::FFFF:10.0.0.1'), '10.0.0.1');
  assert.equal(normalizeRemoteIp('::1'), '127.0.0.1');
  assert.equal(normalizeRemoteIp('[::1]:8080'), '127.0.0.1');
  assert.equal(normalizeRemoteIp('[2001:DB8::1]:443'), '2001:db8::1');
  assert.equal(normalizeRemoteIp('fe80::1%eth0'), 'fe80::1');
  assert.equal(normalizeRemoteIp('198.51.100.2, 10.0.0.1'), '198.51.100.2');
});

test('resolveClientIpFromNodeRequest and resolveClientIpFromHeaders honor TRUST_PROXY', () => {
  withEnv({ TRUST_PROXY: undefined }, () => {
    assert.equal(
      resolveClientIpFromNodeRequest({
        headers: { 'x-forwarded-for': '198.51.100.9' },
        socket: { remoteAddress: '::ffff:127.0.0.1' }
      }),
      '127.0.0.1'
    );

    const headers = new Headers({
      'x-forwarded-for': '198.51.100.9',
      [REMOTE_IP_HEADER]: '203.0.113.5'
    });
    assert.equal(resolveClientIpFromHeaders(headers), '203.0.113.5');
    assert.equal(resolveClientIpFromHeaders(new Headers()), undefined);
  });

  withEnv({ TRUST_PROXY: '1' }, () => {
    assert.equal(
      resolveClientIpFromNodeRequest({
        headers: { 'x-forwarded-for': ['198.51.100.9, 10.0.0.2'] },
        socket: { remoteAddress: '127.0.0.1' }
      }),
      '198.51.100.9'
    );

    const headers = new Headers({
      'x-forwarded-for': '198.51.100.9, 10.0.0.2',
      [REMOTE_IP_HEADER]: '203.0.113.5'
    });
    assert.equal(resolveClientIpFromHeaders(headers), '198.51.100.9');
  });
});

test('RateLimiter enforces atomic client and IP limits, window resets, and bucket pruning', () => {
  const limiter = new RateLimiter({
    clientLimitPerSec: 3,
    ipLimitPerSec: 4,
    windowMs: 1000,
    maxBuckets: 3
  });

  const t0 = 10_000;
  assert.deepEqual(limiter.consume('c1', '203.0.113.1', 2, t0), { allowed: true });
  assert.deepEqual(limiter.consume('c1', '203.0.113.1', 1, t0 + 10), { allowed: true });
  // Client c1 has hit 3/3.
  assert.deepEqual(limiter.consume('c1', '203.0.113.1', 1, t0 + 20), {
    allowed: false,
    scope: 'client'
  });

  // Client c2 shares the same IP (currently 3/4 used). A cost of 2 exceeds IP limit.
  assert.deepEqual(limiter.consume('c2', '::ffff:203.0.113.1', 2, t0 + 30), {
    allowed: false,
    scope: 'ip'
  });
  // Atomic rollback: c2 must not have been charged when the IP check failed.
  assert.deepEqual(limiter.consume('c2', '203.0.113.2', 3, t0 + 40), { allowed: true });

  // Deleting a client key clears only the client bucket, not the IP bucket.
  limiter.deleteClient('c1');
  assert.deepEqual(limiter.consume('c1', '203.0.113.1', 1, t0 + 50), { allowed: true });
  assert.deepEqual(limiter.consume('c1', '203.0.113.1', 1, t0 + 60), {
    allowed: false,
    scope: 'ip'
  });

  // After both client (created at t0+50) and IP windows expire, prune clears them and fresh traffic succeeds.
  limiter.prune(t0 + 1050);
  assert.deepEqual(limiter.consume('c1', '203.0.113.1', 3, t0 + 1050), { allowed: true });

  // Bounded bucket eviction keeps total entries within maxBuckets without throwing.
  for (let i = 0; i < 10; i++) {
    assert.deepEqual(limiter.consume(`burst-${i}`, `198.51.100.${i + 1}`, 1, t0 + 2000), {
      allowed: true
    });
  }
  limiter.clear();
  assert.deepEqual(limiter.consume('c1', '203.0.113.1', 3, t0 + 2000), { allowed: true });
});

test('validateClientMessage validates every supported message type and rejects malformed payloads', () => {
  // Zero-field control messages.
  for (const type of [
    'LOBBY_LIST',
    'ROOM_LEAVE',
    'DRAW_OFFER',
    'RESIGN',
    'REMATCH_REQUEST',
    'LEADERBOARD_GET',
    'PING'
  ] as const) {
    const res = validateClientMessage({ type });
    assert.equal(res.ok, true);
    if (res.ok) assert.deepEqual(res.message, { type });
  }

  // AUTH_IDENTIFY
  assert.deepEqual(validateClientMessage({ type: 'AUTH_IDENTIFY', idToken: null }), {
    ok: true,
    message: { type: 'AUTH_IDENTIFY', idToken: null }
  });
  assert.deepEqual(validateClientMessage({ type: 'AUTH_IDENTIFY', idToken: '   ' }), {
    ok: true,
    message: { type: 'AUTH_IDENTIFY', idToken: null }
  });
  assert.deepEqual(validateClientMessage({ type: 'AUTH_IDENTIFY', idToken: ' tok123 ' }), {
    ok: true,
    message: { type: 'AUTH_IDENTIFY', idToken: 'tok123' }
  });
  assert.equal(
    validateClientMessage({ type: 'AUTH_IDENTIFY', idToken: 'a'.repeat(MAX_ID_TOKEN_LENGTH + 1) }).ok,
    false
  );

  // ROOM_CREATE
  const createOk = validateClientMessage({
    type: 'ROOM_CREATE',
    hostName: '  Ky Thu  ',
    hostColor: 'random',
    timeLimit: 900.4,
    isPublic: false,
    isRanked: true,
    playerElo: 9999,
    variant: 'jieqi',
    matchmake: true,
    idToken: ' jwt-token '
  });
  assert.equal(createOk.ok, true);
  if (createOk.ok && createOk.message.type === 'ROOM_CREATE') {
    assert.equal(createOk.message.hostName, 'Ky Thu');
    assert.equal(createOk.message.timeLimit, 900);
    assert.equal(createOk.message.playerElo, MAX_PLAYER_ELO);
    assert.equal(createOk.message.variant, 'jieqi');
    assert.equal(createOk.message.idToken, 'jwt-token');
  }
  assert.equal(
    validateClientMessage({ type: 'ROOM_CREATE', hostName: 'x'.repeat(MAX_PLAYER_NAME_LENGTH + 1) }).ok,
    false
  );
  assert.equal(validateClientMessage({ type: 'ROOM_CREATE', hostName: 'ok', timeLimit: 7201 }).ok, false);
  assert.equal(validateClientMessage({ type: 'ROOM_CREATE', hostName: 'ok', variant: 'chess' }).ok, false);

  // ROOM_JOIN
  const joinOk = validateClientMessage({
    type: 'ROOM_JOIN',
    roomCode: ' ab23cd ',
    playerName: '  Guest ',
    playerToken: ' token-abc ',
    asSpectator: true,
    playerElo: 100
  });
  assert.equal(joinOk.ok, true);
  if (joinOk.ok && joinOk.message.type === 'ROOM_JOIN') {
    assert.equal(joinOk.message.roomCode, 'AB23CD');
    assert.equal(joinOk.message.playerName, 'Guest');
    assert.equal(joinOk.message.playerToken, 'token-abc');
    assert.equal(joinOk.message.playerElo, MIN_PLAYER_ELO);
  }
  assert.equal(
    validateClientMessage({ type: 'ROOM_JOIN', roomCode: 'A'.repeat(MAX_ROOM_CODE_LENGTH + 1) }).ok,
    false
  );
  assert.equal(
    validateClientMessage({
      type: 'ROOM_JOIN',
      roomCode: 'ABC123',
      playerToken: 't'.repeat(MAX_PLAYER_TOKEN_LENGTH + 1)
    }).ok,
    false
  );

  // MOVE_MAKE coordinate bounds 0..9 x 0..8
  assert.equal(
    validateClientMessage({ type: 'MOVE_MAKE', move: { fromR: 0, fromC: 0, toR: 9, toC: 8 } }).ok,
    true
  );
  for (const badMove of [
    null,
    { fromR: -1, fromC: 0, toR: 0, toC: 0 },
    { fromR: 10, fromC: 0, toR: 0, toC: 0 },
    { fromR: 0, fromC: 9, toR: 0, toC: 0 },
    { fromR: 0, fromC: 0, toR: 9, toC: 9 },
    { fromR: 1.5, fromC: 0, toR: 2, toC: 0 },
    { fromR: Number.NaN, fromC: 0, toR: 2, toC: 0 }
  ]) {
    assert.equal(validateClientMessage({ type: 'MOVE_MAKE', move: badMove }).ok, false);
  }

  // CHAT_SEND
  const chatOk = validateClientMessage({ type: 'CHAT_SEND', text: '  Chao ban! ', isQuick: true });
  assert.deepEqual(chatOk, {
    ok: true,
    message: { type: 'CHAT_SEND', text: 'Chao ban!', isQuick: true }
  });
  assert.equal(validateClientMessage({ type: 'CHAT_SEND', text: '   ' }).ok, false);
  assert.equal(
    validateClientMessage({ type: 'CHAT_SEND', text: 'a'.repeat(MAX_CHAT_TEXT_LENGTH + 1) }).ok,
    false
  );

  // REACTION_SEND
  assert.equal(REACTION_COOLDOWN_MS, 1500);
  for (const reaction of GAME_REACTIONS) {
    assert.deepEqual(validateClientMessage({ type: 'REACTION_SEND', reactionId: reaction.id }), {
      ok: true,
      message: { type: 'REACTION_SEND', reactionId: reaction.id }
    });
  }
  for (const badReactionId of [
    undefined,
    null,
    '',
    ' ',
    'taunt-fast ',
    'TAUNT-FAST',
    'invalid-id',
    123,
    {}
  ]) {
    assert.equal(
      validateClientMessage({ type: 'REACTION_SEND', reactionId: badReactionId }).ok,
      false
    );
  }

  // DRAW_RESPOND
  assert.deepEqual(validateClientMessage({ type: 'DRAW_RESPOND', accept: true }), {
    ok: true,
    message: { type: 'DRAW_RESPOND', accept: true }
  });
  assert.equal(validateClientMessage({ type: 'DRAW_RESPOND', accept: 'yes' }).ok, false);

  // Unknown types & non-object roots
  assert.equal(validateClientMessage(null).ok, false);
  assert.equal(validateClientMessage([]).ok, false);
  assert.equal(validateClientMessage('PING').ok, false);
  assert.equal(validateClientMessage({ type: 'UNKNOWN_CMD' }).ok, false);
});

test('crypto generators, clampElo, isValidClientId, and safeSend behave reliably', () => {
  const tokens = new Set(Array.from({ length: 20 }, () => generateSecureToken()));
  assert.equal(tokens.size, 20);
  for (const tok of tokens) {
    assert.match(tok, /^[A-Za-z0-9_-]{32}$/);
  }

  for (let i = 0; i < 20; i++) {
    const code = generateRoomCodeCandidate(6);
    assert.match(code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/);
  }

  assert.match(generateChatId('sys'), /^sys_[0-9a-f-]{36}$/);
  assert.match(generatePlayerId('spec'), /^spec_[0-9a-f]{16}$/);
  assert.equal(typeof cryptoRandomBool(), 'boolean');

  assert.equal(clampElo(undefined), DEFAULT_PLAYER_ELO);
  assert.equal(clampElo(Number.NaN), DEFAULT_PLAYER_ELO);
  assert.equal(clampElo(200), MIN_PLAYER_ELO);
  assert.equal(clampElo(4500), MAX_PLAYER_ELO);
  assert.equal(clampElo(1523.6), 1524);

  assert.equal(isValidClientId('client_12345678'), true);
  assert.equal(isValidClientId('short'), false);
  assert.equal(isValidClientId('bad spaces 1234'), false);

  const delivered: string[] = [];
  assert.equal(
    safeSend({ readyState: 1, send: (d) => delivered.push(d) }, { type: 'PONG' }),
    true
  );
  assert.deepEqual(delivered, ['{"type":"PONG"}']);
  assert.equal(safeSend({ readyState: 3, send: () => {} }, 'closed'), false);
  assert.equal(
    safeSend(
      {
        readyState: 1,
        send: () => {
          throw new Error('broken pipe');
        }
      },
      'fail'
    ),
    false
  );
  assert.equal(safeSend(null, 'none'), false);
});
