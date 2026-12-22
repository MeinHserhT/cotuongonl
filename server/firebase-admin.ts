import {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
  type App,
  type ServiceAccount
} from 'firebase-admin/app';
import { getAuth, type Auth, type DecodedIdToken } from 'firebase-admin/auth';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { type GameVariant, type PieceColor, getRankTier } from '../lib/xiangqi-types';
import type { UserProfileData } from '../lib/firebase';
import {
  MAX_EMAIL_LENGTH,
  isSafeFirestoreUid,
  normalizeSafeDisplayName
} from '../lib/input-security';
import { DEFAULT_PLAYER_ELO, clampElo } from './security';
import { type InternalLeaderboardEntry, calculateEloDelta } from './leaderboard';
import { logEvent } from './logger';

const ADMIN_APP_NAME = 'xiangqi-server-admin';
const MAX_ID_TOKEN_LENGTH = 8192;
const MAX_FRIEND_CLEANUP_BATCHES = 20;

export interface VerifiedFirebaseUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  isAnonymous: boolean;
  authTime?: number;
  exp?: number;
}

export interface RankedMatchPlayerInput {
  uid: string;
  name: string;
  email?: string | null;
  photoURL?: string | null;
  isAnonymous?: boolean;
}

export interface PersistRankedMatchParams {
  matchId: string;
  roomCode: string;
  variant: GameVariant;
  winner: PieceColor | 'draw';
  movesCount: number;
  durationSeconds: number;
  pgn?: string;
  red: RankedMatchPlayerInput;
  black: RankedMatchPlayerInput;
  playedAt?: string;
}

export interface UserElos {
  standard: number;
  jieqi: number;
}

export interface FirebaseAdminAdapter {
  verifyIdToken(token: string): Promise<VerifiedFirebaseUser | null>;
  getUserElos?(uid: string): Promise<UserElos | null>;
  getUserElo?(uid: string, variant: GameVariant): Promise<number | null>;
  fetchLeaderboard?(
    variant: GameVariant,
    limitCount?: number
  ): Promise<InternalLeaderboardEntry[] | null>;
  getAcceptedFriendUids?(uid: string): Promise<Set<string> | null>;
  persistRankedMatch(params: PersistRankedMatchParams): Promise<boolean>;
}

interface AdminContext {
  app: App;
  auth: Auth;
  db: Firestore;
}

interface AdminSingletonState {
  ctx: AdminContext | null;
  unavailable: boolean;
  warnedNoCreds: boolean;
}

const globalForFirebaseAdmin = globalThis as unknown as {
  __xiangqiFirebaseAdmin?: AdminSingletonState;
};

function getAdminSingletonState(): AdminSingletonState {
  if (!globalForFirebaseAdmin.__xiangqiFirebaseAdmin) {
    globalForFirebaseAdmin.__xiangqiFirebaseAdmin = {
      ctx: null,
      unavailable: false,
      warnedNoCreds: false
    };
  }
  return globalForFirebaseAdmin.__xiangqiFirebaseAdmin;
}

function resolveFirestoreInstance(app: App): Firestore {
  const configuredDbId =
    process.env.FIREBASE_DATABASE_ID?.trim() || firebaseConfig.firestoreDatabaseId;
  if (configuredDbId && configuredDbId !== '(default)') {
    return getFirestore(app, configuredDbId);
  }
  return getFirestore(app);
}

