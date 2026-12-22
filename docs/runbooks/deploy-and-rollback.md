# Runbook: Deploy, Health Verification & Rollback

Applies to **Cờ Tướng - Xiangqi Master** (`cotuongonl`):
- **Web App (Next.js 15):** Vercel (or standalone Node server via `server.ts`)
- **Dedicated WebSocket Server (`server/ws-server.ts`):** Render / Koyeb container built from `Dockerfile.ws`
- **Database & Auth:** Firebase Authentication + Cloud Firestore (`firestore.rules`, `firestore.indexes.json`)

---

## 1. Pre-Deploy Verification Gate

Every release branch/PR MUST pass GitHub Actions (`.github/workflows/ci.yml`) or local equivalents before promoting:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm audit --audit-level=high
```

If `firestore.rules` changed, also verify against the Firestore Emulator before deploying rules:

```bash
npx -y firebase-tools@latest emulators:exec --only firestore "<rules-test-command>"
```

---

## 2. Health Probes & Expected Signals

| Target | Probe | Expected Response |
| --- | --- | --- |
| Web App | `GET /api/health` | `200 OK`, `{"status":"ok",...}`, `Cache-Control: no-store`, `X-Request-Id` header |
| WebSocket Server | `GET /health` (port `$PORT`, default `3001`) | `200 OK`, `{"status":"ok","service":"xiangqi-ws",...}`, `X-Request-Id` header |
| Security Headers | `HEAD /` | No `X-Powered-By`, `X-Frame-Options: DENY`, pinned CSP (no `*.firebaseapp.com` / `*.googleapis.com`) |
| Security Policy | `GET /.well-known/security.txt` | `200 OK`, valid `Contact:` and `Expires:` |
| Crawlers | `GET /robots.txt` | `200 OK`, disallows `/api/`, explicit rules for `*` and AI crawlers |

---

## 3. Rollout Decision Thresholds (Advance / Hold / Rollback)

Observe structured JSON logs (`ts`, `level`, `service`, `event`, `request_id`, `status`) for **15 minutes** after deploy:

| Metric / Signal | Advance | Hold (Investigate) | Rollback Immediately |
| --- | --- | --- | --- |
| HTTP 5xx rate (`/api/mp`, `/api/account/delete`, SSR) | `< 0.1%` | `0.1% – 1.0%` | `> 1.0%` sustained `>= 3 min` |
| `/api/health` or WS `/health` probe failures | `0` consecutive | `1` transient | `>= 2` consecutive |
| Ranked Elo persistence failures (`elo.persist_failed`) | `0` | `1 – 2` transient | `>= 3` in `5 min` |
| Account deletion failures (`account_delete.failed`) | `0` | `1` | `>= 2` or any 5xx spike |
| WS auth / origin rejections spike (`ws.upgrade_rejected`) | Baseline | `> 2x` baseline | Valid clients blocked (`403`/`401` surge) |
| Client ErrorBoundary spikes (`ui.error_boundary`) | `0` | Isolated 1 client | Multiple clients on same `digest` |

---

## 4. Rollback Procedures

### 4.1 Web App (Vercel)
1. Open Vercel Dashboard → Project `cotuongonl` → **Deployments**.
2. Select the last known-good Production deployment → **Promote to Production** (instant atomic rollback, `< 30s`).
3. Verify `curl -fsS https://<domain>/api/health` returns `200` and browser `/` loads cleanly with 0 console errors.

### 4.2 Dedicated WebSocket Server (Render / Koyeb)
1. **Render:** Service → **Events** → select previous healthy deploy → **Rollback to this deploy**.
2. **Koyeb:** Service → **Deployments** → **Redeploy** previous healthy image digest/commit.
3. Wait for container `HEALTHCHECK` (`GET /health`) to report healthy. Active rooms reset cleanly on restart; clients automatically re-queue or reconnect.
4. If WS server remains degraded while Web is healthy, clients automatically fall back to `/api/mp` HTTP transport.

### 4.3 Firestore Rules (`firestore.rules`)
1. Identify last good commit touching `firestore.rules`: `git log -n 5 -- firestore.rules`.
2. Check out that version on a hotfix branch and deploy rules only:
   ```bash
   npx -y firebase-tools@latest deploy --only firestore:rules --non-interactive --project <PROJECT_ID>
   ```
3. Confirm client reads/writes recover and no unauthorized access regressions occur.

---

## 5. Post-Incident Checklist

- Capture failing `request_id` values and single-line JSON log excerpts (`event`, `status`, `reason`).
- Never paste Bearer tokens, Firebase private keys, or user PII into incident tickets.
- Add a regression test under `tests/` reproducing the root cause before re-shipping.
