import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import {
  AccountDeleteRateLimiter,
  RECENT_LOGIN_MAX_AGE_SECONDS,
  handleAccountDeleteRequest,
  type AccountDeleteDeps
} from '../server/account-delete';
import { clearLocalAppData } from '../lib/firebase';

const FIXED_NOW_MS = 1_766_375_000_000;
const FRESH_AUTH_TIME = Math.floor(FIXED_NOW_MS / 1000) - 30;

function makeReq(
  body: string,
  headers: Record<string, string> = {}
): NextRequest {
  return new NextRequest('https://cotuong.example.com/api/account/delete', {
    method: 'POST',
    headers: {
      host: 'cotuong.example.com',
      origin: 'https://cotuong.example.com',
      'content-type': 'application/json',
      ...headers,
    },
    body,
  });
}

function makeDeps(overrides: Partial<AccountDeleteDeps> = {}): AccountDeleteDeps {
  return {
    isAdminAvailable: () => true,
    verifyToken: async () => ({ uid: 'user_123', authTime: FRESH_AUTH_TIME }),
    deleteAccount: async () => 'deleted',
    checkRateLimit: () => true,
    evictUser: () => {},
    now: () => FIXED_NOW_MS,
    ...overrides,
  };
}

describe('handleAccountDeleteRequest', () => {
  it('rejects untrusted Origin with 403', async () => {
    const req = makeReq(JSON.stringify({ confirm: true }), {
      origin: 'https://evil.example.net',
    });
    const res = await handleAccountDeleteRequest(req, makeDeps());
    assert.equal(res.status, 403);
  });

  it('rejects missing confirm flag with 400', async () => {
    const req = makeReq(JSON.stringify({ confirm: false }));
    const res = await handleAccountDeleteRequest(req, makeDeps());
    assert.equal(res.status, 400);
  });

  it('returns 501 with admin-unavailable when Admin SDK is not configured', async () => {
    const req = makeReq(JSON.stringify({ confirm: true }));
    const res = await handleAccountDeleteRequest(
      req,
      makeDeps({ isAdminAvailable: () => false })
    );
    assert.equal(res.status, 501);
    const json = (await res.json()) as { code?: string };
    assert.equal(json.code, 'admin-unavailable');
  });

  it('rejects missing or invalid Bearer token with 401', async () => {
    const reqNoHeader = makeReq(JSON.stringify({ confirm: true }));
    const res1 = await handleAccountDeleteRequest(reqNoHeader, makeDeps());
    assert.equal(res1.status, 401);

    const reqBadToken = makeReq(JSON.stringify({ confirm: true }), {
      authorization: 'Bearer invalid_tok',
    });
    const res2 = await handleAccountDeleteRequest(
      reqBadToken,
      makeDeps({ verifyToken: async () => null })
    );
    assert.equal(res2.status, 401);
  });

  it('rejects stale non-anonymous auth_time (> 5 minutes) with 401 requires-recent-login', async () => {
    const staleAuthTime = Math.floor(FIXED_NOW_MS / 1000) - (RECENT_LOGIN_MAX_AGE_SECONDS + 30);
    const req = makeReq(JSON.stringify({ confirm: true }), {
      authorization: 'Bearer stale_tok',
    });
    const res = await handleAccountDeleteRequest(
      req,
      makeDeps({
        verifyToken: async () => ({ uid: 'player_stale', authTime: staleAuthTime, isAnonymous: false }),
      })
    );
    assert.equal(res.status, 401);
    const json = (await res.json()) as { code?: string };
    assert.equal(json.code, 'requires-recent-login');
  });

  it('enforces strict 5 attempts per 15 minutes rate limit without colliding unknown-IP tokens', async () => {
    const limiter = new AccountDeleteRateLimiter();
    for (let i = 0; i < 5; i++) {
      const req = makeReq(JSON.stringify({ confirm: true }), {
        authorization: 'Bearer user_a_token',
      });
      const res = await handleAccountDeleteRequest(
        req,
        makeDeps({ checkRateLimit: (key) => limiter.check(key, FIXED_NOW_MS + i * 1000) })
      );
      assert.equal(res.status, 200);
    }

    // 6th attempt for same token is rejected with 429
    const blockedReq = makeReq(JSON.stringify({ confirm: true }), {
      authorization: 'Bearer user_a_token',
    });
    const blockedRes = await handleAccountDeleteRequest(
      blockedReq,
      makeDeps({ checkRateLimit: (key) => limiter.check(key, FIXED_NOW_MS + 6000) })
    );
    assert.equal(blockedRes.status, 429);

    // Different user token without IP header gets its own token-scoped bucket
    const otherUserReq = makeReq(JSON.stringify({ confirm: true }), {
      authorization: 'Bearer user_b_token',
    });
    const otherUserRes = await handleAccountDeleteRequest(
      otherUserReq,
      makeDeps({ checkRateLimit: (key) => limiter.check(key, FIXED_NOW_MS + 7000) })
    );
    assert.equal(otherUserRes.status, 200);
  });

  it('deletes verified user account, evicts in-memory sessions, and returns 200', async () => {
    let deletedUid: string | null = null;
    let evictedUid: string | null = null;
    let checkedRevoked = false;
    const req = makeReq(JSON.stringify({ confirm: true }), {
      authorization: 'Bearer valid_tok',
    });
    const res = await handleAccountDeleteRequest(
      req,
      makeDeps({
        verifyToken: async (_tok, checkRevoked) => {
          checkedRevoked = checkRevoked;
          return { uid: 'player_42', authTime: FRESH_AUTH_TIME };
        },
        deleteAccount: async (uid) => {
          deletedUid = uid;
          return 'deleted';
        },
        evictUser: (uid) => {
          evictedUid = uid;
        },
      })
    );
    assert.equal(res.status, 200);
    assert.equal(checkedRevoked, true);
    assert.equal(deletedUid, 'player_42');
    assert.equal(evictedUid, 'player_42');
    assert.ok(res.headers.get('x-request-id'));
  });
});

describe('clearLocalAppData', () => {
  it('removes only app-prefixed storage keys and preserves unrelated keys', () => {
    const createMockStorage = (initial: Record<string, string>) => {
      const store = new Map(Object.entries(initial));
      return {
        get length() {
          return store.size;
        },
        key(index: number) {
          return Array.from(store.keys())[index] ?? null;
        },
        removeItem(k: string) {
          store.delete(k);
        },
        snapshot() {
          return Object.fromEntries(store.entries());
        },
      };
    };

    const ls = createMockStorage({
      xq_auth_active: '1',
      xq_player_elo_standard: '1350',
      xiangqi_color_mode: 'dark',
      cotuong_trainer_daily_streak: '{}',
      unrelated_key: 'keep',
    });
    const ss = createMockStorage({
      xq_client_id: 'abc',
      chunk_reload_ts: '123',
      other_session: 'keep',
    });

    clearLocalAppData({ localStorage: ls, sessionStorage: ss });

    assert.deepEqual(ls.snapshot(), { unrelated_key: 'keep' });
    assert.deepEqual(ss.snapshot(), { other_session: 'keep' });
  });
});
