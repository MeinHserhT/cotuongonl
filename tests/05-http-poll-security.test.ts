import assert from 'node:assert/strict';
import { after, describe, test } from 'node:test';
import { NextRequest } from 'next/server';
import { POST } from '../app/api/mp/route';
import { getRoomManager, RoomManager } from '../server/room-manager';
import {
  isAllowedOrigin,
  isValidClientId,
  MAX_CHAT_MESSAGES,
  MAX_HTTP_BATCH_SIZE,
  MAX_HTTP_BODY_BYTES,
  MAX_SPECTATORS_PER_ROOM,
  MAX_WS_PAYLOAD_BYTES,
  REMOTE_IP_HEADER
} from '../server/security';
import type { ClientMessage, ServerMessage } from '../lib/multiplayer-types';
import {
  connectFakeWs,
  createTwoPlayerWsRoom,
  filterMessages,
  findLastMessage,
  nextTestClientId
} from './helpers/room-harness';

interface MpJsonBody {
  error?: string;
  messages: ServerMessage[];
}

async function callMpPost(options: {
  body?: string | ReadableStream<Uint8Array>;
  headers?: Record<string, string>;
  ip?: string;
}): Promise<{ status: number; headers: Headers; json: MpJsonBody }> {
  const hdrs = new Headers({
    'content-type': 'application/json',
    host: 'localhost:3000',
    ...(options.headers ?? {})
  });
  if (options.ip) {
    hdrs.set(REMOTE_IP_HEADER, options.ip);
  }

  const req = new NextRequest('http://localhost:3000/api/mp', {
    method: 'POST',
    headers: hdrs,
    body: options.body,
    ...(options.body instanceof ReadableStream ? { duplex: 'half' as const } : {})
  });

  const res = await POST(req);
  const json = (await res.json()) as MpJsonBody;
  return { status: res.status, headers: res.headers, json };
}

