import { createHash } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import {
  deleteUserAccountAndData,
  isFirebaseAdminAvailable,
  verifyFirebaseIdToken
} from './firebase-admin';
import { getRoomManager } from './room-manager';
import {
  extractBearerToken,
  extractTrustedForwardedHost,
  isAllowedOrigin,
  readBoundedUtf8Body,
  resolveClientIpFromHeaders
} from './security';
import { logEvent, resolveRequestId } from './logger';

const MAX_DELETE_BODY_BYTES = 1024;
export const DELETE_RATE_WINDOW_MS = 15 * 60 * 1000;
export const MAX_DELETE_ATTEMPTS_PER_WINDOW = 5;
const MAX_DELETE_RATE_KEYS = 2000;
export const RECENT_LOGIN_MAX_AGE_SECONDS = 5 * 60;

export class AccountDeleteRateLimiter {
  private readonly attempts = new Map<string, number[]>();

  public check(key: string, now: number = Date.now()): boolean {
    const cutoff = now - DELETE_RATE_WINDOW_MS;
    const prev = this.attempts.get(key) ?? [];
    const recent = prev.filter((ts) => ts > cutoff);
    if (recent.length >= MAX_DELETE_ATTEMPTS_PER_WINDOW) {
      this.attempts.set(key, recent);
      return false;
    }

    if (!this.attempts.has(key) && this.attempts.size >= MAX_DELETE_RATE_KEYS) {
      this.prune(now);
      while (this.attempts.size >= MAX_DELETE_RATE_KEYS) {
        const oldestKey = this.attempts.keys().next().value;
        if (oldestKey === undefined) break;
        this.attempts.delete(oldestKey);
      }
    }

    recent.push(now);
    this.attempts.delete(key);
    this.attempts.set(key, recent);
    return true;
  }

  public prune(now: number = Date.now()): void {
    const cutoff = now - DELETE_RATE_WINDOW_MS;
    for (const [key, timestamps] of this.attempts.entries()) {
      const recent = timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) {
        this.attempts.delete(key);
      } else if (recent.length !== timestamps.length) {
        this.attempts.set(key, recent);
      }
    }
  }

  public clear(): void {
    this.attempts.clear();
  }
}

const defaultDeleteRateLimiter = new AccountDeleteRateLimiter();

export interface AccountDeleteVerifiedUser {
  uid: string;
  authTime?: number;
  isAnonymous?: boolean;
}

export interface AccountDeleteDeps {
  isAdminAvailable: () => boolean;
  verifyToken: (token: string, checkRevoked: boolean) => Promise<AccountDeleteVerifiedUser | null>;
  deleteAccount: (uid: string) => Promise<'deleted' | 'unavailable' | 'error'>;
  checkRateLimit: (clientKey: string, ip: string) => boolean;
  evictUser?: (uid: string) => void;
  now?: () => number;
}

const defaultDeps: AccountDeleteDeps = {
  isAdminAvailable: isFirebaseAdminAvailable,
  verifyToken: verifyFirebaseIdToken,
  deleteAccount: deleteUserAccountAndData,
  checkRateLimit: (clientKey) => defaultDeleteRateLimiter.check(clientKey),
  evictUser: (uid) => getRoomManager().evictUser(uid)
};

