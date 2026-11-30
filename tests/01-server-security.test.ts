import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import WebSocket from 'ws';
import { MAX_HTTP_BODY_BYTES, MAX_WS_PER_IP } from '../server/security';
import type { ServerMessage } from '../lib/multiplayer-types';
import {
  rawHttpRequest,
  startProductionServer,
  type StartedServer
} from './helpers/server-harness';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function getHeaderString(
  headers: Record<string, string | string[] | undefined>,
  name: string
): string | undefined {
  const val = headers[name.toLowerCase()];
  if (Array.isArray(val)) return val.join(', ');
  return val;
}

async function openWs(
  url: string,
  origin?: string
): Promise<{ ws?: WebSocket; rejectedStatus?: number }> {
  return new Promise((resolve, reject) => {
    const headers: Record<string, string> = {};
    if (origin !== undefined) {
      headers.Origin = origin;
    }
    const ws = new WebSocket(url, { headers });
    let settled = false;

    ws.once('open', () => {
      if (settled) return;
      settled = true;
      resolve({ ws });
    });

    ws.once('unexpected-response', (_req, res) => {
      if (settled) return;
      settled = true;
      res.resume();
      resolve({ rejectedStatus: res.statusCode ?? 0 });
    });

    ws.once('error', (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

async function wsPingPong(ws: WebSocket): Promise<ServerMessage> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('Timed out waiting for WS PONG'));
    }, 3_000);
    timer.unref();

    ws.once('message', (data) => {
      clearTimeout(timer);
      resolve(JSON.parse(data.toString('utf8')) as ServerMessage);
    });

    ws.send(JSON.stringify({ type: 'PING' }));
  });
}

async function closeWsCleanly(ws: WebSocket): Promise<void> {
  if (ws.readyState === WebSocket.CLOSED) {
    return;
  }
  await new Promise<void>((resolve) => {
    const timer = setTimeout(() => {
      ws.terminate();
      resolve();
    }, 2_000);
    timer.unref();
    ws.once('close', () => {
      clearTimeout(timer);
      resolve();
    });
    ws.close();
  });
}

