import { createServer } from 'http';
import { parse } from 'url';
import { getRoomManager } from './room-manager';
import { attachWebSocketUpgrade, installGracefulShutdown } from './ws-upgrade';
import { logEvent, resolveRequestId } from './logger';

const parsedPort = Number.parseInt(process.env.PORT || '8080', 10);
const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 8080;
const dev = process.env.NODE_ENV !== 'production';

const WS_HTTP_SECURITY_HEADERS = {
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin'
} as const;

const roomManager = getRoomManager();

const server = createServer((req, res) => {
  const requestId = resolveRequestId(req.headers['x-request-id']);
  const { pathname } = parse(req.url || '/');
  if (req.method === 'GET' && (pathname === '/health' || pathname === '/')) {
    res.writeHead(200, {
      ...WS_HTTP_SECURITY_HEADERS,
      'X-Request-Id': requestId
    });
    res.end(JSON.stringify({ status: 'ok', service: 'cotuongonl-ws' }));
    return;
  }

  res.writeHead(404, {
    ...WS_HTTP_SECURITY_HEADERS,
    'X-Request-Id': requestId
  });
  res.end(JSON.stringify({ error: 'Not Found', code: 'NOT_FOUND' }));
});

server.requestTimeout = 30_000;
server.headersTimeout = 15_000;
server.keepAliveTimeout = 65_000;
server.maxRequestsPerSocket = 1000;

const wss = attachWebSocketUpgrade({
  server,
  roomManager,
  dev,
});

installGracefulShutdown(server, wss, roomManager);

server.listen(port, '0.0.0.0', () => {
  logEvent('info', 'server.listening', { port, path: '/api/ws' }, 'cotuongonl-ws');
});
