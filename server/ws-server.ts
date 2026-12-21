import { createServer } from 'http';
import { parse } from 'url';
import { getRoomManager } from './room-manager';
import { attachWebSocketUpgrade, installGracefulShutdown } from './ws-upgrade';

const parsedPort = Number.parseInt(process.env.PORT || '8080', 10);
const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 8080;
const dev = process.env.NODE_ENV !== 'production';

const roomManager = getRoomManager();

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
  console.log(`> Xiangqi Standalone WS Server Ready on http://0.0.0.0:${port}/api/ws`);
});
