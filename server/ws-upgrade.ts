import type { IncomingMessage, Server } from 'http';
import { parse } from 'url';
import { WebSocketServer, type WebSocket } from 'ws';
import type { RoomManager } from './room-manager';
import {
  MAX_WS_PER_IP,
  extractTrustedForwardedHost,
  isAllowedOrigin,
  resolveClientIpFromNodeRequest
} from './security';
import { logEvent } from './logger';

const WS_MAX_PAYLOAD_BYTES = 16 * 1024; // 16KB hard buffer cap for WS frames
const SHUTDOWN_TIMEOUT_MS = 5000;

export interface AttachWebSocketUpgradeOptions {
  server: Server;
  roomManager: RoomManager;
  dev: boolean;
  /** Optional path prefixes (e.g. '/_next') to leave unhandled instead of destroying the socket. */
  ignorePathPrefixes?: string[];
}

export function attachWebSocketUpgrade({
  server,
  roomManager,
  dev,
  ignorePathPrefixes = []
}: AttachWebSocketUpgradeOptions): WebSocketServer {
  const wsConnectionsPerIp = new Map<string, number>();

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: WS_MAX_PAYLOAD_BYTES
  });

  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const clientIp = resolveClientIpFromNodeRequest(req);
    roomManager.handleConnection(ws, clientIp);
  });

  server.on('upgrade', (req, socket, head) => {
    const { pathname } = parse(req.url || '/');
    if (pathname !== '/api/ws') {
      if (ignorePathPrefixes.some((prefix) => pathname?.startsWith(prefix))) {
        return;
      }
      socket.destroy();
      return;
    }

    const originHeader = req.headers.origin;
    const hostHeader = typeof req.headers.host === 'string' ? req.headers.host : null;
    const forwardedHostHeader =
      process.env.TRUST_PROXY === '1' && process.env.TRUST_FORWARDED_HOST === '1'
        ? extractTrustedForwardedHost(req.headers['x-forwarded-host'])
        : null;
    const allowMissingOrigin = dev || process.env.ALLOW_MISSING_ORIGIN === '1';

    if (originHeader === undefined) {
      if (!allowMissingOrigin) {
        logEvent('warn', 'ws.upgrade_rejected', { status: 403, reason: 'missing_origin' }, 'cotuongonl-ws');
        if (socket.writable) {
          socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
        }
        socket.destroy();
        return;
      }
    } else if (
      typeof originHeader !== 'string' ||
      !isAllowedOrigin(originHeader, hostHeader, {
        isDev: dev,
        forwardedHost: forwardedHostHeader
      })
    ) {
      logEvent('warn', 'ws.upgrade_rejected', { status: 403, reason: 'disallowed_origin' }, 'cotuongonl-ws');
      if (socket.writable) {
        socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      }
      socket.destroy();
      return;
    }

    const clientIp = resolveClientIpFromNodeRequest(req) ?? 'unknown';
    const activeCount = wsConnectionsPerIp.get(clientIp) || 0;
    if (activeCount >= MAX_WS_PER_IP) {
      logEvent('warn', 'ws.upgrade_rejected', { status: 429, reason: 'max_connections_per_ip', active: activeCount }, 'cotuongonl-ws');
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

  return wss;
}

export function installGracefulShutdown(
  server: Server,
  wss: WebSocketServer,
  roomManager: RoomManager,
  timeoutMs: number = SHUTDOWN_TIMEOUT_MS
): void {
  let shuttingDown = false;

  server.prependListener('upgrade', (_req, socket) => {
    if (!shuttingDown) return;
    if (socket.writable) {
      socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
    }
    socket.destroy();
  });

  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logEvent('info', 'server.shutdown_started', { signal, active_ws: wss.clients.size }, 'cotuongonl-ws');

    const forceExitTimer = setTimeout(() => {
      logEvent('error', 'server.shutdown_forced_timeout', { timeout_ms: timeoutMs }, 'cotuongonl-ws');
      roomManager.destroy();
      server.closeAllConnections?.();
      process.exit(1);
    }, timeoutMs);
    forceExitTimer.unref?.();

    const closeServer = new Promise<void>((resolve) => {
      server.close(() => resolve());
    });

    for (const client of wss.clients) {
      try {
        client.close(1001, 'Server shutting down');
      } catch {
        // Ignore already-closed clients
      }
    }

    const closeWss = new Promise<void>((resolve) => {
      wss.close(() => resolve());
    });

    Promise.allSettled([roomManager.flushPendingWrites(), closeWss, closeServer]).finally(() => {
      roomManager.destroy();
      server.closeAllConnections?.();
      clearTimeout(forceExitTimer);
      logEvent('info', 'server.shutdown_completed', { signal }, 'cotuongonl-ws');
      process.exit(0);
    });
  };

  process.once('SIGTERM', () => shutdown('SIGTERM'));
  process.once('SIGINT', () => shutdown('SIGINT'));
}