function getLazyAdminContext(): AdminContext | null {
  const state = getAdminSingletonState();
  if (state.ctx) return state.ctx;
  if (state.unavailable) return null;

  const existingApp = getApps().find((a) => a.name === ADMIN_APP_NAME);
  if (existingApp) {
    state.ctx = {
      app: existingApp,
      auth: getAuth(existingApp),
      db: resolveFirestoreInstance(existingApp)
    };
    return state.ctx;
  }

  const rawServiceAccount = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawServiceAccount) {
    try {
      const parsed: unknown = JSON.parse(rawServiceAccount);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Service account JSON must be an object');
      }
      const obj = parsed as Record<string, unknown>;
      const rawProjectId =
        (typeof obj.project_id === 'string' && obj.project_id.trim()) ||
        (typeof obj.projectId === 'string' && obj.projectId.trim()) ||
        process.env.FIREBASE_PROJECT_ID?.trim() ||
        firebaseConfig.projectId ||
        'hello-world-2a393';
      const rawClientEmail =
        (typeof obj.client_email === 'string' && obj.client_email.trim()) ||
        (typeof obj.clientEmail === 'string' && obj.clientEmail.trim()) ||
        '';
      const rawPrivateKey =
        (typeof obj.private_key === 'string' && obj.private_key) ||
        (typeof obj.privateKey === 'string' && obj.privateKey) ||
        '';

      if (!rawClientEmail || !rawPrivateKey) {
        throw new Error('Missing client_email or private_key in FIREBASE_SERVICE_ACCOUNT_JSON');
      }

      const serviceAccount: ServiceAccount = {
        projectId: rawProjectId,
        clientEmail: rawClientEmail,
        privateKey: rawPrivateKey.replace(/\\n/g, '\n')
      };

      const app = initializeApp(
        {
          credential: cert(serviceAccount),
          projectId: rawProjectId
        },
        ADMIN_APP_NAME
      );

      state.ctx = {
        app,
        auth: getAuth(app),
        db: resolveFirestoreInstance(app)
      };
      return state.ctx;
    } catch {
      if (!state.warnedNoCreds) {
        state.warnedNoCreds = true;
        console.warn(
          '[firebase-admin] Failed to initialize from FIREBASE_SERVICE_ACCOUNT_JSON. Running without server-side Firestore Elo persistence.'
        );
      }
      state.unavailable = true;
      return null;
    }
  }

  const hasAdcSignal =
    Boolean(process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim()) ||
    Boolean(process.env.K_SERVICE?.trim()) ||
    process.env.FIREBASE_USE_ADC === 'true';

  if (hasAdcSignal) {
    try {
      const projectId =
        process.env.FIREBASE_PROJECT_ID?.trim() ||
        process.env.GOOGLE_CLOUD_PROJECT?.trim() ||
        process.env.GCLOUD_PROJECT?.trim() ||
        firebaseConfig.projectId ||
        'hello-world-2a393';

      const app = initializeApp(
        {
          credential: applicationDefault(),
          projectId
        },
        ADMIN_APP_NAME
      );

      state.ctx = {
        app,
        auth: getAuth(app),
        db: resolveFirestoreInstance(app)
      };
      return state.ctx;
    } catch {
      if (!state.warnedNoCreds) {
        state.warnedNoCreds = true;
        console.warn(
          '[firebase-admin] Failed to initialize via Application Default Credentials. Running without server-side Firestore Elo persistence.'
        );
      }
      state.unavailable = true;
      return null;
    }
  }

  if (!state.warnedNoCreds) {
    state.warnedNoCreds = true;
    console.warn(
      '[firebase-admin] No Firebase Admin credentials configured (set FIREBASE_SERVICE_ACCOUNT_JSON or ADC). Running without server-side Firestore Elo persistence.'
    );
  }
  state.unavailable = true;
  return null;
}

