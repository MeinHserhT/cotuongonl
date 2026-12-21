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

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store' } as const;
const MAX_DELETE_BODY_BYTES = 1024;

export interface AccountDeleteDeps {
  isAdminAvailable: () => boolean;
  verifyToken: (token: string, checkRevoked: boolean) => Promise<{ uid: string } | null>;
  deleteAccount: (uid: string) => Promise<'deleted' | 'unavailable' | 'error'>;
  checkRateLimit: (clientKey: string, ip: string) => boolean;
}

const defaultDeps: AccountDeleteDeps = {
  isAdminAvailable: isFirebaseAdminAvailable,
  verifyToken: verifyFirebaseIdToken,
  deleteAccount: deleteUserAccountAndData,
  checkRateLimit: (clientKey, ip) => getRoomManager().checkHttpRateLimit(clientKey, ip, 1).allowed
};

export async function handleAccountDeleteRequest(
  req: NextRequest,
  deps: AccountDeleteDeps = defaultDeps
): Promise<NextResponse> {
  // 1. Strict Origin check to prevent cross-site account deletion requests.
  const origin = req.headers.get('origin');
  const allowMissingOrigin =
    process.env.NODE_ENV !== 'production' || process.env.ALLOW_MISSING_ORIGIN === '1';
  if (origin === null) {
    if (!allowMissingOrigin) {
      return NextResponse.json(
        { ok: false, error: 'Origin không được phép.' },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }
  } else {
    const host = req.headers.get('host') || req.nextUrl.host || null;
    const forwardedHost =
      process.env.TRUST_PROXY === '1' && process.env.TRUST_FORWARDED_HOST === '1'
        ? extractTrustedForwardedHost(req.headers.get('x-forwarded-host'))
        : null;
    if (!isAllowedOrigin(origin, host, { forwardedHost })) {
      return NextResponse.json(
        { ok: false, error: 'Origin không được phép.' },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }
  }

  // 2. Rate-limit by IP before running token verification or Firestore deletes.
  const clientIp = resolveClientIpFromHeaders(req.headers) || 'unknown';
  const rateKey = `acct_del_${clientIp.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48)}`;
  if (!deps.checkRateLimit(rateKey, clientIp)) {
    return NextResponse.json(
      { ok: false, error: 'Thao tác quá nhanh, vui lòng thử lại sau.' },
      { status: 429, headers: { ...NO_STORE_HEADERS, 'Retry-After': '1' } }
    );
  }

  // 3. Require explicit `{ confirm: true }` JSON confirmation payload (bounded <= 1KB).
  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > MAX_DELETE_BODY_BYTES) {
      return NextResponse.json(
        { ok: false, error: 'Yêu cầu vượt quá kích thước cho phép.' },
        { status: 413, headers: NO_STORE_HEADERS }
      );
    }
  }

  const bodyResult = await readBoundedUtf8Body(req, MAX_DELETE_BODY_BYTES);
  if (!bodyResult.ok) {
    return NextResponse.json(
      {
        ok: false,
        error:
          bodyResult.status === 413
            ? 'Yêu cầu vượt quá kích thước cho phép.'
            : 'Không thể đọc yêu cầu.'
      },
      { status: bodyResult.status, headers: NO_STORE_HEADERS }
    );
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyResult.text);
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Dữ liệu xác nhận không hợp lệ.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    Array.isArray(parsed) ||
    (parsed as Record<string, unknown>).confirm !== true
  ) {
    return NextResponse.json(
      { ok: false, error: 'Vui lòng xác nhận xóa tài khoản.' },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  // 4. Report 501 explicitly when Admin SDK credentials are not configured on the frontend host
  //    so the client can fall back to deleting Auth + client-owned Firestore data.
  if (!deps.isAdminAvailable()) {
    return NextResponse.json(
      { ok: false, code: 'admin-unavailable', error: 'Máy chủ chưa cấu hình xóa tự động.' },
      { status: 501, headers: NO_STORE_HEADERS }
    );
  }

  // 5. Verify Bearer Firebase ID token (with revocation check).
  const bearerToken = extractBearerToken(req.headers.get('authorization'));
  if (!bearerToken) {
    return NextResponse.json(
      { ok: false, error: 'Thiếu mã xác thực tài khoản.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const verified = await deps.verifyToken(bearerToken, true);
  if (!verified?.uid) {
    return NextResponse.json(
      { ok: false, error: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  // 6. Permanently delete Firestore data, reciprocal friend links, and Firebase Auth account.
  const outcome = await deps.deleteAccount(verified.uid);
  if (outcome === 'unavailable') {
    return NextResponse.json(
      { ok: false, code: 'admin-unavailable', error: 'Máy chủ chưa cấu hình xóa tự động.' },
      { status: 501, headers: NO_STORE_HEADERS }
    );
  }
  if (outcome !== 'deleted') {
    return NextResponse.json(
      { ok: false, error: 'Không thể xóa tài khoản lúc này. Vui lòng thử lại sau.' },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }

  return NextResponse.json({ ok: true }, { status: 200, headers: NO_STORE_HEADERS });
}
