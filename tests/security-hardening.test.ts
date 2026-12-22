import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  MIN_PASSWORD_LENGTH,
  isSafeFirestoreUid,
  isValidEmailAddress,
  normalizeSafeDisplayName,
  sanitizeChatText,
  sanitizeDisplayName
} from '../lib/input-security';
import {
  extractBearerToken,
  isAllowedOrigin,
  resolveClientIpFromHeaders,
  resolveClientIpFromNodeRequest,
  safeTokenEquals,
  validateClientMessage
} from '../server/security';

describe('Security Hardening (Vectors #2, #7, #11, #14, #16, #19, #20, #28)', () => {
  it('#11 Rate Limit Spoofing: ignores forged CF-Connecting-IP when TRUSTED_IP_HEADER is unset', () => {
    const prevTrustProxy = process.env.TRUST_PROXY;
    const prevTrustedHeader = process.env.TRUSTED_IP_HEADER;
    const prevVercel = process.env.VERCEL;
    try {
      process.env.TRUST_PROXY = '1';
      delete process.env.TRUSTED_IP_HEADER;
      delete process.env.VERCEL;

      const ip = resolveClientIpFromNodeRequest({
        headers: {
          'cf-connecting-ip': '9.9.9.9',
          'x-vercel-forwarded-for': '8.8.8.8',
          'fly-client-ip': '7.7.7.7',
          'x-forwarded-for': '198.51.100.10, 203.0.113.55'
        },
        socket: { remoteAddress: '10.0.0.1' }
      });
      assert.equal(ip, '203.0.113.55');

      const headerIp = resolveClientIpFromHeaders(
        new Headers({
          'cf-connecting-ip': '9.9.9.9',
          'x-forwarded-for': '203.0.113.77'
        })
      );
      assert.equal(headerIp, '203.0.113.77');

      // Explicit opt-in TRUSTED_IP_HEADER works when configured
      process.env.TRUSTED_IP_HEADER = 'cf-connecting-ip';
      const cfIp = resolveClientIpFromNodeRequest({
        headers: {
          'cf-connecting-ip': '198.51.100.22',
          'x-forwarded-for': '203.0.113.55'
        }
      });
      assert.equal(cfIp, '198.51.100.22');

      // When explicit TRUSTED_IP_HEADER is missing, never fall back to spoofable X-Forwarded-For
      const missingHeaderSocketFallback = resolveClientIpFromNodeRequest({
        headers: {
          'x-forwarded-for': '203.0.113.99'
        },
        socket: { remoteAddress: '10.0.0.42' }
      });
      assert.equal(missingHeaderSocketFallback, '10.0.0.42');

      const missingHeaderApiFallback = resolveClientIpFromHeaders(
        new Headers({
          'x-forwarded-for': '203.0.113.99'
        })
      );
      assert.equal(missingHeaderApiFallback, undefined);
    } finally {
      if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY;
      else process.env.TRUST_PROXY = prevTrustProxy;
      if (prevTrustedHeader === undefined) delete process.env.TRUSTED_IP_HEADER;
      else process.env.TRUSTED_IP_HEADER = prevTrustedHeader;
      if (prevVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = prevVercel;
    }
  });

  it('#14 Timing Attacks: safeTokenEquals verifies exact matches without short-circuit', () => {
    assert.equal(safeTokenEquals('abc123secret', 'abc123secret'), true);
    assert.equal(safeTokenEquals('abc123secret', 'abc123secreX'), false);
    assert.equal(safeTokenEquals('abc123secret', 'short'), false);
    assert.equal(safeTokenEquals('', ''), false);
    assert.equal(safeTokenEquals(undefined, 'abc'), false);
  });

  it('#20 Unicode Homograph & Invisible Username Cloning: blocks confusable, Latin-Ext-B, non-ASCII digits & zero-width names', () => {
    // Mixed Latin + Cyrillic 'а' (U+0430)
    const mixed = sanitizeDisplayName('\u0430dmin');
    assert.equal(mixed.ok, false);

    // Pure Cyrillic confusable string looking like Latin "aeopc"
    const pureConfusable = sanitizeDisplayName('\u0430\u0435\u043E\u0440\u0441');
    assert.equal(pureConfusable.ok, false);

    // Extended IPA / dotless-i / Latin Extended-B / Armenian lookalikes rejected
    assert.equal(sanitizeDisplayName('\u0261uest').ok, false); // IPA script g
    assert.equal(sanitizeDisplayName('adm\u0131n').ok, false); // dotless i
    assert.equal(sanitizeDisplayName('m\u0585d').ok, false); // Armenian oh
    assert.equal(sanitizeDisplayName('adm\u0196n').ok, false); // Latin Extended-B Iota
    assert.equal(sanitizeDisplayName('play\u0185er').ok, false); // Latin Extended-B tone six
    assert.equal(sanitizeDisplayName('Player\u0661\u0662').ok, false); // Arabic-Indic digits

    // Standalone / Zalgo combining marks rejected while valid decomposed Vietnamese normalizes to NFC
    assert.equal(sanitizeDisplayName('a\u0301\u0308').ok, false);
    assert.equal(sanitizeDisplayName('x\u0301').ok, false);
    const decomposedVn = sanitizeDisplayName('Ba\u0301c');
    assert.equal(decomposedVn.ok, true);
    if (decomposedVn.ok) {
      assert.equal(decomposedVn.value, 'Bác');
    }

    // Variation selectors stripped cleanly so invisible suffixes cannot clone usernames
    const vsStripped = sanitizeDisplayName('admin\uFE00');
    assert.equal(vsStripped.ok, true);
    if (vsStripped.ok) {
      assert.equal(vsStripped.value, 'admin');
    }
    assert.equal(sanitizeChatText('Hello\uFE0F world'), 'Hello world');

    // Zero-width only string becomes empty and rejected
    const zwOnly = sanitizeDisplayName('\u200B\u200C\uFEFF');
    assert.equal(zwOnly.ok, false);

    // Bidi RLO stripped from chat & displayName
    assert.equal(sanitizeChatText('Hello \u202Eworld'), 'Hello world');

    // Valid Vietnamese diacritics (horn Ơ/Ư, breve, circumflex, tone, đ) + ASCII digits + CJK pass cleanly
    const validVn = sanitizeDisplayName('  Nguyễn Văn Ánh Ơn Ước 99 象棋  ');
    assert.equal(validVn.ok, true);
    if (validVn.ok) {
      assert.equal(validVn.value, 'Nguyễn Văn Ánh Ơn Ước 99 象棋');
    }
    const fullDiacritics = sanitizeDisplayName('Đặng Hữu Nghĩa Ổn Định Ở Ưu');
    assert.equal(fullDiacritics.ok, true);

    // Fallback sanitizer replaces homographs with fallback
    assert.equal(normalizeSafeDisplayName('\u0430dmin', 'Kỳ thủ'), 'Kỳ thủ');
  });

  it('#28 Password policy requires at least 8 characters', () => {
    assert.equal(MIN_PASSWORD_LENGTH, 8);
  });

  it('#2 Username Length: enforces strict 32-char cap without silent truncation', () => {
    const overLimit = 'a'.repeat(33);
    assert.equal(sanitizeDisplayName(overLimit).ok, false);
    const createRes = validateClientMessage({
      type: 'ROOM_CREATE',
      hostName: 'a'.repeat(55)
    });
    assert.equal(createRes.ok, false);
  });

  it('#7 ReDoS: email & bearer validators complete in linear time on adversarial input', () => {
    const start = performance.now();
    const evilEmail = `a@${'.'.repeat(10_000)} `;
    assert.equal(isValidEmailAddress(evilEmail), false);
    assert.equal(isValidEmailAddress('player@example.com'), true);
    assert.equal(isValidEmailAddress('bad..dot@example.com'), false);
    assert.equal(extractBearerToken(`Bearer ${' '.repeat(10_000)}tok`), null);
    assert.equal(extractBearerToken('Bearer valid.jwt.token'), 'valid.jwt.token');
    const elapsedMs = performance.now() - start;
    assert.ok(elapsedMs < 25, `Expected linear-time validation (<25ms), took ${elapsedMs}ms`);
  });

  it('#16 Prototype Pollution: blocks __proto__, constructor, prototype UIDs', () => {
    assert.equal(isSafeFirestoreUid('__proto__'), false);
    assert.equal(isSafeFirestoreUid('constructor'), false);
    assert.equal(isSafeFirestoreUid('prototype'), false);
    assert.equal(isSafeFirestoreUid('valid_Uid-123'), true);

    const res = validateClientMessage({
      type: 'FRIENDS_PRESENCE_QUERY',
      friendUids: ['__proto__']
    });
    assert.equal(res.ok, false);
  });

  it('#19 CSWSH: rejects plaintext http Origin on non-loopback production hosts and untrusted X-Forwarded-Host', () => {
    const prevTrustProxy = process.env.TRUST_PROXY;
    const prevTrustFwdHost = process.env.TRUST_FORWARDED_HOST;
    try {
      process.env.TRUST_PROXY = '1';
      delete process.env.TRUST_FORWARDED_HOST;

      // Plaintext http rejected in prod for non-loopback host
      assert.equal(
        isAllowedOrigin('http://cotuong.example.com', 'cotuong.example.com', { isDev: false }),
        false
      );
      // HTTPS accepted for same Host
      assert.equal(
        isAllowedOrigin('https://cotuong.example.com', 'cotuong.example.com', { isDev: false }),
        true
      );
      // Untrusted X-Forwarded-Host rejected unless TRUST_FORWARDED_HOST=1
      assert.equal(
        isAllowedOrigin('https://evil.example.com', 'cotuong.example.com', {
          isDev: false,
          forwardedHost: 'evil.example.com'
        }),
        false
      );
    } finally {
      if (prevTrustProxy === undefined) delete process.env.TRUST_PROXY;
      else process.env.TRUST_PROXY = prevTrustProxy;
      if (prevTrustFwdHost === undefined) delete process.env.TRUST_FORWARDED_HOST;
      else process.env.TRUST_FORWARDED_HOST = prevTrustFwdHost;
    }
  });
});