function buildDefaultUserProfile(player: RankedMatchPlayerInput, nowIso: string): UserProfileData {
  const defaultTier = getRankTier(DEFAULT_PLAYER_ELO).tier;
  const safeName = normalizeSafeDisplayName(player.name, 'Kỳ thủ');
  const trimmedEmail = typeof player.email === 'string' ? player.email.trim() : '';
  const safeEmail =
    trimmedEmail.length > 0 && trimmedEmail.length <= MAX_EMAIL_LENGTH ? trimmedEmail : null;

  return {
    uid: player.uid,
    email: safeEmail,
    displayName: safeName,
    photoURL: null,
    createdAt: nowIso,
    updatedAt: nowIso,
    isAnonymous: Boolean(player.isAnonymous),
    elo: DEFAULT_PLAYER_ELO,
    eloStandard: DEFAULT_PLAYER_ELO,
    eloJieqi: DEFAULT_PLAYER_ELO,
    rankTier: defaultTier,
    rankTierStandard: defaultTier,
    rankTierJieqi: defaultTier,
    gamesPlayed: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    winRate: 0,
    gamesPlayedStandard: 0,
    winsStandard: 0,
    lossesStandard: 0,
    drawsStandard: 0,
    winRateStandard: 0,
    gamesPlayedJieqi: 0,
    winsJieqi: 0,
    lossesJieqi: 0,
    drawsJieqi: 0,
    winRateJieqi: 0
  };
}

function buildPlayerUpdatePayload(
  existing: Partial<UserProfileData>,
  isJieqi: boolean,
  nextElo: number,
  result: 'win' | 'loss' | 'draw',
  nowIso: string
): Partial<UserProfileData> {
  const won = result === 'win';
  const lost = result === 'loss';
  const drew = result === 'draw';

  const gamesPlayed = (existing.gamesPlayed ?? 0) + 1;
  const wins = (existing.wins ?? 0) + (won ? 1 : 0);
  const losses = (existing.losses ?? 0) + (lost ? 1 : 0);
  const draws = (existing.draws ?? 0) + (drew ? 1 : 0);
  const winRate = gamesPlayed > 0 ? Math.round((wins / gamesPlayed) * 100) : 0;
  const nextTier = getRankTier(nextElo).tier;

  if (isJieqi) {
    const gamesPlayedJieqi = (existing.gamesPlayedJieqi ?? 0) + 1;
    const winsJieqi = (existing.winsJieqi ?? 0) + (won ? 1 : 0);
    const lossesJieqi = (existing.lossesJieqi ?? 0) + (lost ? 1 : 0);
    const drawsJieqi = (existing.drawsJieqi ?? 0) + (drew ? 1 : 0);
    const winRateJieqi =
      gamesPlayedJieqi > 0 ? Math.round((winsJieqi / gamesPlayedJieqi) * 100) : 0;

    return {
      eloJieqi: nextElo,
      rankTierJieqi: nextTier,
      gamesPlayedJieqi,
      winsJieqi,
      lossesJieqi,
      drawsJieqi,
      winRateJieqi,
      gamesPlayed,
      wins,
      losses,
      draws,
      winRate,
      updatedAt: nowIso
    };
  }

  const gamesPlayedStandard = (existing.gamesPlayedStandard ?? existing.gamesPlayed ?? 0) + 1;
  const winsStandard = (existing.winsStandard ?? existing.wins ?? 0) + (won ? 1 : 0);
  const lossesStandard = (existing.lossesStandard ?? existing.losses ?? 0) + (lost ? 1 : 0);
  const drawsStandard = (existing.drawsStandard ?? existing.draws ?? 0) + (drew ? 1 : 0);
  const winRateStandard =
    gamesPlayedStandard > 0 ? Math.round((winsStandard / gamesPlayedStandard) * 100) : 0;

  return {
    elo: nextElo,
    eloStandard: nextElo,
    rankTier: nextTier,
    rankTierStandard: nextTier,
    gamesPlayedStandard,
    winsStandard,
    lossesStandard,
    drawsStandard,
    winRateStandard,
    gamesPlayed,
    wins,
    losses,
    draws,
    winRate,
    updatedAt: nowIso
  };
}

export function isFirebaseAdminAvailable(): boolean {
  return getLazyAdminContext() !== null;
}

