import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NextRequest } from 'next/server';
import { handleAccountDeleteRequest, type AccountDeleteDeps } from '../server/account-delete';
import { clearLocalAppData } from '../lib/firebase';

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
    verifyToken: async () => ({ uid: 'user_123' }),
    deleteAccount: async () => 'deleted',
    checkRateLimit: () => true,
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

  it('deletes verified user account and returns 200', async () => {
    let deletedUid: string | null = null;
    let checkedRevoked = false;
    const req = makeReq(JSON.stringify({ confirm: true }), {
      authorization: 'Bearer valid_tok',
    });
    const res = await handleAccountDeleteRequest(
      req,
      makeDeps({
        verifyToken: async (_tok, checkRevoked) => {
          checkedRevoked = checkRevoked;
          return { uid: 'player_42' };
        },
        deleteAccount: async (uid) => {
          deletedUid = uid;
          return 'deleted';
        },
      })
    );
    assert.equal(res.status, 200);
    assert.equal(checkedRevoked, true);
    assert.equal(deletedUid, 'player_42');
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
