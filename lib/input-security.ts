export const MAX_DISPLAY_NAME_LENGTH = 32;
export const MAX_EMAIL_LENGTH = 120;
export const MAX_PASSWORD_LENGTH = 128;
export const MIN_PASSWORD_LENGTH = 8;

const CONTROL_AND_FORMAT_REGEX = /[\p{Cc}\p{Cf}\u00AD\u034F\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFE00-\uFE0F\uFEFF\u{E0100}-\u{E01EF}]/gu;
// Block non-Latin/non-CJK scripts, non-ASCII digits, standalone combining marks (after NFC),
// and Latin Extended-B / IPA / dotless-i lookalikes (while preserving Vietnamese Ơ/ơ U+01A0-01A1 and Ư/ư U+01AF-01B0).
const ALLOWED_DISPLAY_NAME_REGEX = /^[\p{Script=Latin}\p{Script=Han}0-9 ._\-()[\]]+$/u;
const COMBINING_MARK_REGEX = /\p{Mn}/u;
const LOOKALIKE_LATIN_EXTENDED_REGEX = /[\u0131\u017F\u0180-\u019F\u01A2-\u01AE\u01B1-\u02AF\u1D00-\u1DBF\u2113\uA720-\uA7FF]/u;

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_UID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export type DisplayNameValidationResult =
  | { ok: true; value: string }
  | { ok: false; error: string };

/**
 * Normalize (NFKC -> NFC), strip invisible/control/bidi/variation-selector characters,
 * and restrict display names to Latin/Vietnamese, CJK Han, ASCII digits, and safe punctuation
 * so Cyrillic/Greek/Armenian/IPA/Latin-Ext-B/Zalgo homograph cloning is blocked.
 */
export function sanitizeDisplayName(
  raw: unknown,
  options?: { allowEmpty?: boolean; maxLength?: number }
): DisplayNameValidationResult {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Tên hiển thị không hợp lệ.' };
  }

  const maxLength = options?.maxLength ?? MAX_DISPLAY_NAME_LENGTH;
  if (raw.length > maxLength * 2) {
    return { ok: false, error: `Tên hiển thị tối đa ${maxLength} ký tự.` };
  }

  const normalized = raw
    .normalize('NFKC')
    .replace(CONTROL_AND_FORMAT_REGEX, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();

  if (normalized.length === 0) {
    if (options?.allowEmpty) {
      return { ok: true, value: '' };
    }
    return { ok: false, error: 'Tên hiển thị không được để trống.' };
  }

  const codePointLength = Array.from(normalized).length;
  if (codePointLength > maxLength) {
    return { ok: false, error: `Tên hiển thị tối đa ${maxLength} ký tự.` };
  }

  if (
    COMBINING_MARK_REGEX.test(normalized) ||
    LOOKALIKE_LATIN_EXTENDED_REGEX.test(normalized) ||
    !ALLOWED_DISPLAY_NAME_REGEX.test(normalized)
  ) {
    return {
      ok: false,
      error: 'Tên hiển thị chứa ký tự đặc biệt không được hỗ trợ.'
    };
  }

  return { ok: true, value: normalized };
}

/**
 * Best-effort sanitizer for trusted/fallback display names (e.g. OAuth profiles or leaderboard rows).
 */
export function normalizeSafeDisplayName(
  raw: unknown,
  fallback: string = 'Kỳ thủ',
  maxLength: number = MAX_DISPLAY_NAME_LENGTH
): string {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw
    .normalize('NFKC')
    .replace(CONTROL_AND_FORMAT_REGEX, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return fallback;
  const sliced = Array.from(cleaned).slice(0, maxLength).join('').trim();
  const checked = sanitizeDisplayName(sliced, { maxLength });
  return checked.ok ? checked.value : fallback;
}

/**
 * Strip control, zero-width, variation-selector, and bidi-override characters from chat messages so
 * attackers cannot spoof message rendering order (e.g. U+202E RLO).
 */
export function sanitizeChatText(raw: string): string {
  return raw
    .normalize('NFKC')
    .replace(CONTROL_AND_FORMAT_REGEX, '')
    .replace(/[\r\n\t]+/g, ' ')
    .trim();
}

/**
 * Linear-time O(n) email validation immune to catastrophic regex backtracking (ReDoS).
 */
export function isValidEmailAddress(raw: string): boolean {
  if (typeof raw !== 'string') return false;
  const email = raw.trim();
  if (email.length < 5 || email.length > MAX_EMAIL_LENGTH) return false;

  for (let i = 0; i < email.length; i++) {
    const code = email.charCodeAt(i);
    if (code <= 32 || code === 127) return false;
  }

  const atIndex = email.indexOf('@');
  if (atIndex <= 0 || atIndex !== email.lastIndexOf('@')) return false;

  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);
  if (local.length > 64 || domain.length < 3 || domain.length > 253) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  if (domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) return false;

  const lastDot = domain.lastIndexOf('.');
  if (lastDot <= 0 || domain.length - lastDot - 1 < 2) return false;

  const labels = domain.split('.');
  for (const label of labels) {
    if (label.length === 0 || label.length > 63) return false;
    if (label.startsWith('-') || label.endsWith('-')) return false;
  }

  return true;
}

export function isSafeFirestoreUid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    SAFE_UID_REGEX.test(value) &&
    !FORBIDDEN_OBJECT_KEYS.has(value)
  );
}