describe('Suite 01: Live Production Server Security, /fonts/ & HTTP/WS Headers', () => {
  let srv: StartedServer;

  before(async () => {
    srv = await startProductionServer();
  });

  after(async () => {
    if (srv) {
      await srv.stop();
    }
  });

  test('T1/P-1: blocks raw HTTP /fonts/ path traversal for package.json and .env.example', async () => {
    const pkgRes = await rawHttpRequest({
      port: srv.port,
      method: 'GET',
      path: '/fonts/../../package.json'
    });
    assert.ok(
      [400, 403, 404].includes(pkgRes.status),
      `Expected 400/403/404 for /fonts/../../package.json, got ${pkgRes.status}`
    );
    assert.equal(pkgRes.body.includes('"dependencies"'), false, 'package.json content must not leak');
    assert.equal(pkgRes.body.includes('ai-studio-applet'), false, 'package.json metadata must not leak');

    const envRes = await rawHttpRequest({
      port: srv.port,
      method: 'GET',
      path: '/fonts/../../.env.example'
    });
    assert.ok(
      [400, 403, 404].includes(envRes.status),
      `Expected 400/403/404 for /fonts/../../.env.example, got ${envRes.status}`
    );
    assert.equal(envRes.body.includes('APP_URL'), false, '.env.example content must not leak');
  });

  test('T1/P-1: handles GET /fonts/ without EISDIR crash and keeps serving GET / as 200', async () => {
    const rawSlash = await rawHttpRequest({
      port: srv.port,
      method: 'GET',
      path: '/fonts/'
    });
    if (rawSlash.status === 308 || rawSlash.status === 301 || rawSlash.status === 307) {
      const location = getHeaderString(rawSlash.headers, 'location');
      assert.equal(location, '/fonts', 'Trailing-slash redirect must point to /fonts');
      const followed = await rawHttpRequest({
        port: srv.port,
        method: 'GET',
        path: '/fonts'
      });
      assert.equal(followed.status, 404, 'GET /fonts must return 404');
    } else {
      assert.equal(rawSlash.status, 404, 'GET /fonts/ must resolve to 404 without crashing');
    }

    const fetched = await fetch(`${srv.baseUrl}/fonts/`);
    assert.equal(fetched.status, 404, 'fetch GET /fonts/ must resolve to 404');

    const home = await rawHttpRequest({
      port: srv.port,
      method: 'GET',
      path: '/'
    });
    assert.equal(home.status, 200, 'Server must remain healthy and return 200 on GET / after GET /fonts/');
  });

  test('T1/P-1: serves /fonts/iansui-subset.woff2 with 200, immutable cache headers, and nosniff', async () => {
    const fontRes = await rawHttpRequest({
      port: srv.port,
      method: 'GET',
      path: '/fonts/iansui-subset.woff2'
    });
    assert.equal(fontRes.status, 200);
    assert.ok(fontRes.bodyBuffer.length > 0, 'Font file must be non-empty');

    const cacheControl = getHeaderString(fontRes.headers, 'cache-control') ?? '';
    assert.ok(cacheControl.includes('public'), `Expected public in Cache-Control, got "${cacheControl}"`);
    assert.ok(
      cacheControl.includes('max-age=31536000'),
      `Expected max-age=31536000 in Cache-Control, got "${cacheControl}"`
    );
    assert.ok(cacheControl.includes('immutable'), `Expected immutable in Cache-Control, got "${cacheControl}"`);
    assert.equal(
      getHeaderString(fontRes.headers, 'x-content-type-options'),
      'nosniff',
      'Font route must include X-Content-Type-Options: nosniff'
    );
  });

  test('Phase 0 baseline security headers on GET / and Cache-Control: no-store on POST /api/mp', async () => {
    const home = await rawHttpRequest({
      port: srv.port,
      method: 'GET',
      path: '/'
    });
    assert.equal(home.status, 200);
    assert.equal(getHeaderString(home.headers, 'x-content-type-options'), 'nosniff');

    const csp = getHeaderString(home.headers, 'content-security-policy') ?? '';
    assert.ok(csp.includes("default-src 'self'"), `Expected default-src 'self' in CSP, got "${csp}"`);
    assert.ok(csp.includes("object-src 'none'"), `Expected object-src 'none' in CSP, got "${csp}"`);
    assert.ok(getHeaderString(home.headers, 'referrer-policy'), 'Referrer-Policy must be set');
    assert.ok(getHeaderString(home.headers, 'cross-origin-opener-policy'), 'COOP must be set');
    assert.ok(getHeaderString(home.headers, 'permissions-policy'), 'Permissions-Policy must be set');

    const mp = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      path: '/api/mp',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ clientId: 'hdr_check_client_01', messages: [{ type: 'PING' }] })
    });
    assert.equal(mp.status, 200);
    assert.equal(getHeaderString(mp.headers, 'cache-control'), 'no-store');
  });

  test('Phase 3 (M4 T9/P-18): hardened production security headers on GET / (HSTS, X-Frame-Options, strict CSP)', async () => {
    const home = await rawHttpRequest({
      port: srv.port,
      method: 'GET',
      path: '/'
    });
    assert.equal(home.status, 200);

    const hsts = getHeaderString(home.headers, 'strict-transport-security') ?? '';
    assert.ok(
      /max-age=[1-9]\d*/i.test(hsts),
      `Expected Strict-Transport-Security with positive max-age (> 0), got "${hsts}"`
    );

    const xfo = (getHeaderString(home.headers, 'x-frame-options') ?? '').toUpperCase();
    assert.equal(xfo, 'SAMEORIGIN', `Expected X-Frame-Options: SAMEORIGIN, got "${xfo}"`);

    const csp = getHeaderString(home.headers, 'content-security-policy') ?? '';
    assert.equal(csp.includes("'unsafe-eval'"), false, 'Production CSP must omit unsafe-eval');
    assert.equal(csp.includes('*.run.app'), false, 'Production CSP must omit wildcard *.run.app');

    const connectDirective = csp
      .split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith('connect-src'));
    assert.ok(connectDirective, 'Production CSP must declare connect-src');
    const connectTokens = connectDirective.split(/\s+/).slice(1);
    assert.equal(
      connectTokens.includes('ws:'),
      false,
      `Production connect-src must omit plaintext ws:, got "${connectDirective}"`
    );
  });

  test('T4/T5/P-6: live POST /api/mp enforces clientId, Origin, 16KB body cap (Content-Length & chunked), and batch <= 10', async () => {
    const noClientId = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      path: '/api/mp',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ messages: [{ type: 'PING' }] })
    });
    assert.equal(noClientId.status, 400);

    const shortClientId = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      path: '/api/mp',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ clientId: 'anon', messages: [{ type: 'PING' }] })
    });
    assert.equal(shortClientId.status, 400);

    const evilOrigin = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      path: '/api/mp',
      headers: {
        'content-type': 'application/json',
        Origin: 'https://evil.example'
      },
      body: JSON.stringify({ clientId: 'live_mp_client_001', messages: [{ type: 'PING' }] })
    });
    assert.equal(evilOrigin.status, 403);

    const nullOrigin = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      path: '/api/mp',
      headers: {
        'content-type': 'application/json',
        Origin: 'null'
      },
      body: JSON.stringify({ clientId: 'live_mp_client_002', messages: [{ type: 'PING' }] })
    });
    assert.equal(nullOrigin.status, 403);

    const absentOrigin = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      path: '/api/mp',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ clientId: 'live_mp_client_003', messages: [{ type: 'PING' }] })
    });
    assert.equal(absentOrigin.status, 200);
    const absentJson = JSON.parse(absentOrigin.body) as { messages: ServerMessage[] };
    assert.deepEqual(absentJson.messages, [{ type: 'PONG' }]);

    const sameOrigin = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      path: '/api/mp',
      headers: {
        'content-type': 'application/json',
        Origin: srv.baseUrl
      },
      body: JSON.stringify({ clientId: 'live_mp_client_004', messages: [{ type: 'PING' }] })
    });
    assert.equal(sameOrigin.status, 200);
    const sameJson = JSON.parse(sameOrigin.body) as { messages: ServerMessage[] };
    assert.deepEqual(sameJson.messages, [{ type: 'PONG' }]);

    const overCapPayload = JSON.stringify({
      clientId: 'live_mp_client_005',
      messages: [{ type: 'CHAT_SEND', text: 'A'.repeat(MAX_HTTP_BODY_BYTES + 256) }]
    });
    const overCl = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      path: '/api/mp',
      headers: { 'content-type': 'application/json' },
      body: overCapPayload
    });
    assert.equal(overCl.status, 413);

    const chunkedOver = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      path: '/api/mp',
      headers: { 'content-type': 'application/json' },
      chunkedChunks: [
        '{"clientId":"live_mp_client_006","messages":[{"type":"CHAT_SEND","text":"',
        'B'.repeat(8_192),
        'C'.repeat(8_400),
        '"}]}'
      ]
    });
    assert.equal(chunkedOver.status, 413);

    const overBatch = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      path: '/api/mp',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        clientId: 'live_mp_client_007',
        messages: Array.from({ length: 11 }, () => ({ type: 'PING' }))
      })
    });
    assert.equal(overBatch.status, 400);
  });

  test('T5/P-6: live WS /api/ws enforces Origin allowlist, PING->PONG, and MAX_WS_PER_IP=20 cap', async () => {
    const evilWs = await openWs(srv.wsUrl, 'https://evil.example');
    assert.equal(evilWs.rejectedStatus, 403, 'Disallowed WS Origin must return 403');

    const nullWs = await openWs(srv.wsUrl, 'null');
    assert.equal(nullWs.rejectedStatus, 403, 'Null WS Origin must return 403');

    const crossPortWs = await openWs(srv.wsUrl, 'http://127.0.0.1:1');
    assert.equal(crossPortWs.rejectedStatus, 403, 'Production WS must reject cross-port loopback Origin');

    const openedSockets: WebSocket[] = [];
    try {
      const sameOriginConn = await openWs(srv.wsUrl, srv.baseUrl);
      assert.ok(sameOriginConn.ws, 'Same-origin WS must connect');
      openedSockets.push(sameOriginConn.ws);
      assert.deepEqual(await wsPingPong(sameOriginConn.ws), { type: 'PONG' });

      const noOriginConn = await openWs(srv.wsUrl);
      assert.ok(noOriginConn.ws, 'Absent-Origin WS must connect');
      openedSockets.push(noOriginConn.ws);
      assert.deepEqual(await wsPingPong(noOriginConn.ws), { type: 'PONG' });

      while (openedSockets.length < MAX_WS_PER_IP) {
        const nextConn = await openWs(srv.wsUrl, srv.baseUrl);
        assert.ok(
          nextConn.ws,
          `WS connection #${openedSockets.length + 1} (<= ${MAX_WS_PER_IP}) must succeed`
        );
        openedSockets.push(nextConn.ws);
      }

      const twentyFirst = await openWs(srv.wsUrl, srv.baseUrl);
      assert.equal(
        twentyFirst.rejectedStatus,
        429,
        `WS connection #${MAX_WS_PER_IP + 1} from same IP must return 429`
      );

      const closedSocket = openedSockets.pop();
      assert.ok(closedSocket);
      await closeWsCleanly(closedSocket);
      await sleep(50);

      const recovered = await openWs(srv.wsUrl, srv.baseUrl);
      assert.ok(recovered.ws, 'Closing one WS must free a slot for reconnection');
      openedSockets.push(recovered.ws);
      assert.deepEqual(await wsPingPong(recovered.ws), { type: 'PONG' });
    } finally {
      await Promise.all(openedSockets.map((ws) => closeWsCleanly(ws)));
    }
  });

  // MUST REMAIN LAST: exhausts the live server's shared 127.0.0.1 IP rate-limit bucket.
  test('T4/P-6 (LAST): live POST /api/mp enforces per-client (20/s) and per-IP (60/s) 429 + Retry-After: 1', async () => {
    // Wait for a fresh 1-second rate-limit window before exact count assertions.
    await sleep(1_100);

    const singleClientId = 'live_rl_client_single_01';
    for (let batch = 0; batch < 2; batch += 1) {
      const res = await rawHttpRequest({
        port: srv.port,
        method: 'POST',
        path: '/api/mp',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          clientId: singleClientId,
          messages: Array.from({ length: 10 }, () => ({ type: 'PING' }))
        })
      });
      assert.equal(res.status, 200, `Per-client batch ${batch + 1} (<= 20/s) must return 200`);
    }

    const client21st = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      path: '/api/mp',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        clientId: singleClientId,
        messages: [{ type: 'PING' }]
      })
    });
    assert.equal(client21st.status, 429, '21st message for same client within 1s must return 429');
    assert.equal(getHeaderString(client21st.headers, 'retry-after'), '1');

    // Wait for a fresh 1-second window so per-IP 60/s count starts strictly at 0.
    await sleep(1_100);

    for (let i = 0; i < 6; i += 1) {
      const res = await rawHttpRequest({
        port: srv.port,
        method: 'POST',
        path: '/api/mp',
        headers: {
          'content-type': 'application/json',
          'x-xiangqi-remote-ip': `198.51.100.${i + 1}`
        },
        body: JSON.stringify({
          clientId: `live_rl_ip_client_${String(i).padStart(2, '0')}`,
          messages: Array.from({ length: 10 }, () => ({ type: 'PING' }))
        })
      });
      assert.equal(res.status, 200, `Per-IP batch ${i + 1} (<= 60/s across distinct clients) must return 200`);
    }

    const ip61st = await rawHttpRequest({
      port: srv.port,
      method: 'POST',
      path: '/api/mp',
      headers: {
        'content-type': 'application/json',
        'x-xiangqi-remote-ip': '198.51.100.99'
      },
      body: JSON.stringify({
        clientId: 'live_rl_ip_client_06',
        messages: [{ type: 'PING' }]
      })
    });
    assert.equal(
      ip61st.status,
      429,
      '61st message from same IP across distinct clients (ignoring spoofed x-xiangqi-remote-ip) must return 429'
    );
    assert.equal(getHeaderString(ip61st.headers, 'retry-after'), '1');
  });
});