describe('Suite 05: /api/mp Security, Schema Validation, Batch Cap, Rate Limits, Room Caps & T10', () => {
  after(() => {
    getRoomManager().destroy();
    delete (globalThis as unknown as { __xiangqiRoomManager?: RoomManager }).__xiangqiRoomManager;
  });

  test('T4/P-6: clientId BVA rejects missing/empty/anon/7-char/129-char/bad-char (400) and accepts 8-char & 128-char (200)', async () => {
    assert.equal(isValidClientId('anon'), false);
    assert.equal(isValidClientId('a'.repeat(7)), false);
    assert.equal(isValidClientId('a'.repeat(8)), true);
    assert.equal(isValidClientId('a'.repeat(128)), true);
    assert.equal(isValidClientId('a'.repeat(129)), false);
    assert.equal(isValidClientId('bad!char$1'), false);

    const invalidPayloads: Array<Record<string, unknown>> = [
      { messages: [{ type: 'PING' }] },
      { clientId: '', messages: [{ type: 'PING' }] },
      { clientId: 'anon', messages: [{ type: 'PING' }] },
      { clientId: 'a'.repeat(7), messages: [{ type: 'PING' }] },
      { clientId: 'a'.repeat(129), messages: [{ type: 'PING' }] },
      { clientId: 'bad!client#1', messages: [{ type: 'PING' }] },
      { clientId: 12345678, messages: [{ type: 'PING' }] }
    ];

    for (const payload of invalidPayloads) {
      const res = await callMpPost({
        body: JSON.stringify(payload),
        ip: '203.0.113.10'
      });
      assert.equal(res.status, 400, `Expected 400 for clientId=${String(payload.clientId)}`);
      assert.equal(res.headers.get('cache-control'), 'no-store');
      assert.ok(typeof res.json.error === 'string' && res.json.error.length > 0);
    }

    for (const validId of ['a'.repeat(8), 'b'.repeat(128)]) {
      const res = await callMpPost({
        body: JSON.stringify({ clientId: validId, messages: [{ type: 'PING' }] }),
        ip: '203.0.113.11'
      });
      assert.equal(res.status, 200, `Expected 200 for valid clientId length ${validId.length}`);
      assert.equal(res.headers.get('cache-control'), 'no-store');
      assert.deepEqual(res.json.messages, [{ type: 'PONG' }]);
    }
  });

  test('T1-MP-3/T1-MP-5/T8: POST /api/mp ROOM_CREATE + ROOM_JOIN + CHAT_SEND lifecycle, crypto-strength tokens/room codes, and empty batch outbox drain', async () => {
    const ROOM_CODE_RE = /^[A-HJ-NP-Z2-9]{6}$/;
    const CRYPTO_TOKEN_RE = /^[A-Za-z0-9_-]{32,}$/;

    const clientA = nextTestClientId('mp_life_a');
    const clientB = nextTestClientId('mp_life_b');
    const clientC = nextTestClientId('mp_life_c');
    const ipA = '203.0.113.71';
    const ipB = '203.0.113.72';
    const ipC = '203.0.113.73';

    // Client A creates Room 1 over POST /api/mp.
    const createARes = await callMpPost({
      body: JSON.stringify({
        clientId: clientA,
        messages: [
          {
            type: 'ROOM_CREATE',
            hostName: 'MpHostA',
            timeLimit: 900,
            isPublic: false,
            variant: 'standard'
          }
        ]
      }),
      ip: ipA
    });
    assert.equal(createARes.status, 200);
    assert.equal(createARes.headers.get('cache-control'), 'no-store');
    const joinedA = findLastMessage(createARes.json.messages, 'ROOM_JOINED');
    assert.ok(joinedA, 'Client A must receive ROOM_JOINED on ROOM_CREATE over /api/mp');
    assert.match(
      joinedA.roomCode,
      ROOM_CODE_RE,
      `Expected unambiguous 6-char roomCode, got "${joinedA.roomCode}"`
    );
    assert.match(
      joinedA.playerToken,
      CRYPTO_TOKEN_RE,
      `Expected crypto-strength base64url playerToken (T8), got "${joinedA.playerToken}"`
    );

    const roomCode1 = joinedA.roomCode;
    const tokenA = joinedA.playerToken;

    // Client B joins Room 1 and sends CHAT_SEND in a single /api/mp batch.
    const joinBRes = await callMpPost({
      body: JSON.stringify({
        clientId: clientB,
        messages: [
          {
            type: 'ROOM_JOIN',
            roomCode: roomCode1,
            playerName: 'MpGuestB',
            asSpectator: false
          },
          {
            type: 'CHAT_SEND',
            text: 'Hello over /api/mp'
          }
        ]
      }),
      ip: ipB
    });
    assert.equal(joinBRes.status, 200);
    assert.equal(joinBRes.headers.get('cache-control'), 'no-store');
    const joinedB = findLastMessage(joinBRes.json.messages, 'ROOM_JOINED');
    assert.ok(joinedB, 'Client B must receive ROOM_JOINED over /api/mp');
    assert.equal(joinedB.roomCode, roomCode1);
    assert.equal(joinedB.roomState.isGameStarted, true, 'Match must start once Client B joins');
    assert.match(
      joinedB.playerToken,
      CRYPTO_TOKEN_RE,
      `Expected crypto-strength playerToken for Client B (T8), got "${joinedB.playerToken}"`
    );
    assert.notEqual(joinedB.playerToken, tokenA, 'Client A and Client B tokens must be distinct');
    const tokenB = joinedB.playerToken;

    // Client C creates a second room to prove roomCode & playerToken uniqueness across rooms.
    const createCRes = await callMpPost({
      body: JSON.stringify({
        clientId: clientC,
        messages: [
          {
            type: 'ROOM_CREATE',
            hostName: 'MpHostC',
            timeLimit: 900,
            isPublic: false,
            variant: 'standard'
          }
        ]
      }),
      ip: ipC
    });
    assert.equal(createCRes.status, 200);
    assert.equal(createCRes.headers.get('cache-control'), 'no-store');
    const joinedC = findLastMessage(createCRes.json.messages, 'ROOM_JOINED');
    assert.ok(joinedC, 'Client C must receive ROOM_JOINED for second room');
    assert.match(joinedC.roomCode, ROOM_CODE_RE);
    assert.notEqual(joinedC.roomCode, roomCode1, 'Second room must receive a distinct roomCode');
    assert.match(joinedC.playerToken, CRYPTO_TOKEN_RE);
    assert.notEqual(joinedC.playerToken, tokenA);
    assert.notEqual(joinedC.playerToken, tokenB);

    // T1-MP-3: Client A drains queued outbox via empty batch messages: [].
    const drain1 = await callMpPost({
      body: JSON.stringify({ clientId: clientA, messages: [] }),
      ip: ipA
    });
    assert.equal(drain1.status, 200);
    assert.equal(drain1.headers.get('cache-control'), 'no-store');
    const drainedState = findLastMessage(drain1.json.messages, 'ROOM_STATE');
    assert.ok(drainedState, 'Empty /api/mp poll must drain queued ROOM_STATE');
    assert.equal(drainedState.roomState.isGameStarted, true);
    const drainedChats = filterMessages(drain1.json.messages, 'CHAT_BROADCAST');
    assert.ok(
      drainedChats.some((m) => m.message.text === 'Hello over /api/mp'),
      'Empty /api/mp poll must drain queued CHAT_BROADCAST containing "Hello over /api/mp"'
    );

    // Second consecutive empty poll confirms outbox was fully drained.
    const drain2 = await callMpPost({
      body: JSON.stringify({ clientId: clientA, messages: [] }),
      ip: ipA
    });
    assert.equal(drain2.status, 200);
    assert.equal(drain2.headers.get('cache-control'), 'no-store');
    assert.equal(
      drain2.json.messages.length,
      0,
      'Second empty /api/mp poll must return empty messages array after outbox drain'
    );
  });

  test('T5/P-6: Origin validation rejects evil/null/trailing-slash/delimiter/subdomain spoofs (403) and prod cross-port loopback', async () => {
    const disallowedOrigins = [
      'https://evil.example',
      'null',
      'http://localhost:3000/',
      'http://localhost:3000?a=1',
      'http://localhost:3000#frag',
      'http://localhost:3000@evil.example',
      'http://localhost:3000\\evil.example',
      'http://localhost:3000.evil.example'
    ];

    for (const origin of disallowedOrigins) {
      const res = await callMpPost({
        headers: { Origin: origin },
        body: JSON.stringify({ clientId: 'origin_test_cid_01', messages: [{ type: 'PING' }] }),
        ip: '203.0.113.12'
      });
      assert.equal(res.status, 403, `Expected 403 for disallowed Origin="${origin}"`);
      assert.equal(res.headers.get('cache-control'), 'no-store');
    }

    const absentRes = await callMpPost({
      body: JSON.stringify({ clientId: 'origin_test_cid_02', messages: [{ type: 'PING' }] }),
      ip: '203.0.113.12'
    });
    assert.equal(absentRes.status, 200);
    assert.deepEqual(absentRes.json.messages, [{ type: 'PONG' }]);

    const sameOriginRes = await callMpPost({
      headers: { Origin: 'http://localhost:3000' },
      body: JSON.stringify({ clientId: 'origin_test_cid_03', messages: [{ type: 'PING' }] }),
      ip: '203.0.113.12'
    });
    assert.equal(sameOriginRes.status, 200);
    assert.deepEqual(sameOriginRes.json.messages, [{ type: 'PONG' }]);

    // Production cross-port loopback must be rejected when isDev === false.
    assert.equal(
      isAllowedOrigin('http://localhost:9999', 'localhost:3000', { isDev: false }),
      false
    );
    assert.equal(
      isAllowedOrigin('http://127.0.0.1:4000', '127.0.0.1:3000', { isDev: false }),
      false
    );
    assert.equal(
      isAllowedOrigin('http://localhost:3000', 'localhost:3000', { isDev: false }),
      true
    );
  });

  test('T4/P-6: body size BVA accepts 16,384B and rejects 16,385B (413) for both Content-Length and chunked ReadableStream with cancel()', async () => {
    const baseOk = JSON.stringify({
      clientId: 'bva_body_ok_0001',
      messages: [{ type: 'PING' }]
    });
    const exact16384 = baseOk + ' '.repeat(MAX_HTTP_BODY_BYTES - Buffer.byteLength(baseOk, 'utf8'));
    assert.equal(Buffer.byteLength(exact16384, 'utf8'), MAX_HTTP_BODY_BYTES);

    const exactRes = await callMpPost({
      headers: { 'content-length': String(MAX_HTTP_BODY_BYTES) },
      body: exact16384,
      ip: '203.0.113.13'
    });
    assert.equal(exactRes.status, 200, 'Exact 16,384-byte payload must be accepted');
    assert.deepEqual(exactRes.json.messages, [{ type: 'PONG' }]);

    const over16385 = exact16384 + ' ';
    assert.equal(Buffer.byteLength(over16385, 'utf8'), MAX_HTTP_BODY_BYTES + 1);

    const clOverRes = await callMpPost({
      headers: { 'content-length': String(MAX_HTTP_BODY_BYTES + 1) },
      body: over16385,
      ip: '203.0.113.13'
    });
    assert.equal(clOverRes.status, 413, '16,385-byte Content-Length payload must return 413');
    assert.equal(clOverRes.headers.get('cache-control'), 'no-store');

    // Chunked ReadableStream with NO Content-Length header; verify stream cancellation on overflow.
    const encoder = new TextEncoder();
    const chunks = [
      encoder.encode(baseOk),
      encoder.encode(' '.repeat(8_192)),
      encoder.encode(' '.repeat(8_200)),
      encoder.encode(' '.repeat(4_096))
    ];
    let idx = 0;
    let streamCancelled = false;

    const oversizedStream = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (idx < chunks.length) {
          controller.enqueue(chunks[idx]);
          idx += 1;
        } else {
          controller.close();
        }
      },
      cancel() {
        streamCancelled = true;
      }
    });

    const streamRes = await callMpPost({
      body: oversizedStream,
      ip: '203.0.113.14'
    });
    assert.equal(streamRes.status, 413, 'Oversized chunked ReadableStream must return 413');
    assert.equal(streamCancelled, true, 'Server must cancel oversized ReadableStream immediately');
  });

  test('T4/P-6: batch cap BVA accepts 10 messages (200) and rejects 11, non-array, malformed elements, invalid JSON & non-object root (400)', async () => {
    const ok10 = await callMpPost({
      body: JSON.stringify({
        clientId: 'batch_bva_ok_001',
        messages: Array.from({ length: MAX_HTTP_BATCH_SIZE }, () => ({ type: 'PING' }))
      }),
      ip: '203.0.113.15'
    });
    assert.equal(ok10.status, 200);
    assert.equal(ok10.json.messages.length, MAX_HTTP_BATCH_SIZE);

    const bad11 = await callMpPost({
      body: JSON.stringify({
        clientId: 'batch_bva_bad_01',
        messages: Array.from({ length: MAX_HTTP_BATCH_SIZE + 1 }, () => ({ type: 'PING' }))
      }),
      ip: '203.0.113.15'
    });
    assert.equal(bad11.status, 400);

    const invalidBodies: string[] = [
      '{not-json',
      'null',
      '[]',
      '"hello"',
      '42',
      JSON.stringify({ clientId: 'batch_bva_bad_02', messages: 'PING' }),
      JSON.stringify({ clientId: 'batch_bva_bad_03', messages: [null] }),
      JSON.stringify({ clientId: 'batch_bva_bad_04', messages: [{}] }),
      JSON.stringify({ clientId: 'batch_bva_bad_05', messages: [{ type: 123 }] })
    ];
    for (const raw of invalidBodies) {
      const res = await callMpPost({ body: raw, ip: '203.0.113.16' });
      assert.equal(res.status, 400, `Expected 400 for body: ${raw}`);
    }
  });

  test('T4/P-6: per-client (20/s), per-IP (60/s), shared WS+HTTP IP bucket, and WS 8KB payload BVA', async (t) => {
    const clientCid = 'rl_per_client_01';
    for (let i = 0; i < 2; i += 1) {
      const res = await callMpPost({
        body: JSON.stringify({
          clientId: clientCid,
          messages: Array.from({ length: 10 }, () => ({ type: 'PING' }))
        }),
        ip: '203.0.113.20'
      });
      assert.equal(res.status, 200);
    }
    const clientOver = await callMpPost({
      body: JSON.stringify({ clientId: clientCid, messages: [{ type: 'PING' }] }),
      ip: '203.0.113.20'
    });
    assert.equal(clientOver.status, 429);
    assert.equal(clientOver.headers.get('retry-after'), '1');

    // Per-IP 60/s across 6 distinct clientIds on a fresh IP.
    for (let i = 0; i < 6; i += 1) {
      const res = await callMpPost({
        body: JSON.stringify({
          clientId: `rl_per_ip_cid_${String(i).padStart(2, '0')}`,
          messages: Array.from({ length: 10 }, () => ({ type: 'PING' }))
        }),
        ip: '203.0.113.21'
      });
      assert.equal(res.status, 200);
    }
    const ipOver = await callMpPost({
      body: JSON.stringify({
        clientId: 'rl_per_ip_cid_06',
        messages: [{ type: 'PING' }]
      }),
      ip: '203.0.113.21'
    });
    assert.equal(ipOver.status, 429);
    assert.equal(ipOver.headers.get('retry-after'), '1');

    // Shared WS + HTTP IP rate-limit bucket across normalized loopback representations (::1, 127.0.0.1, ::ffff:127.0.0.1).
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    for (let s = 0; s < 3; s += 1) {
      const ws = connectFakeWs(rm, '::1');
      for (let m = 0; m < 15; m += 1) {
        ws.sendJson({ type: 'PING' });
      }
      assert.equal(ws.filterByType('PONG').length, 15);
    }
    // 45 consumed via WS on '::1'; 15 more via HTTP on '127.0.0.1' reaches 60.
    const httpOk1 = rm.handleHttpPoll(
      nextTestClientId('shared_ip'),
      Array.from({ length: 10 }, () => ({ type: 'PING' as const })),
      '127.0.0.1'
    );
    assert.equal(filterMessages(httpOk1, 'PONG').length, 10);

    const httpOk2 = rm.handleHttpPoll(
      nextTestClientId('shared_ip'),
      Array.from({ length: 5 }, () => ({ type: 'PING' as const })),
      '::ffff:127.0.0.1'
    );
    assert.equal(filterMessages(httpOk2, 'PONG').length, 5);

    const sharedExceeded = rm.checkHttpRateLimit(
      nextTestClientId('shared_ip'),
      '127.0.0.1',
      1
    );
    assert.equal(sharedExceeded.allowed, false);
    assert.equal(sharedExceeded.scope, 'ip');

    // WS payload BVA: 8,192B accepted vs 8,193B rejected with ERROR.
    const bvaWs = connectFakeWs(rm, '203.0.113.29');
    const pingBase = '{"type":"PING"}';
    const wsExact8192 = pingBase + ' '.repeat(MAX_WS_PAYLOAD_BYTES - Buffer.byteLength(pingBase, 'utf8'));
    assert.equal(Buffer.byteLength(wsExact8192, 'utf8'), MAX_WS_PAYLOAD_BYTES);
    bvaWs.sendRaw(wsExact8192);
    assert.equal(bvaWs.findLast('PONG')?.type, 'PONG');

    bvaWs.drain();
    const wsOver8193 = wsExact8192 + ' ';
    assert.equal(Buffer.byteLength(wsOver8193, 'utf8'), MAX_WS_PAYLOAD_BYTES + 1);
    bvaWs.sendRaw(wsOver8193);
    assert.ok(bvaWs.findLast('ERROR'), '8,193-byte WS payload must return ERROR');
    assert.equal(bvaWs.filterByType('PONG').length, 0);
  });

  test('T4/P-6/Appendix #4: spectator dedup, spectator-to-player upgrade, MAX_CHAT_MESSAGES=50, and MAX_SPECTATORS_PER_ROOM=50', (t) => {
    t.mock.timers.enable({ apis: ['Date'], now: 1_700_000_000_000 });
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => {
      rm.destroy();
      t.mock.timers.reset();
    });

    // Create a 1-player waiting room so we can verify spectator dedup + upgrade to 2nd player.
    const hostWs = connectFakeWs(rm, '203.0.113.30');
    hostWs.sendJson({
      type: 'ROOM_CREATE',
      hostName: 'CapHost',
      timeLimit: 900,
      isPublic: true,
      variant: 'standard'
    });
    const hostJoined = hostWs.findLast('ROOM_JOINED');
    assert.ok(hostJoined);
    const roomCode = hostJoined.roomCode;
    hostWs.drain();

    // Same spectator joining repeatedly asSpectator: true must be deduplicated without chat spam.
    const dupSpecWs = connectFakeWs(rm, '203.0.113.31');
    for (let i = 0; i < 5; i += 1) {
      dupSpecWs.sendJson({
        type: 'ROOM_JOIN',
        roomCode,
        playerName: 'DupSpec',
        asSpectator: true
      });
    }
    const specJoined = dupSpecWs.findLast('ROOM_JOINED');
    assert.ok(specJoined);
    assert.equal(specJoined.roomState.spectators.length, 1, 'Repeated spectator joins must deduplicate to 1');
    assert.equal(
      hostWs.filterByType('CHAT_BROADCAST').length,
      1,
      'Duplicate spectator joins must not spam system chat broadcasts'
    );

    // Upgrading spectator to 2nd player removes spectator entry cleanly and starts game.
    hostWs.drain();
    dupSpecWs.drain();
    dupSpecWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: 'UpgradedPlayer',
      asSpectator: false
    });
    const upgradedJoined = dupSpecWs.findLast('ROOM_JOINED');
    assert.ok(upgradedJoined);
    assert.equal(upgradedJoined.isSpectator, false);
    assert.equal(upgradedJoined.roomState.isGameStarted, true);
    assert.equal(
      upgradedJoined.roomState.spectators.length,
      0,
      'Upgraded spectator must be removed from spectators list'
    );

    // MAX_CHAT_MESSAGES = 50 cap (send 60 messages across rate-limit windows using fake Date).
    for (let i = 0; i < 60; i += 1) {
      if (i > 0 && i % 15 === 0) {
        t.mock.timers.tick(1_100);
      }
      hostWs.sendJson({ type: 'CHAT_SEND', text: `msg_${i}` });
    }
    t.mock.timers.tick(1_100);

    // Join 50 distinct spectators -> verify chat cap (50) and spectator cap (50), then 51st gets ERROR.
    let lastSpecJoined: Extract<ServerMessage, { type: 'ROOM_JOINED' }> | undefined;
    for (let i = 0; i < MAX_SPECTATORS_PER_ROOM; i += 1) {
      const ws = connectFakeWs(rm, `203.0.114.${i + 1}`);
      ws.sendJson({
        type: 'ROOM_JOIN',
        roomCode,
        playerName: `Spec_${i}`,
        asSpectator: true
      });
      lastSpecJoined = ws.findLast('ROOM_JOINED');
      assert.ok(lastSpecJoined, `Spectator #${i + 1} (<= ${MAX_SPECTATORS_PER_ROOM}) must join`);
    }
    assert.ok(lastSpecJoined);
    assert.equal(lastSpecJoined.roomState.spectators.length, MAX_SPECTATORS_PER_ROOM);
    assert.equal(
      lastSpecJoined.roomState.chatMessages.length,
      MAX_CHAT_MESSAGES,
      `chatMessages must be capped at ${MAX_CHAT_MESSAGES}`
    );

    const fiftyFirstWs = connectFakeWs(rm, '203.0.114.200');
    fiftyFirstWs.sendJson({
      type: 'ROOM_JOIN',
      roomCode,
      playerName: 'Spec_Overflow',
      asSpectator: true
    });
    assert.ok(fiftyFirstWs.findLast('ERROR'), '51st spectator must receive ERROR');
    assert.equal(fiftyFirstWs.findLast('ROOM_JOINED'), undefined);
  });

  test('T10 baseline: ROOM_JOIN with numeric roomCode returns ERROR without TypeError; negative playerElo stays in 800..3000', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    let joinOut: ServerMessage[] = [];
    assert.doesNotThrow(() => {
      joinOut = rm.handleHttpPoll(
        nextTestClientId('t10_base'),
        [{ type: 'ROOM_JOIN', roomCode: 123, playerName: 'Tester' } as unknown as ClientMessage],
        '203.0.113.40'
      );
    });
    assert.ok(findLastMessage(joinOut, 'ERROR'), 'Numeric roomCode must return ERROR without throwing');

    const negEloOut = rm.handleHttpPoll(
      nextTestClientId('t10_neg'),
      [
        {
          type: 'ROOM_CREATE',
          hostName: 'NegEloHost',
          timeLimit: 900,
          isPublic: false,
          playerElo: -500
        }
      ],
      '203.0.113.41'
    );
    const err = findLastMessage(negEloOut, 'ERROR');
    const joined = findLastMessage(negEloOut, 'ROOM_JOINED');
    assert.ok(err || joined, 'Negative playerElo must either return ERROR or clamp into 800..3000');
    if (joined) {
      const player =
        joined.playerColor === 'r' ? joined.roomState.redPlayer : joined.roomState.blackPlayer;
      assert.ok(player);
      assert.ok(
        player.elo >= 800 && player.elo <= 3000,
        `Expected Elo clamped in 800..3000, got ${player.elo}`
      );
    }
  });

  test('Phase 1 (M2 T10): CHAT_SEND with text: null returns ERROR without TypeError and broadcasts zero chat', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const { redWs, blackWs } = createTwoPlayerWsRoom(rm, {
      hostIp: '203.0.113.51',
      guestIp: '203.0.113.52'
    });

    assert.doesNotThrow(() => {
      redWs.sendJson({ type: 'CHAT_SEND', text: null } as unknown as ClientMessage);
    });
    assert.ok(redWs.findLast('ERROR'), 'Malformed CHAT_SEND { text: null } must return ERROR');
    assert.equal(redWs.filterByType('CHAT_BROADCAST').length, 0);
    assert.equal(blackWs.filterByType('CHAT_BROADCAST').length, 0);
  });

  test('Phase 1 (M2 T10): ROOM_CREATE with non-string hostName: 999 returns ERROR and does not create a room', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    let out: ServerMessage[] = [];
    assert.doesNotThrow(() => {
      out = rm.handleHttpPoll(
        nextTestClientId('t10_name'),
        [
          {
            type: 'ROOM_CREATE',
            hostName: 999,
            timeLimit: 900,
            isPublic: true
          } as unknown as ClientMessage
        ],
        '203.0.113.53'
      );
    });
    assert.ok(findLastMessage(out, 'ERROR'), 'Non-string hostName: 999 must return ERROR');
    assert.equal(findLastMessage(out, 'ROOM_JOINED'), undefined, 'Malformed ROOM_CREATE must not create room');
    assert.equal(rm.getPublicRooms().length, 0, 'No public room may be created on malformed ROOM_CREATE');
  });

  test('Phase 1 (M2 P-5/T10): ROOM_CREATE and ROOM_JOIN with playerElo 1e9 or Infinity reject or clamp to 800..3000', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    for (const extremeElo of [1e9, Number.POSITIVE_INFINITY]) {
      const createOut = rm.handleHttpPoll(
        nextTestClientId('t10_elo'),
        [
          {
            type: 'ROOM_CREATE',
            hostName: 'ExtremeHost',
            timeLimit: 900,
            isPublic: false,
            playerElo: extremeElo
          }
        ],
        '203.0.113.54'
      );
      const err = findLastMessage(createOut, 'ERROR');
      const joined = findLastMessage(createOut, 'ROOM_JOINED');
      assert.ok(err || joined, `playerElo=${String(extremeElo)} must return ERROR or clamp`);
      if (joined) {
        const player =
          joined.playerColor === 'r' ? joined.roomState.redPlayer : joined.roomState.blackPlayer;
        assert.ok(player);
        assert.ok(
          Number.isFinite(player.elo) && player.elo >= 800 && player.elo <= 3000,
          `ROOM_CREATE Elo must be clamped to 800..3000, got ${player.elo}`
        );
      }
    }

    // Also verify ROOM_JOIN upper bound.
    const hostOut = rm.handleHttpPoll(
      nextTestClientId('t10_jhost'),
      [{ type: 'ROOM_CREATE', hostName: 'ValidHost', timeLimit: 900, isPublic: false }],
      '203.0.113.55'
    );
    const roomCode = findLastMessage(hostOut, 'ROOM_JOINED')?.roomCode;
    assert.ok(roomCode);

    const joinOut = rm.handleHttpPoll(
      nextTestClientId('t10_jguest'),
      [
        {
          type: 'ROOM_JOIN',
          roomCode,
          playerName: 'ExtremeGuest',
          playerElo: 1e9
        }
      ],
      '203.0.113.56'
    );
    const joinErr = findLastMessage(joinOut, 'ERROR');
    const joinJoined = findLastMessage(joinOut, 'ROOM_JOINED');
    assert.ok(joinErr || joinJoined);
    if (joinJoined) {
      const guest =
        joinJoined.playerColor === 'r'
          ? joinJoined.roomState.redPlayer
          : joinJoined.roomState.blackPlayer;
      assert.ok(guest);
      assert.ok(
        guest.elo >= 800 && guest.elo <= 3000,
        `ROOM_JOIN Elo must be clamped to 800..3000, got ${guest.elo}`
      );
    }
  });

  test('Phase 1 (M2 T10): ROOM_CREATE and ROOM_JOIN with 100-char names reject with ERROR or clamp to <= 32 chars', (t) => {
    const rm = new RoomManager({ disableTicker: true });
    t.after(() => rm.destroy());

    const longName = 'A'.repeat(100);
    const createOut = rm.handleHttpPoll(
      nextTestClientId('t10_lname'),
      [
        {
          type: 'ROOM_CREATE',
          hostName: longName,
          timeLimit: 900,
          isPublic: false
        }
      ],
      '203.0.113.57'
    );
    const createErr = findLastMessage(createOut, 'ERROR');
    const createJoined = findLastMessage(createOut, 'ROOM_JOINED');
    assert.ok(createErr || createJoined);
    if (createJoined) {
      const host =
        createJoined.playerColor === 'r'
          ? createJoined.roomState.redPlayer
          : createJoined.roomState.blackPlayer;
      assert.ok(host);
      assert.ok(
        host.name.length <= 32,
        `ROOM_CREATE hostName must be <= 32 chars, got ${host.name.length}`
      );
    }

    const validHostOut = rm.handleHttpPoll(
      nextTestClientId('t10_vhost'),
      [{ type: 'ROOM_CREATE', hostName: 'ShortHost', timeLimit: 900, isPublic: false }],
      '203.0.113.58'
    );
    const roomCode = findLastMessage(validHostOut, 'ROOM_JOINED')?.roomCode;
    assert.ok(roomCode);

    const joinOut = rm.handleHttpPoll(
      nextTestClientId('t10_ljoin'),
      [
        {
          type: 'ROOM_JOIN',
          roomCode,
          playerName: 'B'.repeat(100)
        }
      ],
      '203.0.113.59'
    );
    const joinErr = findLastMessage(joinOut, 'ERROR');
    const joinJoined = findLastMessage(joinOut, 'ROOM_JOINED');
    assert.ok(joinErr || joinJoined);
    if (joinJoined) {
      const guest =
        joinJoined.playerColor === 'r'
          ? joinJoined.roomState.redPlayer
          : joinJoined.roomState.blackPlayer;
      assert.ok(guest);
      assert.ok(
        guest.name.length <= 32,
        `ROOM_JOIN playerName must be <= 32 chars, got ${guest.name.length}`
      );
    }
  });
});
