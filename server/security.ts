import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { REACTION_COOLDOWN_MS, isValidReactionId } from '../lib/game-reactions';
import {
  MAX_DISPLAY_NAME_LENGTH,
  isSafeFirestoreUid,
  sanitizeChatText,
  sanitizeDisplayName
} from '../lib/input-security';
import { CLIENT_ID_REGEX, type ClientMessage } from '../lib/multiplayer-types';
import type { GameVariant } from '../lib/xiangqi-types';

export { CLIENT_ID_REGEX, REACTION_COOLDOWN_MS, isSafeFirestoreUid, sanitizeChatText, sanitizeDisplayName };

export const REMOTE_IP_HEADER = 'x-xiangqi-remote-ip';
export const MAX_HTTP_BODY_BYTES = 16384;
export const MAX_HTTP_BATCH_SIZE = 10;
export const MAX_WS_PAYLOAD_BYTES = 8192;
export const MAX_WS_PER_IP = 20;
export const RATE_LIMIT_CLIENT_PER_SEC = 20;
export const RATE_LIMIT_IP_PER_SEC = 60;
export const RATE_LIMIT_WINDOW_MS = 1000;
export const RATE_LIMIT_MAX_BUCKETS = 10000;
export const MAX_ROOMS = 500;
export const MAX_ROOMS_PER_IP = 3;
export const MAX_HTTP_CLIENTS = 2000;
export const MAX_HTTP_CLIENTS_PER_IP = 10;
export const MAX_SPECTATORS_PER_ROOM = 50;
export const MAX_LEADERBOARD_ENTRIES = 500;
export const MAX_CHAT_MESSAGES = 50;
export const ROOM_CODE_MAX_ATTEMPTS = 32;
export const MIN_PLAYER_ELO = 800;
export const MAX_PLAYER_ELO = 3000;
export const DEFAULT_PLAYER_ELO = 1200;
export const MIN_RANKED_PLIES = 6;
export const MAX_RANKED_PAIR_MATCHES_PER_HOUR = 3;
export const CHALLENGE_COOLDOWN_MS = 15_000;
export const MAX_ROOM_MOVES = 400;
export const NO_CAPTURE_DRAW_PLIES = 120;
export const MAX_PLAYER_NAME_LENGTH = MAX_DISPLAY_NAME_LENGTH;
export const MAX_ROOM_CODE_LENGTH = 12;
export const MAX_CHAT_TEXT_LENGTH = 160;
export const MAX_ID_TOKEN_LENGTH = 8192;
export const MAX_PLAYER_TOKEN_LENGTH = 128;
export const MAX_FRIENDS_PRESENCE_QUERY = 50;
export const FIREBASE_UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
export const CHALLENGE_ID_REGEX = /^[a-zA-Z0-9_-]{8,128}$/;
export const BEARER_HEADER_REGEX = /^Bearer[ \t]+(\S+)$/i;

const WS_READY_STATE_OPEN = 1;
const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ALLOWED_TRUSTED_IP_HEADERS = new Set([
  'cf-connecting-ip',
  'x-vercel-forwarded-for',
  'fly-client-ip',
  'x-forwarded-for'
]);

export interface ClientSocket {
  send(data: string): void;
  sendObject?(msg: object): void;
  readyState?: number;
}

/**
 * Constant-time token comparison backed by SHA-256 + crypto.timingSafeEqual
 * so secret token length or prefix timing cannot be leaked.
 */
export function safeTokenEquals(
  a: string | undefined | null,
  b: string | undefined | null
): boolean {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length === 0 || b.length === 0) {
    return false;
  }
  const digestA = createHash('sha256').update(a, 'utf8').digest();
  const digestB = createHash('sha256').update(b, 'utf8').digest();
  return timingSafeEqual(digestA, digestB);
}

/**
 * Extract a bounded Bearer token from an Authorization header without ReDoS backtracking.
 */
export function extractBearerToken(
  authHeader: string | null | undefined,
  maxTokenBytes: number = MAX_ID_TOKEN_LENGTH
): string | null {
  if (typeof authHeader !== 'string') return null;
  const trimmed = authHeader.trim();
  if (trimmed.length === 0 || trimmed.length > maxTokenBytes + 16) return null;
  const match = BEARER_HEADER_REGEX.exec(trimmed);
  const token = match?.[1];
  if (!token || token.length > maxTokenBytes) return null;
  return token;
}