export async function verifyFirebaseIdToken(
  token: string,
  checkRevoked: boolean = false
): Promise<VerifiedFirebaseUser | null> {
  if (typeof token !== 'string') return null;
  const trimmed = token.trim();
  if (trimmed.length === 0 || trimmed.length > MAX_ID_TOKEN_LENGTH) {
    return null;
  }

  const ctx = getLazyAdminContext();
  if (!ctx) return null;

  try {
    const decoded: DecodedIdToken = await ctx.auth.verifyIdToken(trimmed, checkRevoked);
    if (!decoded || !isSafeFirestoreUid(decoded.uid)) {
      return null;
    }
    return {
      uid: decoded.uid,
      email: typeof decoded.email === 'string' && decoded.email_verified === true ? decoded.email : null,
      displayName: typeof decoded.name === 'string' ? normalizeSafeDisplayName(decoded.name, '') || null : null,
      photoURL: null,
      isAnonymous: decoded.firebase?.sign_in_provider === 'anonymous',
      authTime: typeof decoded.auth_time === 'number' && Number.isFinite(decoded.auth_time) ? decoded.auth_time : undefined,
      exp: typeof decoded.exp === 'number' && Number.isFinite(decoded.exp) ? decoded.exp : undefined
    };
  } catch {
    return null;
  }
}

export async function deleteUserAccountAndData(
  uid: string
): Promise<'deleted' | 'unavailable' | 'error'> {
  if (!isSafeFirestoreUid(uid)) {
    return 'error';
  }

  const ctx = getLazyAdminContext();
  if (!ctx) return 'unavailable';

  try {
    const userDocRef = ctx.db.collection('users').doc(uid);
    // Clean up all reciprocal friend pointers in paginated batches before deleting the user's own subcollections.
    let lastFriendDoc: FirebaseFirestore.QueryDocumentSnapshot | null = null;
    for (let batchIdx = 0; batchIdx < MAX_FRIEND_CLEANUP_BATCHES; batchIdx++) {
      let queryRef = userDocRef.collection('friends').orderBy('__name__').limit(500);
      if (lastFriendDoc) {
        queryRef = queryRef.startAfter(lastFriendDoc);
      }
      const friendsSnap = await queryRef.get();
      if (friendsSnap.empty) break;

      await Promise.allSettled(
        friendsSnap.docs
          .filter((d) => isSafeFirestoreUid(d.id))
          .map((d) =>
            ctx.db.collection('users').doc(d.id).collection('friends').doc(uid).delete()
          )
      );

      if (friendsSnap.size < 500) break;
      lastFriendDoc = friendsSnap.docs[friendsSnap.docs.length - 1] ?? null;
      if (!lastFriendDoc) break;
    }

    await ctx.db.recursiveDelete(userDocRef);

    try {
      await ctx.auth.deleteUser(uid);
    } catch (authErr) {
      const code =
        authErr && typeof authErr === 'object' && 'code' in authErr && typeof authErr.code === 'string'
          ? authErr.code
          : '';
      if (code !== 'auth/user-not-found') {
        throw authErr;
      }
    }

    return 'deleted';
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
        ? err.code
        : 'unknown';
    logEvent('warn', 'firebase_admin.account_delete_failed', { err_code: code }, 'cotuongonl-server');
    return 'error';
  }
}

export async function getUserElosFromFirestore(uid: string): Promise<UserElos | null> {
  if (!isSafeFirestoreUid(uid)) {
    return null;
  }

  const ctx = getLazyAdminContext();
  if (!ctx) return null;

  try {
    const snap = await ctx.db.collection('users').doc(uid).get();
    if (!snap.exists) {
      return { standard: DEFAULT_PLAYER_ELO, jieqi: DEFAULT_PLAYER_ELO };
    }
    const data = (snap.data() || {}) as Partial<UserProfileData>;
    return {
      standard: clampElo(data.eloStandard ?? data.elo ?? DEFAULT_PLAYER_ELO),
      jieqi: clampElo(data.eloJieqi ?? DEFAULT_PLAYER_ELO)
    };
  } catch {
    return null;
  }
}

export async function getUserEloFromFirestore(
  uid: string,
  variant: GameVariant
): Promise<number | null> {
  const elos = await getUserElosFromFirestore(uid);
  if (!elos) return null;
  return variant === 'jieqi' ? elos.jieqi : elos.standard;
}

