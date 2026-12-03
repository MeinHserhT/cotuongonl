import { createServer, type IncomingMessage } from 'http';
import { parse } from 'url';
import { WebSocketServer, type WebSocket } from 'ws';
import { getRoomManager } from './room-manager';
import {
  MAX_WS_PER_IP,
  REMOTE_IP_HEADER,
  isAllowedOrigin,
  normalizeRemoteIp,
  resolveClientIpFromNodeRequest,
} from './security';

const parsedPort = Number.parseInt(process.env.PORT || '8080', 10);
const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 8080;
const dev = process.env.NODE_ENV !== 'production';

const roomManager = getRoomManager();
const wsConnectionsPerIp = new Map<string, number>();

const server = createServer((req, res) => {
  const { pathname } = parse(req.url || '/');
  if (req.method === 'GET' && (pathname === '/health' || pathname === '/')) {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
    res.end(JSON.stringify({ status: 'ok', service: 'cotuongonl-ws' }));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error: 'Not Found' }));
});

const wss = new WebSocketServer({
  noServer: true,
  maxPayload: 16 * 1024, // 16KB hard buffer cap for WS frames
});

wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
  const clientIp = resolveClientIpFromNodeRequest(req);
  roomManager.handleConnection(ws, clientIp);
});

server.on('upgrade', (req, socket, head) => {
  // Unconditionally overwrite internal remote IP header so clients cannot spoof it
  req.headers[REMOTE_IP_HEADER] = normalizeRemoteIp(req.socket.remoteAddress);

  const { pathname } = parse(req.url || '/');
  if (pathname !== '/api/ws') {
    socket.destroy();
    return;
  }

  const originHeader = req.headers.origin;
  const hostHeader = typeof req.headers.host === 'string' ? req.headers.host : null;
  const forwardedHostHeader =
    process.env.TRUST_PROXY === '1' && typeof req.headers['x-forwarded-host'] === 'string'
      ? req.headers['x-forwarded-host'].split(',')[0]?.trim() || null
      : null;

  if (
    originHeader !== undefined &&
    (typeof originHeader !== 'string' ||
      !isAllowedOrigin(originHeader, hostHeader, {
        isDev: dev,
        forwardedHost: forwardedHostHeader,
      }))
  ) {
    if (socket.writable) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
    }
    socket.destroy();
    return;
  }

  const clientIp = resolveClientIpFromNodeRequest(req) ?? 'unknown';
  const activeCount = wsConnectionsPerIp.get(clientIp) || 0;
  if (activeCount >= MAX_WS_PER_IP) {
    if (socket.writable) {
      socket.write('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n');
    }
    socket.destroy();
    return;
  }

  wsConnectionsPerIp.set(clientIp, activeCount + 1);
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    const current = wsConnectionsPerIp.get(clientIp) || 0;
    if (current <= 1) {
      wsConnectionsPerIp.delete(clientIp);
    } else {
      wsConnectionsPerIp.set(clientIp, current - 1);
    }
  };

  socket.once('close', release);
  socket.once('error', release);

  wss.handleUpgrade(req, socket, head, (ws) => {
    ws.once('close', release);
    ws.once('error', release);
    wss.emit('connection', ws, req);
  });
});

const shutdown = () => {
  roomManager.destroy();
  wss.close();
  server.closeAllConnections?.();
  server.close(() => process.exit(0));
};
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);

server.listen(port, '0.0.0.0', () => {
  console.log(`> Xiangqi Standalone WS Server Ready on http://0.0.0.0:${port}/api/ws`);
});