/**
 * Stream-read an HTTP Request body with a hard UTF-8 byte cap before buffering into memory.
 */
export async function readBoundedUtf8Body(
  req: { body: ReadableStream<Uint8Array> | null },
  maxBytes: number
): Promise<{ ok: true; text: string } | { ok: false; status: 400 | 413 }> {
  const bodyStream = req.body;
  if (!bodyStream) {
    return { ok: true, text: '' };
  }

  const reader = bodyStream.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        try {
          await reader.cancel();
        } catch {
          // Ignore stream cancel errors
        }
        return { ok: false, status: 413 };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, status: 400 };
  } finally {
    try {
      reader.releaseLock();
    } catch {
      // Ignore if lock already released
    }
  }

  const combined = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    combined.set(chunk, offset);
    offset += chunk.byteLength;
  }

  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(combined);
    return { ok: true, text };
  } catch {
    return { ok: false, status: 400 };
  }
}

export function isValidClientId(value: unknown): value is string {
  return typeof value === 'string' && CLIENT_ID_REGEX.test(value);
}

export function normalizeRemoteIp(rawIp: string | undefined | null): string {
  if (typeof rawIp !== 'string') return 'unknown';
  let ip = rawIp.trim();
  if (!ip) return 'unknown';

  // If a comma-separated IP chain is passed, pick the rightmost non-empty entry
  // so client-prepended spoofed addresses cannot override the real peer IP.
  if (ip.includes(',')) {
    const parts = ip
      .split(',')
      .map((part) => part.trim())
      .filter((part) => part.length > 0);
    ip = parts.length > 0 ? parts[parts.length - 1] : '';
    if (!ip) return 'unknown';
  }

  // Strip IPv6 zone identifier (e.g. fe80::1%eth0)
  const zoneIdx = ip.indexOf('%');
  if (zoneIdx !== -1) {
    ip = ip.slice(0, zoneIdx);
  }

  // Strip bracketed IPv6 with optional port: [::1]:12345 -> ::1
  if (ip.startsWith('[')) {
    const closeIdx = ip.indexOf(']');
    if (closeIdx !== -1) {
      ip = ip.slice(1, closeIdx);
    }
  } else if (/^(\d{1,3}\.){3}\d{1,3}:\d+$/.test(ip)) {
    // Strip IPv4 :port
    ip = ip.slice(0, ip.lastIndexOf(':'));
  }

  ip = ip.toLowerCase();

  // Unwrap IPv4-mapped IPv6 addresses (::ffff:127.0.0.1 -> 127.0.0.1)
  if (ip.startsWith('::ffff:')) {
    const v4 = ip.slice(7);
    if (/^(\d{1,3}\.){3}\d{1,3}$/.test(v4)) {
      return v4;
    }
  }

  // Unify IPv6 loopback with IPv4 loopback so dual-stack local clients share one bucket
  if (ip === '::1') {
    return '127.0.0.1';
  }

  return ip || 'unknown';
}

function getTrustProxyHops(): number {
  const raw = process.env.TRUST_PROXY_HOPS;
  if (!raw) return 1;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed >= 1 ? parsed : 1;
}

export function extractTrustedClientIpFromXff(
  xff: string | string[] | null | undefined,
  hops: number = getTrustProxyHops()
): string | undefined {
  const raw = Array.isArray(xff) ? xff.join(',') : xff;
  if (typeof raw !== 'string') return undefined;
  const parts = raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length === 0) return undefined;
  const safeHops = Number.isInteger(hops) && hops >= 1 ? hops : 1;
  const candidate = parts[Math.max(0, parts.length - safeHops)];
  const normalized = normalizeRemoteIp(candidate);
  return normalized !== 'unknown' ? normalized : undefined;
}

export function extractTrustedForwardedHost(
  raw: string | string[] | null | undefined
): string | null {
  const joined = Array.isArray(raw) ? raw.join(',') : raw;
  if (typeof joined !== 'string') return null;
  const parts = joined
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
  if (parts.length === 0) return null;
  return parts[parts.length - 1];
}