export async function fetchGlobalLeaderboardFromFirestore(
  variant: GameVariant,
  limitCount: number = 20
): Promise<InternalLeaderboardEntry[] | null> {
  const ctx = getLazyAdminContext();
  if (!ctx) return null;

  const safeLimit = Number.isFinite(limitCount)
    ? Math.min(50, Math.max(1, Math.floor(limitCount)))
    : 20;
  const fetchLimit = Math.min(100, safeLimit * 2);
  const isJieqi = variant === 'jieqi';
  const eloField = isJieqi ? 'eloJieqi' : 'eloStandard';

  try {
    const snap = await ctx.db
      .collection('users')
      .orderBy(eloField, 'desc')
      .limit(fetchLimit)
      .get();

    const entries: InternalLeaderboardEntry[] = [];
    for (const docSnap of snap.docs) {
      if (entries.length >= safeLimit) break;
      const data = (docSnap.data() || {}) as Partial<UserProfileData>;
      if (data.isAnonymous) continue;

      const elo = clampElo(
        isJieqi
          ? (data.eloJieqi ?? DEFAULT_PLAYER_ELO)
          : (data.eloStandard ?? data.elo ?? DEFAULT_PLAYER_ELO)
      );
      const wins = Math.max(
        0,
        Math.floor(isJieqi ? (data.winsJieqi ?? 0) : (data.winsStandard ?? data.wins ?? 0))
      );
      const losses = Math.max(
        0,
        Math.floor(isJieqi ? (data.lossesJieqi ?? 0) : (data.lossesStandard ?? data.losses ?? 0))
      );
      const draws = Math.max(
        0,
        Math.floor(isJieqi ? (data.drawsJieqi ?? 0) : (data.drawsStandard ?? data.draws ?? 0))
      );
      const total = wins + losses + draws;
      const winRate = total > 0 ? Math.round((wins / total) * 100) : 0;

      entries.push({
        uid: docSnap.id,
        rank: entries.length + 1,
        name: normalizeSafeDisplayName(data.displayName, 'Kỳ thủ'),
        elo,
        tier: getRankTier(elo).tier,
        wins,
        losses,
        draws,
        winRate,
        variant
      });
    }

    return entries;
  } catch {
    return null;
  }
}

export async function getAcceptedFriendUidsFromFirestore(
  uid: string
): Promise<Set<string> | null> {
  if (!isSafeFirestoreUid(uid)) {
    return null;
  }

  const ctx = getLazyAdminContext();
  if (!ctx) return null;

  try {
    const snap = await ctx.db
      .collection('users')
      .doc(uid)
      .collection('friends')
      .where('status', '==', 'accepted')
      .limit(200)
      .get();

    const accepted = new Set<string>();
    for (const docSnap of snap.docs) {
      if (isSafeFirestoreUid(docSnap.id)) {
        accepted.add(docSnap.id);
      }
    }
    return accepted;
  } catch {
    return null;
  }
}

async function doesAuthUserExist(auth: Auth, uid: string): Promise<boolean> {
  try {
    const userRecord = await auth.getUser(uid);
    return !userRecord.disabled;
  } catch {
    return false;
  }
}

