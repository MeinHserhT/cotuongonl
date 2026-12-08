import type { ClientMessage, ServerMessage } from '../../lib/multiplayer-types';
import { type ClientSocket, MAX_HTTP_CLIENTS } from '../security';
import {
  HTTP_CLIENT_TTL_MS,
  HTTP_OUTBOX_MAX_LENGTH,
  ROOM_SCOPED_SERVER_MESSAGE_TYPES
} from './room-types';

export interface HttpClientEntry {
  socket: ClientSocket;
  outbox: ServerMessage[];
  lastSeen: number;
}

export function hasRoomExitInBatch(
  messages: ClientMessage[],
  currentSessionRoomCode?: string
): boolean {
  return messages.some((m) => {
    if (!m || typeof m !== 'object' || Array.isArray(m)) return false;
    const rec = m as { type?: unknown; roomCode?: unknown };
    if (rec.type === 'ROOM_LEAVE' || rec.type === 'ROOM_CREATE') return true;
    if (rec.type === 'ROOM_JOIN' && currentSessionRoomCode) {
      const targetCode =
        typeof rec.roomCode === 'string' ? rec.roomCode.trim().toUpperCase() : '';
      return targetCode.length > 0 && targetCode !== currentSessionRoomCode;
    }
    return false;
  });
}

export class HttpClientStore {
  private readonly clients = new Map<string, HttpClientEntry>();
  private readonly socketToClientId = new WeakMap<ClientSocket, string>();

  public isHttpSocket(ws: ClientSocket): boolean {
    return this.socketToClientId.has(ws);
  }

  public getClientId(ws: ClientSocket): string | undefined {
    return this.socketToClientId.get(ws);
  }

  public getSocket(clientId: string): ClientSocket | undefined {
    return this.clients.get(clientId)?.socket;
  }

  public getOrCreateClient(
    clientId: string,
    now: number,
    onEvict: (evictedClientId: string, evictedSocket: ClientSocket) => void
  ): HttpClientEntry {
    let client = this.clients.get(clientId);
    if (!client) {
      while (this.clients.size >= MAX_HTTP_CLIENTS) {
        const oldest = this.clients.entries().next().value;
        if (!oldest) break;
        const [oldestId, oldestClient] = oldest;
        this.clients.delete(oldestId);
        onEvict(oldestId, oldestClient.socket);
      }

      const outbox: ServerMessage[] = [];
      const pushToOutbox = (msg: ServerMessage) => {
        outbox.push(msg);
        if (outbox.length > HTTP_OUTBOX_MAX_LENGTH) {
          outbox.shift();
        }
      };

      const socket: ClientSocket = {
        sendObject: (msg: object) => {
          pushToOutbox(msg as ServerMessage);
        },
        send: (data: string) => {
          try {
            pushToOutbox(JSON.parse(data) as ServerMessage);
          } catch {
            // Ignore malformed internal serialization.
          }
        }
      };

      this.socketToClientId.set(socket, clientId);
      client = { socket, outbox, lastSeen: now };
      this.clients.set(clientId, client);
      return client;
    }

    client.lastSeen = now;
    // Re-insert so Map iteration order tracks least-recently-seen clients.
    this.clients.delete(clientId);
    this.clients.set(clientId, client);
    return client;
  }

  public evictStaleClients(
    now: number,
    onEvict: (clientId: string, socket: ClientSocket) => void
  ): void {
    for (const [clientId, client] of this.clients.entries()) {
      if (now - client.lastSeen > HTTP_CLIENT_TTL_MS) {
        this.clients.delete(clientId);
        onEvict(clientId, client.socket);
      }
    }
  }

  public pruneRoomScopedOutbox(ws: ClientSocket): void {
    const clientId = this.socketToClientId.get(ws);
    if (!clientId) return;
    const client = this.clients.get(clientId);
    if (!client || client.outbox.length === 0) return;

    let writeIdx = 0;
    for (let i = 0; i < client.outbox.length; i++) {
      if (!ROOM_SCOPED_SERVER_MESSAGE_TYPES.has(client.outbox[i].type)) {
        client.outbox[writeIdx++] = client.outbox[i];
      }
    }
    client.outbox.length = writeIdx;
  }

  public drainOutbox(client: HttpClientEntry): ServerMessage[] {
    const drained = [...client.outbox];
    client.outbox.length = 0;
    return drained;
  }

  public clear(): void {
    this.clients.clear();
  }
}
