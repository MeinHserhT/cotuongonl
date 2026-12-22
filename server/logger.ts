import { randomUUID } from 'node:crypto';

export type LogLevel = 'info' | 'warn' | 'error';

const REQUEST_ID_REGEX = /^[a-zA-Z0-9._-]{8,64}$/;
const BEARER_REDACT_REGEX = /Bearer\s+[A-Za-z0-9._~+/=-]+/gi;

export function resolveRequestId(headerValue?: string | string[] | null): string {
  const raw = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (REQUEST_ID_REGEX.test(trimmed)) {
      return trimmed;
    }
  }
  return randomUUID();
}

export function serializeSafeError(err: unknown): {
  err_name: string;
  err_code?: string;
  err_message?: string;
} {
  if (!err || typeof err !== 'object') {
    return { err_name: 'Error' };
  }

  const record = err as { name?: unknown; code?: unknown; message?: unknown };
  const errName =
    typeof record.name === 'string' && record.name.trim()
      ? record.name.trim().slice(0, 64)
      : 'Error';
  const errCode =
    typeof record.code === 'string' && record.code.trim()
      ? record.code.trim().slice(0, 64)
      : undefined;
  const errMessage =
    typeof record.message === 'string' && record.message.trim()
      ? record.message.replace(BEARER_REDACT_REGEX, 'Bearer [REDACTED]').trim().slice(0, 200)
      : undefined;

  return {
    err_name: errName,
    ...(errCode ? { err_code: errCode } : {}),
    ...(errMessage ? { err_message: errMessage } : {})
  };
}

function sanitizeFieldValue(value: unknown): string | number | boolean | null | undefined {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') {
    return value.replace(BEARER_REDACT_REGEX, 'Bearer [REDACTED]').slice(0, 240);
  }
  return undefined;
}

export function logEvent(
  level: LogLevel,
  event: string,
  fields?: Record<string, unknown>,
  service: string = 'cotuongonl-server'
): void {
  const payload: Record<string, string | number | boolean | null> = {
    ts: new Date().toISOString(),
    level,
    service,
    event
  };

  if (fields) {
    for (const [key, rawValue] of Object.entries(fields)) {
      if (key === 'ts' || key === 'level' || key === 'service' || key === 'event') continue;
      const sanitized = sanitizeFieldValue(rawValue);
      if (sanitized !== undefined) {
        payload[key] = sanitized;
      }
    }
  }

  const line = JSON.stringify(payload);
  if (level === 'error') {
    console.error(line);
  } else if (level === 'warn') {
    console.warn(line);
  } else {
    console.log(line);
  }
}
