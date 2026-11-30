import { createServer, type IncomingMessage } from 'http';
import { parse } from 'url';
import { existsSync } from 'fs';
import { join } from 'path';
import next from 'next';
import { WebSocketServer, type WebSocket } from 'ws';
import { getRoomManager } from './server/room-manager';
import {
  MAX_WS_PER_IP,
  REMOTE_IP_HEADER,
  isAllowedOrigin,
  normalizeRemoteIp,
  resolveClientIpFromNodeRequest
} from './server/security';

const parsedPort = Number.parseInt(process.env.PORT || '3000', 10);
const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 3000;
const dev = process.env.NODE_ENV !== 'production';

const hasCompleteBuild = (): boolean =>
  existsSync(join(process.cwd(), '.next', 'BUILD_ID')) &&
  existsSync(join(process.cwd(), '.next', 'server', 'app-paths-manifest.json')) &&
  existsSync(join(process.cwd(), '.next', 'server', 'pages-manifest.json'));

if (!dev && !hasCompleteBuild()) {
  console.error(
    '[server] Missing production build in .next/. Run "npm run build" before "npm run start".'
  );
  process.exit(1);
}

const app = next({ dev });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    const roomManager = getRoomManager();
    const wsConnectionsPerIp = new Map<string, number>();

    const server = createServer((req, res) => {
      const parsedUrl = parse(req.url || '/', true);
      // Unconditionally overwrite internal remote IP header so clients cannot spoof it
      req.headers[REMOTE_IP_HEADER] = normalizeRemoteIp(req.socket.remoteAddress);

      Promise.resolve(handle(req, res, parsedUrl)).catch(() => {
        if (!res.headersSent) {
          res.statusCode = 503;
          res.end();
        }
      });
    });

    const wss = new WebSocketServer({
      noServer: true,
      maxPayload: 16 * 1024 // 16KB hard buffer cap for WS frames
    });

    wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
      const clientIp = resolveClientIpFromNodeRequest(req);
      roomManager.handleConnection(ws, clientIp);
    });

    server.on('upgrade', (req, socket, head) => {
      const { pathname } = parse(req.url || '/');
      if (pathname === '/api/ws') {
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
              forwardedHost: forwardedHostHeader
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
      } else if (!pathname?.startsWith('/_next')) {
        socket.destroy();
      }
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
      console.log(`> Xiangqi Full-Stack Ready on http://0.0.0.0:${port}`);
    });
  })
  .catch((err) => {
    console.error('[server] Failed to start server:', err);
    process.exit(1);
  });