function resolveConfiguredTrustedIpHeader(): string {
  const configured = process.env.TRUSTED_IP_HEADER?.trim().toLowerCase();
  if (configured && ALLOWED_TRUSTED_IP_HEADERS.has(configured)) {
    return configured;
  }
  // On Vercel serverless, trust Vercel's edge header exclusively unless explicitly overridden.
  if (process.env.VERCEL === '1') {
    return 'x-vercel-forwarded-for';
  }
  // Default behind generic reverse proxies (Render, Koyeb, Nginx) is rightmost X-Forwarded-For hop
  // so clients cannot spoof unrelated provider headers such as CF-Connecting-IP.
  return 'x-forwarded-for';
}

function resolveTrustedProxyIp(
  getHeader: (name: string) => string | string[] | null | undefined
): string | undefined {
  const trustedHeader = resolveConfiguredTrustedIpHeader();
  if (trustedHeader === 'x-forwarded-for') {
    return extractTrustedClientIpFromXff(getHeader('x-forwarded-for'));
  }
  const raw = getHeader(trustedHeader);
  const candidate = Array.isArray(raw) ? raw.join(',') : raw;
  if (typeof candidate === 'string' && candidate.trim()) {
    const normalized = normalizeRemoteIp(candidate);
    if (normalized !== 'unknown') return normalized;
  }
  return undefined;
}

export function resolveClientIpFromNodeRequest(req: {
  headers: Record<string, string | string[] | undefined>;
  socket?: { remoteAddress?: string | undefined } | null;
}): string | undefined {
  if (process.env.TRUST_PROXY === '1' || process.env.VERCEL === '1') {
    const proxyIp = resolveTrustedProxyIp((name) => req.headers[name]);
    if (proxyIp) return proxyIp;
  }
  const remote = req.socket?.remoteAddress;
  if (typeof remote === 'string' && remote.trim()) {
    const normalized = normalizeRemoteIp(remote);
    if (normalized !== 'unknown') return normalized;
  }
  return undefined;
}

export function resolveClientIpFromHeaders(headers: {
  get(name: string): string | null;
}): string | undefined {
  if (process.env.TRUST_PROXY === '1' || process.env.VERCEL === '1') {
    const proxyIp = resolveTrustedProxyIp((name) => headers.get(name));
    if (proxyIp) return proxyIp;
  }
  if ((globalThis as { __xiangqiCustomServer?: boolean }).__xiangqiCustomServer === true) {
    const internalIp = headers.get(REMOTE_IP_HEADER);
    if (internalIp && internalIp.trim()) {
      const normalized = normalizeRemoteIp(internalIp);
      if (normalized !== 'unknown') return normalized;
    }
  }
  return undefined;
}

export interface AllowedOriginOptions {
  isDev?: boolean;
  appUrl?: string;
  allowedOrigins?: string;
  forwardedHost?: string | null;
}

function parseConfiguredOrigin(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const u = new URL(trimmed);
    if ((u.protocol !== 'http:' && u.protocol !== 'https:') || u.origin === 'null') {
      return null;
    }
    return u.origin.toLowerCase();
  } catch {
    return null;
  }
}

function isLoopbackHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === 'localhost' || lower === '127.0.0.1' || lower === '[::1]' || lower === '::1';
}