export async function handleAccountDeleteRequest(
  req: NextRequest,
  deps: AccountDeleteDeps = defaultDeps
): Promise<NextResponse> {
  const requestId = resolveRequestId(req.headers.get('x-request-id'));
  const baseHeaders = {
    'Cache-Control': 'no-store',
    'X-Request-Id': requestId
  } as const;

  // 1. Strict Origin check to prevent cross-site account deletion requests.
  const origin = req.headers.get('origin');
  const allowMissingOrigin =
    process.env.NODE_ENV !== 'production' || process.env.ALLOW_MISSING_ORIGIN === '1';
  if (origin === null) {
    if (!allowMissingOrigin) {
      logEvent('warn', 'account_delete.rejected', { request_id: requestId, status: 403, reason: 'missing_origin' }, 'cotuongonl-web');
      return NextResponse.json(
        { ok: false, code: 'forbidden-origin', error: 'Origin không được phép.' },
        { status: 403, headers: baseHeaders }
      );
    }
  } else {
    const host = req.headers.get('host') || req.nextUrl.host || null;
    const forwardedHost =
      process.env.TRUST_PROXY === '1' && process.env.TRUST_FORWARDED_HOST === '1'
        ? extractTrustedForwardedHost(req.headers.get('x-forwarded-host'))
        : null;
    if (!isAllowedOrigin(origin, host, { forwardedHost })) {
      logEvent('warn', 'account_delete.rejected', { request_id: requestId, status: 403, reason: 'disallowed_origin' }, 'cotuongonl-web');
      return NextResponse.json(
        { ok: false, code: 'forbidden-origin', error: 'Origin không được phép.' },
        { status: 403, headers: baseHeaders }
      );
    }
  }

  // 2. Strict per-IP rate limit (5 attempts / 15m). Never collapse unknown-IP callers into one global bucket;
  //    when IP is unavailable, scope the bucket to a hash of the Bearer token instead.
  const resolvedIp = resolveClientIpFromHeaders(req.headers);
  const bearerToken = extractBearerToken(req.headers.get('authorization'));
  const rateKey = resolvedIp
    ? `acct_del_ip_${resolvedIp.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48)}`
    : bearerToken
      ? `acct_del_tok_${createHash('sha256').update(bearerToken).digest('hex').slice(0, 24)}`
      : null;

  if (rateKey && !deps.checkRateLimit(rateKey, resolvedIp ?? 'token-scoped')) {
    logEvent('warn', 'account_delete.rejected', { request_id: requestId, status: 429, reason: 'rate_limited' }, 'cotuongonl-web');
    return NextResponse.json(
      {
        ok: false,
        code: 'rate-limited',
        error: 'Bạn đã thử xóa tài khoản quá nhiều lần. Vui lòng thử lại sau 15 phút.'
      },
      { status: 429, headers: { ...baseHeaders, 'Retry-After': '900' } }
    );
  }

  // 3. Require explicit `{ confirm: true }` JSON confirmation payload (bounded <= 1KB).
  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > MAX_DELETE_BODY_BYTES) {
      return NextResponse.json(
        { ok: false, code: 'payload-too-large', error: 'Yêu cầu vượt quá kích thước cho phép.' },
        { status: 413, headers: baseHeaders }
      );
    }
  }

  const bodyResult = await readBoundedUtf8Body(req, MAX_DELETE_BODY_BYTES);
  if (!bodyResult.ok) {
    return NextResponse.json(
      {
        ok: false,
        code: bodyResult.status === 413 ? 'payload-too-large' : 'invalid-body',
        error:
          bodyResult.status === 413
            ? 'Yêu cầu vượt quá kích thước cho phép.'
            : 'Không thể đọc yêu cầu.'
      },
      { status: bodyResult.status, headers: baseHeaders }
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyResult.text);
  } catch {
    return NextResponse.json(
      { ok: false, code: 'invalid-json', error: 'Dữ liệu xác nhận không hợp lệ.' },
      { status: 400, headers: baseHeaders }
    );
  }
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    Array.isArray(parsed) ||
    (parsed as Record<string, unknown>).confirm !== true
  ) {
    return NextResponse.json(
      { ok: false, code: 'missing-confirmation', error: 'Vui lòng xác nhận xóa tài khoản.' },
      { status: 400, headers: baseHeaders }
    );
  }

  // 4. Report 501 explicitly when Admin SDK credentials are not configured on the frontend host
  //    so the client can fall back to deleting Auth + client-owned Firestore data.
  if (!deps.isAdminAvailable()) {
    return NextResponse.json(
      { ok: false, code: 'admin-unavailable', error: 'Máy chủ chưa cấu hình xóa tự động.' },
      { status: 501, headers: baseHeaders }
    );
  }

  // 5. Verify Bearer Firebase ID token (with revocation check) and recent-login window.
  if (!bearerToken) {
    logEvent('warn', 'account_delete.rejected', { request_id: requestId, status: 401, reason: 'missing_token' }, 'cotuongonl-web');
    return NextResponse.json(
      { ok: false, code: 'missing-token', error: 'Thiếu mã xác thực tài khoản.' },
      { status: 401, headers: baseHeaders }
    );
  }

  const verified = await deps.verifyToken(bearerToken, true);
  if (!verified?.uid) {
    logEvent('warn', 'account_delete.rejected', { request_id: requestId, status: 401, reason: 'invalid_token' }, 'cotuongonl-web');
    return NextResponse.json(
      { ok: false, code: 'invalid-token', error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' },
      { status: 401, headers: baseHeaders }
    );
  }

  if (!verified.isAnonymous) {
    const nowSec = Math.floor((deps.now ? deps.now() : Date.now()) / 1000);
    const authTime = verified.authTime;
    if (
      typeof authTime !== 'number' ||
      !Number.isFinite(authTime) ||
      nowSec - authTime > RECENT_LOGIN_MAX_AGE_SECONDS
    ) {
      logEvent('warn', 'account_delete.rejected', { request_id: requestId, status: 401, reason: 'requires_recent_login' }, 'cotuongonl-web');
      return NextResponse.json(
        {
          ok: false,
          code: 'requires-recent-login',
          error: 'Vì lý do bảo mật, vui lòng đăng xuất rồi đăng nhập lại trước khi xóa tài khoản.'
        },
        { status: 401, headers: baseHeaders }
      );
    }
  }

  // 6. Permanently delete Firestore data, reciprocal friend links, and Firebase Auth account.
  const outcome = await deps.deleteAccount(verified.uid);
  if (outcome === 'unavailable') {
    return NextResponse.json(
      { ok: false, code: 'admin-unavailable', error: 'Máy chủ chưa cấu hình xóa tự động.' },
      { status: 501, headers: baseHeaders }
    );
  }
  if (outcome !== 'deleted') {
    logEvent('error', 'account_delete.failed', { request_id: requestId, status: 500 }, 'cotuongonl-web');
    return NextResponse.json(
      { ok: false, code: 'delete-failed', error: 'Không thể xóa tài khoản lúc này. Vui lòng thử lại sau.' },
      { status: 500, headers: baseHeaders }
    );
  }

  try {
    deps.evictUser?.(verified.uid);
  } catch {
    // Non-fatal in-memory cache eviction error after account deletion succeeded
  }

  logEvent('info', 'account_delete.completed', { request_id: requestId, status: 200 }, 'cotuongonl-web');
  return NextResponse.json({ ok: true }, { status: 200, headers: baseHeaders });
}
