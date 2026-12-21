import { createServer } from 'http';
import { parse } from 'url';
import { existsSync } from 'fs';
import { join } from 'path';
import next from 'next';
import { getRoomManager } from './server/room-manager';
import { REMOTE_IP_HEADER, normalizeRemoteIp } from './server/security';
import { attachWebSocketUpgrade, installGracefulShutdown } from './server/ws-upgrade';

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
    (globalThis as { __xiangqiCustomServer?: boolean }).__xiangqiCustomServer = true;
    const roomManager = getRoomManager();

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

    server.requestTimeout = 30_000;
    server.headersTimeout = 15_000;
    server.keepAliveTimeout = 65_000;
    server.maxRequestsPerSocket = 1000;

    const wss = attachWebSocketUpgrade({
      server,
      roomManager,
      dev,
      ignorePathPrefixes: ['/_next']
    });

    installGracefulShutdown(server, wss, roomManager);

    server.listen(port, '0.0.0.0', () => {
      console.log(`> Xiangqi Full-Stack Ready on http://0.0.0.0:${port}`);
    });
  })
  .catch((err) => {
    console.error('[server] Failed to start server:', err);
    process.exit(1);
  });