export async function persistRankedMatchTransaction(
  params: PersistRankedMatchParams
): Promise<boolean> {
  if (!params.red?.uid || !params.black?.uid) {
    return false;
  }
  if (params.red.uid === params.black.uid) {
    return false;
  }
  if (params.red.isAnonymous || params.black.isAnonymous) {
    return false;
  }
  if (
    !isSafeFirestoreUid(params.red.uid) ||
    !isSafeFirestoreUid(params.black.uid) ||
    !isSafeFirestoreUid(params.matchId)
  ) {
    return false;
  }

  const ctx = getLazyAdminContext();
  if (!ctx) return false;

  const isJieqi = params.variant === 'jieqi';
  const nowIso = (params.playedAt || new Date().toISOString()).slice(0, 64);

  try {
    return await ctx.db.runTransaction(async (tx) => {
      const redUserRef = ctx.db.collection('users').doc(params.red.uid);
      const blackUserRef = ctx.db.collection('users').doc(params.black.uid);
      const redMatchRef = redUserRef.collection('matches').doc(params.matchId);
      const blackMatchRef = blackUserRef.collection('matches').doc(params.matchId);
      const redH2hRef = redUserRef.collection('h2h').doc(params.black.uid);
      const blackH2hRef = blackUserRef.collection('h2h').doc(params.red.uid);

      const [redSnap, blackSnap, redMatchSnap, blackMatchSnap, redH2hSnap, blackH2hSnap] =
        await Promise.all([
          tx.get(redUserRef),
          tx.get(blackUserRef),
          tx.get(redMatchRef),
          tx.get(blackMatchRef),
          tx.get(redH2hRef),
          tx.get(blackH2hRef)
        ]);

      if (redMatchSnap.exists || blackMatchSnap.exists) {
        return false;
      }

      // Never resurrect a deleted/disabled user profile if a match finishes concurrently with account deletion.
      if (!redSnap.exists && !(await doesAuthUserExist(ctx.auth, params.red.uid))) {
        return false;
      }
      if (!blackSnap.exists && !(await doesAuthUserExist(ctx.auth, params.black.uid))) {
        return false;
      }

      const redDefaults = buildDefaultUserProfile(params.red, nowIso);
      const blackDefaults = buildDefaultUserProfile(params.black, nowIso);

      const redData: Partial<UserProfileData> = redSnap.exists
        ? ((redSnap.data() || {}) as Partial<UserProfileData>)
        : redDefaults;
      const blackData: Partial<UserProfileData> = blackSnap.exists
        ? ((blackSnap.data() || {}) as Partial<UserProfileData>)
        : blackDefaults;

      if (redData.isAnonymous || blackData.isAnonymous) {
        return false;
      }

      const curRedElo = clampElo(
        isJieqi
          ? (redData.eloJieqi ?? DEFAULT_PLAYER_ELO)
          : (redData.eloStandard ?? redData.elo ?? DEFAULT_PLAYER_ELO)
      );
      const curBlackElo = clampElo(
        isJieqi
          ? (blackData.eloJieqi ?? DEFAULT_PLAYER_ELO)
          : (blackData.eloStandard ?? blackData.elo ?? DEFAULT_PLAYER_ELO)
      );

      const rScore = params.winner === 'r' ? 1 : params.winner === 'draw' ? 0.5 : 0;
      const redDelta = calculateEloDelta(curRedElo, curBlackElo, rScore);
      const blackDelta = -redDelta;

      const nextRedElo = clampElo(curRedElo + redDelta);
      const nextBlackElo = clampElo(curBlackElo + blackDelta);

      const redResult: 'win' | 'loss' | 'draw' =
        params.winner === 'draw' ? 'draw' : params.winner === 'r' ? 'win' : 'loss';
      const blackResult: 'win' | 'loss' | 'draw' =
        params.winner === 'draw' ? 'draw' : params.winner === 'b' ? 'win' : 'loss';

      const redUpdate = buildPlayerUpdatePayload(redData, isJieqi, nextRedElo, redResult, nowIso);
      const blackUpdate = buildPlayerUpdatePayload(
        blackData,
        isJieqi,
        nextBlackElo,
        blackResult,
        nowIso
      );

      if (!redSnap.exists) {
        tx.set(redUserRef, { ...redDefaults, ...redUpdate });
      } else {
        tx.set(redUserRef, redUpdate, { merge: true });
      }

      if (!blackSnap.exists) {
        tx.set(blackUserRef, { ...blackDefaults, ...blackUpdate });
      } else {
        tx.set(blackUserRef, blackUpdate, { merge: true });
      }

      const safeMovesCount = Math.max(0, Math.floor(params.movesCount || 0));
      const safeDurationSeconds = Math.max(0, Math.floor(params.durationSeconds || 0));
      const safePgn =
        typeof params.pgn === 'string' && params.pgn.trim().length > 0
          ? params.pgn.slice(0, 10000)
          : undefined;
      const safeBlackName = normalizeSafeDisplayName(params.black.name, 'Kỳ thủ Online');
      const safeRedName = normalizeSafeDisplayName(params.red.name, 'Kỳ thủ Online');

      const redMatchDoc: Record<string, unknown> = {
        userId: params.red.uid,
        opponentName: safeBlackName,
        opponentType: 'online',
        playerColor: 'r',
        result: redResult,
        movesCount: safeMovesCount,
        durationSeconds: safeDurationSeconds,
        date: nowIso,
        eloChange: redDelta,
        finalElo: nextRedElo,
        variant: isJieqi ? 'jieqi' : 'standard'
      };
      if (safePgn) {
        redMatchDoc.pgn = safePgn;
      }

      const blackMatchDoc: Record<string, unknown> = {
        userId: params.black.uid,
        opponentName: safeRedName,
        opponentType: 'online',
        playerColor: 'b',
        result: blackResult,
        movesCount: safeMovesCount,
        durationSeconds: safeDurationSeconds,
        date: nowIso,
        eloChange: blackDelta,
        finalElo: nextBlackElo,
        variant: isJieqi ? 'jieqi' : 'standard'
      };
      if (safePgn) {
        blackMatchDoc.pgn = safePgn;
      }

      tx.set(redMatchRef, redMatchDoc);
      tx.set(blackMatchRef, blackMatchDoc);

      const prevRedH2h = (redH2hSnap.exists ? redH2hSnap.data() : {}) as {
        wins?: number;
        losses?: number;
        draws?: number;
      };
      const prevBlackH2h = (blackH2hSnap.exists ? blackH2hSnap.data() : {}) as {
        wins?: number;
        losses?: number;
        draws?: number;
      };

      tx.set(redH2hRef, {
        opponentUid: params.black.uid,
        opponentName: safeBlackName,
        wins: (typeof prevRedH2h.wins === 'number' ? prevRedH2h.wins : 0) + (redResult === 'win' ? 1 : 0),
        losses: (typeof prevRedH2h.losses === 'number' ? prevRedH2h.losses : 0) + (redResult === 'loss' ? 1 : 0),
        draws: (typeof prevRedH2h.draws === 'number' ? prevRedH2h.draws : 0) + (redResult === 'draw' ? 1 : 0),
        lastPlayedAt: nowIso
      });

      tx.set(blackH2hRef, {
        opponentUid: params.red.uid,
        opponentName: safeRedName,
        wins: (typeof prevBlackH2h.wins === 'number' ? prevBlackH2h.wins : 0) + (blackResult === 'win' ? 1 : 0),
        losses: (typeof prevBlackH2h.losses === 'number' ? prevBlackH2h.losses : 0) + (blackResult === 'loss' ? 1 : 0),
        draws: (typeof prevBlackH2h.draws === 'number' ? prevBlackH2h.draws : 0) + (blackResult === 'draw' ? 1 : 0),
        lastPlayedAt: nowIso
      });

      return true;
    });
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
        ? err.code
        : 'unknown';
    logEvent('warn', 'firebase_admin.ranked_persist_failed', { err_code: code }, 'cotuongonl-server');
    return false;
  }
}

export function createDefaultFirebaseAdminAdapter(): FirebaseAdminAdapter {
  return {
    verifyIdToken: (token: string) => verifyFirebaseIdToken(token, true),
    getUserElos: getUserElosFromFirestore,
    getUserElo: getUserEloFromFirestore,
    fetchLeaderboard: fetchGlobalLeaderboardFromFirestore,
    getAcceptedFriendUids: getAcceptedFriendUidsFromFirestore,
    persistRankedMatch: persistRankedMatchTransaction
  };
}
