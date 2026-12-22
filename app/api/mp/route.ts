import { NextRequest, NextResponse } from 'next/server';
import { getRoomManager } from '@/server/room-manager';
import {
  MAX_HTTP_BATCH_SIZE,
  MAX_HTTP_BODY_BYTES,
  extractBearerToken,
  extractTrustedForwardedHost,
  isAllowedOrigin,
  isValidClientId,
  readBoundedUtf8Body,
  resolveClientIpFromHeaders
} from '@/server/security';
import { logEvent, resolveRequestId } from '@/server/logger';
import type { ClientMessage } from '@/lib/multiplayer-types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const requestId = resolveRequestId(req.headers.get('x-request-id'));
  const baseHeaders = {
    'Cache-Control': 'no-store',
    'X-Request-Id': requestId
  } as const;

  // 1. Origin check (required in production unless ALLOW_MISSING_ORIGIN=1)
  const origin = req.headers.get('origin');
  const allowMissingOrigin =
    process.env.NODE_ENV !== 'production' || process.env.ALLOW_MISSING_ORIGIN === '1';
  if (origin === null) {
    if (!allowMissingOrigin) {
      logEvent('warn', 'mp.origin_rejected', { request_id: requestId, status: 403, reason: 'missing_origin' }, 'cotuongonl-web');
      return NextResponse.json(
        { error: 'Origin không được phép.', code: 'FORBIDDEN_ORIGIN', messages: [] },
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
      logEvent('warn', 'mp.origin_rejected', { request_id: requestId, status: 403, reason: 'disallowed_origin' }, 'cotuongonl-web');
      return NextResponse.json(
        { error: 'Origin không được phép.', code: 'FORBIDDEN_ORIGIN', messages: [] },
        { status: 403, headers: baseHeaders }
      );
    }
  }

  // 2. Fast-path Content-Length check + bounded 16KB stream read
  const contentLengthHeader = req.headers.get('content-length');
  if (contentLengthHeader !== null) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > MAX_HTTP_BODY_BYTES) {
      return NextResponse.json(
        { error: 'Kích thước yêu cầu vượt quá giới hạn 16KB.', code: 'PAYLOAD_TOO_LARGE', messages: [] },
        { status: 413, headers: baseHeaders }
      );
    }
  }

  const bodyResult = await readBoundedUtf8Body(req, MAX_HTTP_BODY_BYTES);
  if (!bodyResult.ok) {
    return NextResponse.json(
      {
        error:
          bodyResult.status === 413
            ? 'Kích thước yêu cầu vượt quá giới hạn 16KB.'
            : 'Không thể đọc dữ liệu yêu cầu.',
        code: bodyResult.status === 413 ? 'PAYLOAD_TOO_LARGE' : 'INVALID_BODY',
        messages: []
      },
      { status: bodyResult.status, headers: baseHeaders }
    );
  }

  // 3. Parse JSON and verify root plain object
  let parsed: unknown;
  try {
    parsed = JSON.parse(bodyResult.text);
  } catch {
    return NextResponse.json(
      { error: 'Dữ liệu JSON không hợp lệ.', code: 'INVALID_JSON', messages: [] },
      { status: 400, headers: baseHeaders }
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return NextResponse.json(
      { error: 'Dữ liệu yêu cầu không hợp lệ.', code: 'INVALID_BODY', messages: [] },
      { status: 400, headers: baseHeaders }
    );
  }

  // 4. Validate clientId and messages batch
  const payload = parsed as Record<string, unknown>;
  if (!isValidClientId(payload.clientId)) {
    return NextResponse.json(
      { error: 'Mã phiên clientId không hợp lệ.', code: 'INVALID_CLIENT_ID', messages: [] },
      { status: 400, headers: baseHeaders }
    );
  }

  const rawMessages = payload.messages;
  if (!Array.isArray(rawMessages) || rawMessages.length > MAX_HTTP_BATCH_SIZE) {
    return NextResponse.json(
      {
        error: `Danh sách tin nhắn phải là mảng tối đa ${MAX_HTTP_BATCH_SIZE} phần tử.`,
        code: 'INVALID_BATCH',
        messages: []
      },
      { status: 400, headers: baseHeaders }
    );
  }

  for (const item of rawMessages) {
    if (
      !item ||
      typeof item !== 'object' ||
      Array.isArray(item) ||
      typeof (item as Record<string, unknown>).type !== 'string'
    ) {
      return NextResponse.json(
        { error: 'Định dạng tin nhắn không hợp lệ.', code: 'INVALID_MESSAGE', messages: [] },
        { status: 400, headers: baseHeaders }
      );
    }
  }

  // 5. Shared per-client (20/s) + per-IP (60/s) rate limiting via RoomManager
  const clientIp = resolveClientIpFromHeaders(req.headers);
  const roomManager = getRoomManager();
  const rateLimitResult = roomManager.checkHttpRateLimit(
    payload.clientId,
    clientIp,
    Math.max(1, rawMessages.length)
  );
  if (!rateLimitResult.allowed) {
    logEvent('warn', 'mp.rate_limited', { request_id: requestId, status: 429 }, 'cotuongonl-web');
    return NextResponse.json(
      {
        error: 'Thao tác quá nhanh, vui lòng chờ trong giây lát.',
        code: 'RATE_LIMITED',
        messages: [
          { type: 'ERROR', code: 'RATE_LIMITED', message: 'Thao tác quá nhanh, vui lòng chờ trong giây lát.' }
        ]
      },
      { status: 429, headers: { ...baseHeaders, 'Retry-After': '1' } }
    );
  }

  // 5b. Verify optional Firebase ID token (Authorization: Bearer <idToken>) before synchronous poll
  const bearerToken = extractBearerToken(req.headers.get('authorization'));

  if (bearerToken) {
    const verifiedUser = await roomManager.verifyAuthToken(bearerToken);
    if (!verifiedUser) {
      logEvent('warn', 'mp.auth_invalid_token', { request_id: requestId }, 'cotuongonl-web');
    }
    roomManager.bindVerifiedHttpAuth(payload.clientId, verifiedUser, {
      deferSeatAttach: true
    });
  } else {
    roomManager.bindVerifiedHttpAuth(payload.clientId, null);
  }

  // 6. Execute synchronously without double-counting rate limit
  const outMessages = roomManager.handleHttpPoll(
    payload.clientId,
    rawMessages as ClientMessage[],
    clientIp,
    { skipRateLimit: true }
  );

  return NextResponse.json({ messages: outMessages }, { headers: baseHeaders });
}
