import { CLIENT_ID_REGEX } from '@/lib/multiplayer-types';
import type { PieceColor } from '@/lib/xiangqi-types';
import {
  CLIENT_ID_STORAGE_KEY,
  ONLINE_SESSION_STORAGE_KEY,
  SESSION_MAX_AGE_MS,
  type ActiveSession
} from './socket-types';

let cachedClientId: string | null = null;

function isValidStoredClientId(value: string | null): value is string {
  return (
    typeof value === 'string' &&
    CLIENT_ID_REGEX.test(value) &&
    !value.startsWith('cid_')
  );
}

function generateClientId(): string {
  const cryptoObj = typeof globalThis !== 'undefined' ? globalThis.crypto : undefined;
  if (cryptoObj && typeof cryptoObj.randomUUID === 'function') {
    return cryptoObj.randomUUID();
  }
  if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  const timePart = Date.now().toString(36);
  const perfPart =
    typeof performance !== 'undefined' && typeof performance.now === 'function'
      ? Math.floor(performance.now() * 1000).toString(36)
      : '0';
  return `id_${timePart}_${perfPart}`.padEnd(16, '0');
}

export function getOrCreateClientId(): string {
  if (typeof window === 'undefined') {
    return generateClientId();
  }
  if (cachedClientId) {
    return cachedClientId;
  }

  try {
    const existing = window.sessionStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (isValidStoredClientId(existing)) {
      cachedClientId = existing;
      return existing;
    }
  } catch {
    // sessionStorage unavailable in restricted or private browser contexts
  }

  const generated = generateClientId();
  cachedClientId = generated;

  try {
    window.sessionStorage.setItem(CLIENT_ID_STORAGE_KEY, generated);
  } catch {
    // Module-level cache keeps clientId stable for this page session
  }

  return generated;
}

export function saveOnlineSession(
  roomCode: string,
  token: string,
  color: PieceColor,
  spectator = false,
  playerName = 'Kỳ thủ'
): void {
  try {
    sessionStorage.setItem(
      ONLINE_SESSION_STORAGE_KEY,
      JSON.stringify({
        roomCode,
        token,
        color,
        spectator,
        playerName,
        timestamp: Date.now()
      })
    );
  } catch {
    // Ignore storage quota or restricted context errors
  }
}

export function clearOnlineSession(): void {
  try {
    sessionStorage.removeItem(ONLINE_SESSION_STORAGE_KEY);
    localStorage.removeItem(ONLINE_SESSION_STORAGE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

export function readStoredOnlineSession(fallbackPlayerName: string): ActiveSession | null {
  if (typeof window === 'undefined') return null;

  try {
    const saved = sessionStorage.getItem(ONLINE_SESSION_STORAGE_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved) as {
      roomCode?: unknown;
      token?: unknown;
      spectator?: unknown;
      playerName?: unknown;
      timestamp?: unknown;
    };
    if (
      typeof parsed.roomCode === 'string' &&
      parsed.roomCode.trim().length > 0 &&
      typeof parsed.token === 'string' &&
      parsed.token.trim().length > 0 &&
      typeof parsed.timestamp === 'number' &&
      Date.now() - parsed.timestamp < SESSION_MAX_AGE_MS
    ) {
      return {
        roomCode: parsed.roomCode.trim().toUpperCase(),
        playerToken: parsed.token.trim(),
        isSpectator: Boolean(parsed.spectator),
        playerName:
          typeof parsed.playerName === 'string' && parsed.playerName.trim().length > 0
            ? parsed.playerName.trim()
            : fallbackPlayerName || 'Kỳ thủ'
      };
    }
    clearOnlineSession();
  } catch {
    // Ignore malformed session storage payloads
  }
  return null;
}

export function hasStoredOnlineSessionOrRoomParam(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return Boolean(
      sessionStorage.getItem(ONLINE_SESSION_STORAGE_KEY) ||
        window.location.search.includes('room=')
    );
  } catch {
    return false;
  }
}