function matchesHostHeader(
  normalizedOrigin: string,
  hostValue: string | undefined | null,
  isDev: boolean
): boolean {
  if (typeof hostValue !== 'string') return false;
  const trimmedHost = hostValue.trim();
  if (!trimmedHost || /[/?#@\s\\]/.test(trimmedHost)) return false;

  // In production, require HTTPS for non-loopback hosts; allow http only for loopback or dev.
  const schemes = isDev ? (['http', 'https'] as const) : (['https', 'http'] as const);

  for (const scheme of schemes) {
    try {
      const hostUrl = new URL(`${scheme}://${trimmedHost}`);
      if (
        !isDev &&
        scheme === 'http' &&
        !isLoopbackHostname(hostUrl.hostname)
      ) {
        continue;
      }
      if (
        hostUrl.origin !== 'null' &&
        hostUrl.pathname === '/' &&
        hostUrl.search === '' &&
        hostUrl.hash === '' &&
        hostUrl.username === '' &&
        hostUrl.password === '' &&
        hostUrl.origin.toLowerCase() === normalizedOrigin
      ) {
        return true;
      }
    } catch {
      // Ignore malformed Host header
    }
  }
  return false;
}

export function isAllowedOrigin(
  origin: string | undefined | null,
  host?: string | undefined | null,
  options?: AllowedOriginOptions
): boolean {
  if (typeof origin !== 'string') return false;
  const trimmed = origin.trim();
  if (!trimmed || trimmed.toLowerCase() === 'null' || trimmed.endsWith('/') || /[?#\\@]/.test(trimmed)) {
    return false;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return false;
  }

  if (
    (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
    parsed.origin === 'null' ||
    parsed.pathname !== '/' ||
    parsed.search !== '' ||
    parsed.hash !== '' ||
    parsed.username !== '' ||
    parsed.password !== ''
  ) {
    return false;
  }

  const isDev = options?.isDev ?? process.env.NODE_ENV !== 'production';
  const normalizedOrigin = parsed.origin.toLowerCase();

  // 1. Exact same-origin Host match (HTTPS required for non-loopback hosts in production)
  if (matchesHostHeader(normalizedOrigin, host, isDev)) {
    return true;
  }

  // 2. Trusted reverse-proxy X-Forwarded-Host match (explicit opt-in via TRUST_FORWARDED_HOST=1)
  if (
    process.env.TRUST_PROXY === '1' &&
    process.env.TRUST_FORWARDED_HOST === '1' &&
    matchesHostHeader(normalizedOrigin, options?.forwardedHost, isDev)
  ) {
    return true;
  }

  // 3. Configured APP_URL origin match
  const appUrl = options?.appUrl ?? process.env.APP_URL;
  if (appUrl) {
    const allowedAppOrigin = parseConfiguredOrigin(appUrl);
    if (allowedAppOrigin && normalizedOrigin === allowedAppOrigin) {
      return true;
    }
  }

  // 4. Configured comma-separated ALLOWED_ORIGINS match
  const allowedOrigins = options?.allowedOrigins ?? process.env.ALLOWED_ORIGINS;
  if (allowedOrigins) {
    for (const rawEntry of allowedOrigins.split(',')) {
      const allowedEntry = parseConfiguredOrigin(rawEntry);
      if (allowedEntry && normalizedOrigin === allowedEntry) {
        return true;
      }
    }
  }

  // 5. Loopback origins allowed in local development only
  if (isDev) {
    const hostname = parsed.hostname.toLowerCase();
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '[::1]' ||
      hostname === '::1'
    ) {
      return true;
    }
  }

  return false;
}

export interface RateLimitResult {
  allowed: boolean;
  scope?: 'client' | 'ip';
}

interface RateLimitBucket {
  count: number;
  resetTime: number;
}

export interface RateLimiterOptions {
  clientLimitPerSec?: number;
  ipLimitPerSec?: number;
  windowMs?: number;
  maxBuckets?: number;
}

export class RateLimiter {
  private readonly clientLimit: number;
  private readonly ipLimit: number;
  private readonly windowMs: number;
  private readonly maxBuckets: number;
  private readonly clientBuckets = new Map<string, RateLimitBucket>();
  private readonly ipBuckets = new Map<string, RateLimitBucket>();

  constructor(options?: RateLimiterOptions) {
    this.clientLimit = options?.clientLimitPerSec ?? RATE_LIMIT_CLIENT_PER_SEC;
    this.ipLimit = options?.ipLimitPerSec ?? RATE_LIMIT_IP_PER_SEC;
    this.windowMs = options?.windowMs ?? RATE_LIMIT_WINDOW_MS;
    this.maxBuckets = options?.maxBuckets ?? RATE_LIMIT_MAX_BUCKETS;
  }

  private getActiveBucket(
    map: Map<string, RateLimitBucket>,
    key: string,
    now: number
  ): RateLimitBucket | null {
    const existing = map.get(key);
    if (!existing || now >= existing.resetTime) {
      return null;
    }
    return existing;
  }

  private setBucketBounded(
    map: Map<string, RateLimitBucket>,
    key: string,
    bucket: RateLimitBucket,
    now: number
  ): void {
    if (!map.has(key) && map.size >= this.maxBuckets) {
      for (const [k, b] of map.entries()) {
        if (now >= b.resetTime) {
          map.delete(k);
        }
        if (map.size < this.maxBuckets) break;
      }
      while (map.size >= this.maxBuckets) {
        const oldestKey = map.keys().next().value;
        if (oldestKey === undefined) break;
        map.delete(oldestKey);
      }
    }
    map.set(key, bucket);
  }

  public consume(
    clientKey: string,
    ip: string | undefined,
    cost: number,
    now: number = Date.now()
  ): RateLimitResult {
    const safeCost = Number.isFinite(cost) && cost > 0 ? Math.ceil(cost) : 1;
    const normalizedIp = ip ? normalizeRemoteIp(ip) : undefined;
    const activeIp = normalizedIp && normalizedIp !== 'unknown' ? normalizedIp : undefined;

    const clientBucket = this.getActiveBucket(this.clientBuckets, clientKey, now);
    const nextClientCount = (clientBucket ? clientBucket.count : 0) + safeCost;
    if (nextClientCount > this.clientLimit) {
      return { allowed: false, scope: 'client' };
    }

    let ipBucket: RateLimitBucket | null = null;
    let nextIpCount = 0;
    if (activeIp) {
      ipBucket = this.getActiveBucket(this.ipBuckets, activeIp, now);
      nextIpCount = (ipBucket ? ipBucket.count : 0) + safeCost;
      if (nextIpCount > this.ipLimit) {
        return { allowed: false, scope: 'ip' };
      }
    }

    // Atomic commit after both client and IP limits succeed
    this.setBucketBounded(
      this.clientBuckets,
      clientKey,
      {
        count: nextClientCount,
        resetTime: clientBucket ? clientBucket.resetTime : now + this.windowMs
      },
      now
    );

    if (activeIp) {
      this.setBucketBounded(
        this.ipBuckets,
        activeIp,
        {
          count: nextIpCount,
          resetTime: ipBucket ? ipBucket.resetTime : now + this.windowMs
        },
        now
      );
    }

    return { allowed: true };
  }

  public deleteClient(clientKey: string): void {
    this.clientBuckets.delete(clientKey);
  }

  public prune(now: number = Date.now()): void {
    for (const [k, b] of this.clientBuckets.entries()) {
      if (now >= b.resetTime) {
        this.clientBuckets.delete(k);
      }
    }
    for (const [k, b] of this.ipBuckets.entries()) {
      if (now >= b.resetTime) {
        this.ipBuckets.delete(k);
      }
    }
  }

  public clear(): void {
    this.clientBuckets.clear();
    this.ipBuckets.clear();
  }
}

export function safeSend(
  ws: ClientSocket | null | undefined,
  payload: string | object
): boolean {
  if (!ws) return false;
  if (typeof ws.readyState === 'number' && ws.readyState !== WS_READY_STATE_OPEN) {
    return false;
  }
  try {
    if (typeof payload !== 'string' && typeof ws.sendObject === 'function') {
      ws.sendObject(payload);
      return true;
    }
    if (typeof ws.send !== 'function') return false;
    const serialized = typeof payload === 'string' ? payload : JSON.stringify(payload);
    ws.send(serialized);
    return true;
  } catch {
    return false;
  }
}

export function generateSecureToken(): string {
  return randomBytes(24).toString('base64url');
}

export function generateChatId(prefix: string = 'msg'): string {
  return `${prefix}_${randomUUID()}`;
}

export function generatePlayerId(prefix: string = 'p'): string {
  return `${prefix}_${randomBytes(8).toString('hex')}`;
}

export function generateRoomCodeCandidate(length: number = 6): string {
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ROOM_CODE_CHARS[randomInt(0, ROOM_CODE_CHARS.length)];
  }
  return code;
}

export function cryptoRandomBool(): boolean {
  return randomInt(0, 2) === 1;
}

export function clampElo(
  elo: unknown,
  min: number = MIN_PLAYER_ELO,
  max: number = MAX_PLAYER_ELO
): number {
  if (typeof elo !== 'number' || !Number.isFinite(elo)) {
    return DEFAULT_PLAYER_ELO;
  }
  return Math.min(max, Math.max(min, Math.round(elo)));
}

export type ClientMessageValidationResult =
  | { ok: true; message: ClientMessage }
  | { ok: false; error: string };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isValidCoord(val: unknown, maxExclusive: number): val is number {
  return (
    typeof val === 'number' &&
    Number.isFinite(val) &&
    Number.isInteger(val) &&
    val >= 0 &&
    val < maxExclusive
  );
}

export function validateClientMessage(raw: unknown): ClientMessageValidationResult {
  if (!isPlainObject(raw) || typeof raw.type !== 'string') {
    return { ok: false, error: 'Định dạng gói tin không hợp lệ.' };
  }

  switch (raw.type) {
    case 'LOBBY_LIST':
    case 'ROOM_LEAVE':
    case 'DRAW_OFFER':
    case 'RESIGN':
    case 'REMATCH_REQUEST':
    case 'LEADERBOARD_GET':
    case 'PING':
      return { ok: true, message: { type: raw.type } };

    case 'AUTH_IDENTIFY': {
      const token = raw.idToken;
      if (token === null) {
        return { ok: true, message: { type: 'AUTH_IDENTIFY', idToken: null } };
      }
      if (typeof token !== 'string' || token.length > MAX_ID_TOKEN_LENGTH) {
        return { ok: false, error: 'Token xác thực không hợp lệ.' };
      }
      const trimmed = token.trim();
      return {
        ok: true,
        message: { type: 'AUTH_IDENTIFY', idToken: trimmed.length > 0 ? trimmed : null }
      };
    }

    case 'ROOM_CREATE': {
      const sanitizedHostName = sanitizeDisplayName(raw.hostName, {
        allowEmpty: true,
        maxLength: MAX_PLAYER_NAME_LENGTH
      });
      if (!sanitizedHostName.ok) {
        return { ok: false, error: sanitizedHostName.error };
      }

      let hostColor: 'r' | 'b' | 'random' | undefined;
      if (raw.hostColor !== undefined) {
        if (raw.hostColor !== 'r' && raw.hostColor !== 'b' && raw.hostColor !== 'random') {
          return { ok: false, error: 'Màu quân không hợp lệ.' };
        }
        hostColor = raw.hostColor;
      }

      let timeLimit = 900;
      if (raw.timeLimit !== undefined) {
        if (
          typeof raw.timeLimit !== 'number' ||
          !Number.isFinite(raw.timeLimit) ||
          raw.timeLimit < 0 ||
          raw.timeLimit > 7200
        ) {
          return { ok: false, error: 'Thời gian thi đấu không hợp lệ.' };
        }
        timeLimit = Math.round(raw.timeLimit);
      }

      let isPublic = true;
      if (raw.isPublic !== undefined) {
        if (typeof raw.isPublic !== 'boolean') {
          return { ok: false, error: 'Cấu hình phòng công khai không hợp lệ.' };
        }
        isPublic = raw.isPublic;
      }

      let isRanked: boolean | undefined;
      if (raw.isRanked !== undefined) {
        if (typeof raw.isRanked !== 'boolean') {
          return { ok: false, error: 'Cấu hình đấu xếp hạng không hợp lệ.' };
        }
        isRanked = raw.isRanked;
      }

      let playerElo: number | undefined;
      if (raw.playerElo !== undefined) {
        if (typeof raw.playerElo !== 'number') {
          return { ok: false, error: 'Điểm Elo không hợp lệ.' };
        }
        playerElo = clampElo(raw.playerElo, MIN_PLAYER_ELO, MAX_PLAYER_ELO);
      }

      let variant: GameVariant | undefined;
      if (raw.variant !== undefined) {
        if (raw.variant !== 'standard' && raw.variant !== 'jieqi') {
          return { ok: false, error: 'Thể loại cờ không hợp lệ.' };
        }
        variant = raw.variant;
      }

      let matchmake: boolean | undefined;
      if (raw.matchmake !== undefined) {
        if (typeof raw.matchmake !== 'boolean') {
          return { ok: false, error: 'Cấu hình ghép trận không hợp lệ.' };
        }
        matchmake = raw.matchmake;
      }

      let idToken: string | undefined;
      if (raw.idToken !== undefined) {
        if (typeof raw.idToken !== 'string' || raw.idToken.length > MAX_ID_TOKEN_LENGTH) {
          return { ok: false, error: 'Token xác thực không hợp lệ.' };
        }
        const trimmedToken = raw.idToken.trim();
        if (trimmedToken.length === 0) {
          return { ok: false, error: 'Token xác thực không hợp lệ.' };
        }
        idToken = trimmedToken;
      }

      return {
        ok: true,
        message: {
          type: 'ROOM_CREATE',
          hostName: sanitizedHostName.value,
          ...(hostColor !== undefined ? { hostColor } : {}),
          timeLimit,
          isPublic,
          ...(isRanked !== undefined ? { isRanked } : {}),
          ...(playerElo !== undefined ? { playerElo } : {}),
          ...(variant !== undefined ? { variant } : {}),
          ...(matchmake !== undefined ? { matchmake } : {}),
          ...(idToken !== undefined ? { idToken } : {})
        }
      };
    }

    case 'ROOM_JOIN': {
      if (typeof raw.roomCode !== 'string' || raw.roomCode.length > 32) {
        return { ok: false, error: 'Mã phòng không hợp lệ.' };
      }
      const trimmedCode = raw.roomCode.trim().toUpperCase();
      if (trimmedCode.length === 0 || trimmedCode.length > MAX_ROOM_CODE_LENGTH) {
        return { ok: false, error: 'Mã phòng không hợp lệ.' };
      }

      let playerName = '';
      if (raw.playerName !== undefined) {
        const sanitizedPlayerName = sanitizeDisplayName(raw.playerName, {
          allowEmpty: true,
          maxLength: MAX_PLAYER_NAME_LENGTH
        });
        if (!sanitizedPlayerName.ok) {
          return { ok: false, error: sanitizedPlayerName.error };
        }
        playerName = sanitizedPlayerName.value;
      }

      let playerToken: string | undefined;
      if (raw.playerToken !== undefined) {
        if (typeof raw.playerToken !== 'string') {
          return { ok: false, error: 'Mã phiên người chơi không hợp lệ.' };
        }
        const trimmedPlayerToken = raw.playerToken.trim();
        if (
          trimmedPlayerToken.length === 0 ||
          trimmedPlayerToken.length > MAX_PLAYER_TOKEN_LENGTH
        ) {
          return { ok: false, error: 'Mã phiên người chơi không hợp lệ.' };
        }
        playerToken = trimmedPlayerToken;
      }

      let asSpectator: boolean | undefined;
      if (raw.asSpectator !== undefined) {
        if (typeof raw.asSpectator !== 'boolean') {
          return { ok: false, error: 'Tùy chọn khán giả không hợp lệ.' };
        }
        asSpectator = raw.asSpectator;
      }

      let playerElo: number | undefined;
      if (raw.playerElo !== undefined) {
        if (typeof raw.playerElo !== 'number') {
          return { ok: false, error: 'Điểm Elo không hợp lệ.' };
        }
        playerElo = clampElo(raw.playerElo, MIN_PLAYER_ELO, MAX_PLAYER_ELO);
      }

      let idToken: string | undefined;
      if (raw.idToken !== undefined) {
        if (typeof raw.idToken !== 'string' || raw.idToken.length > MAX_ID_TOKEN_LENGTH) {
          return { ok: false, error: 'Token xác thực không hợp lệ.' };
        }
        const trimmedToken = raw.idToken.trim();
        if (trimmedToken.length === 0) {
          return { ok: false, error: 'Token xác thực không hợp lệ.' };
        }
        idToken = trimmedToken;
      }

      return {
        ok: true,
        message: {
          type: 'ROOM_JOIN',
          roomCode: trimmedCode,
          playerName,
          ...(playerToken !== undefined ? { playerToken } : {}),
          ...(asSpectator !== undefined ? { asSpectator } : {}),
          ...(playerElo !== undefined ? { playerElo } : {}),
          ...(idToken !== undefined ? { idToken } : {})
        }
      };
    }

    case 'MOVE_MAKE': {
      if (!isPlainObject(raw.move)) {
        return { ok: false, error: 'Tọa độ nước đi không hợp lệ!' };
      }
      const { fromR, fromC, toR, toC } = raw.move;
      if (
        !isValidCoord(fromR, 10) ||
        !isValidCoord(fromC, 9) ||
        !isValidCoord(toR, 10) ||
        !isValidCoord(toC, 9)
      ) {
        return { ok: false, error: 'Tọa độ nước đi không hợp lệ!' };
      }
      return {
        ok: true,
        message: {
          type: 'MOVE_MAKE',
          move: { fromR, fromC, toR, toC }
        }
      };
    }

    case 'CHAT_SEND': {
      if (typeof raw.text !== 'string' || raw.text.length > 320) {
        return { ok: false, error: 'Nội dung tin nhắn không hợp lệ.' };
      }
      const trimmedText = sanitizeChatText(raw.text);
      if (trimmedText.length === 0 || trimmedText.length > MAX_CHAT_TEXT_LENGTH) {
        return { ok: false, error: 'Tin nhắn phải từ 1 đến 160 ký tự.' };
      }
      let isQuick: boolean | undefined;
      if (raw.isQuick !== undefined) {
        if (typeof raw.isQuick !== 'boolean') {
          return { ok: false, error: 'Định dạng tin nhắn nhanh không hợp lệ.' };
        }
        isQuick = raw.isQuick;
      }
      return {
        ok: true,
        message: {
          type: 'CHAT_SEND',
          text: trimmedText,
          ...(isQuick !== undefined ? { isQuick } : {})
        }
      };
    }

    case 'REACTION_SEND': {
      if (typeof raw.reactionId !== 'string' || !isValidReactionId(raw.reactionId)) {
        return { ok: false, error: 'Biểu cảm không hợp lệ.' };
      }
      return {
        ok: true,
        message: {
          type: 'REACTION_SEND',
          reactionId: raw.reactionId
        }
      };
    }

    case 'DRAW_RESPOND': {
      if (typeof raw.accept !== 'boolean') {
        return { ok: false, error: 'Phản hồi cầu hòa không hợp lệ.' };
      }
      return {
        ok: true,
        message: {
          type: 'DRAW_RESPOND',
          accept: raw.accept
        }
      };
    }

    case 'FRIENDS_PRESENCE_QUERY': {
      if (!Array.isArray(raw.friendUids) || raw.friendUids.length > MAX_FRIENDS_PRESENCE_QUERY) {
        return { ok: false, error: 'Danh sách bạn bè không hợp lệ (tối đa 50).' };
      }
      const uniqueUids: string[] = [];
      const seen = new Set<string>();
      for (const item of raw.friendUids) {
        if (typeof item !== 'string') {
          return { ok: false, error: 'Mã kỳ thủ trong danh sách bạn bè không hợp lệ.' };
        }
        const trimmed = item.trim();
        if (!isSafeFirestoreUid(trimmed)) {
          return { ok: false, error: 'Mã kỳ thủ trong danh sách bạn bè không hợp lệ.' };
        }
        if (!seen.has(trimmed)) {
          seen.add(trimmed);
          uniqueUids.push(trimmed);
        }
      }
      return {
        ok: true,
        message: {
          type: 'FRIENDS_PRESENCE_QUERY',
          friendUids: uniqueUids
        }
      };
    }

    case 'CHALLENGE_SEND': {
      if (typeof raw.targetUid !== 'string') {
        return { ok: false, error: 'Mã kỳ thủ đối thủ không hợp lệ.' };
      }
      const targetUid = raw.targetUid.trim();
      if (!isSafeFirestoreUid(targetUid)) {
        return { ok: false, error: 'Mã kỳ thủ đối thủ không hợp lệ.' };
      }
      if (raw.variant !== 'standard' && raw.variant !== 'jieqi') {
        return { ok: false, error: 'Thể loại cờ không hợp lệ.' };
      }
      return {
        ok: true,
        message: {
          type: 'CHALLENGE_SEND',
          targetUid,
          variant: raw.variant
        }
      };
    }

    case 'CHALLENGE_RESPOND': {
      if (typeof raw.challengeId !== 'string') {
        return { ok: false, error: 'Mã lời thách đấu không hợp lệ.' };
      }
      const challengeId = raw.challengeId.trim();
      if (!CHALLENGE_ID_REGEX.test(challengeId)) {
        return { ok: false, error: 'Mã lời thách đấu không hợp lệ.' };
      }
      if (typeof raw.accept !== 'boolean') {
        return { ok: false, error: 'Phản hồi lời thách đấu không hợp lệ.' };
      }
      return {
        ok: true,
        message: {
          type: 'CHALLENGE_RESPOND',
          challengeId,
          accept: raw.accept
        }
      };
    }

    default:
      return { ok: false, error: 'Loại gói tin không được hỗ trợ.' };
  }
}
