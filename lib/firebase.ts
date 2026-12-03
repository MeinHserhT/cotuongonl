import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, User } from 'firebase/auth';
import { initializeFirestore, getFirestore, doc, getDoc, setDoc, collection, addDoc, getDocs, deleteDoc, query, orderBy, limit } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { getRankTier } from './xiangqi-types';

function resolveFirebaseRuntimeConfig() {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || firebaseConfig.apiKey;
  const authDomain =
    process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || firebaseConfig.authDomain;
  const projectId =
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || firebaseConfig.projectId;
  const storageBucket =
    process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || firebaseConfig.storageBucket;
  const messagingSenderId =
    process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() ||
    firebaseConfig.messagingSenderId;
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() || firebaseConfig.appId;

  const hasCustomProjectEnv = Boolean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim());
  const rawDatabaseId =
    process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID?.trim() ??
    (hasCustomProjectEnv ? '(default)' : firebaseConfig.firestoreDatabaseId);
  const databaseId =
    rawDatabaseId && rawDatabaseId !== '(default)' ? rawDatabaseId : undefined;

  return {
    config: {
      apiKey,
      authDomain,
      projectId,
      storageBucket,
      messagingSenderId,
      appId,
    },
    databaseId,
  };
}

const runtimeFirebase = resolveFirebaseRuntimeConfig();
const app = !getApps().length ? initializeApp(runtimeFirebase.config) : getApp();

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

function initDb() {
  const dbId = runtimeFirebase.databaseId;
  try {
    return dbId
      ? initializeFirestore(app, { experimentalAutoDetectLongPolling: true }, dbId)
      : initializeFirestore(app, { experimentalAutoDetectLongPolling: true });
  } catch {
    return dbId ? getFirestore(app, dbId) : getFirestore(app);
  }
}

export const db = initDb();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  code: string;
  operationType: OperationType;
}

function extractSafeFirestoreCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error && typeof error.code === 'string') {
    const raw = error.code.toLowerCase();
    if (raw.includes('permission-denied')) return 'permission-denied';
    if (raw.includes('unauthenticated')) return 'unauthenticated';
    if (raw.includes('unavailable')) return 'unavailable';
    if (raw.includes('resource-exhausted')) return 'resource-exhausted';
    if (raw.includes('invalid-argument')) return 'invalid-argument';
    if (raw.includes('not-found')) return 'not-found';
  }
  return 'unknown';
}

function getSafeFirestoreErrorMessage(code: string, operationType: OperationType): string {
  switch (code) {
    case 'permission-denied':
      return 'Bạn không có quyền thực hiện thao tác này. Vui lòng kiểm tra trạng thái đăng nhập.';
    case 'unauthenticated':
      return 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.';
    case 'unavailable':
      return 'Không thể kết nối máy chủ lưu trữ đám mây. Vui lòng thử lại sau.';
    case 'resource-exhausted':
      return 'Hệ thống đang tạm quá tải. Vui lòng thử lại sau ít phút.';
    case 'invalid-argument':
      return 'Dữ liệu không hợp lệ, không thể đồng bộ lên đám mây.';
    default:
      if (operationType === OperationType.DELETE) {
        return 'Không thể xóa dữ liệu trên đám mây. Vui lòng thử lại sau.';
      }
      if (operationType === OperationType.CREATE || operationType === OperationType.WRITE) {
        return 'Không thể lưu dữ liệu lên đám mây. Vui lòng thử lại sau.';
      }
      return 'Không thể đồng bộ dữ liệu đám mây. Vui lòng thử lại sau.';
  }
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  _path: string | null
): never {
  void _path;
  const code = extractSafeFirestoreCode(error);
  console.error(`[Firestore] ${operationType} failed (${code})`);
  throw new Error(getSafeFirestoreErrorMessage(code, operationType));
}

export interface UserProfileData {
  uid: string;
  email: string | null;
  displayName: string;
  photoURL: string | null;
  createdAt: string;
  updatedAt: string;
  elo: number; // General / Standard fallback
  eloStandard?: number;
  eloJieqi?: number;
  rankTier: string;
  rankTierStandard?: string;
  rankTierJieqi?: string;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  winRate: number;
  // Cờ Ngửa (Standard) stats
  gamesPlayedStandard?: number;
  winsStandard?: number;
  lossesStandard?: number;
  drawsStandard?: number;
  winRateStandard?: number;
  // Cờ Úp (Jieqi) stats
  gamesPlayedJieqi?: number;
  winsJieqi?: number;
  lossesJieqi?: number;
  drawsJieqi?: number;
  winRateJieqi?: number;
  isAnonymous?: boolean;
}

export interface MatchRecordData {
  id: string;
  userId: string;
  opponentName: string;
  opponentType: 'ai' | 'pvp' | 'online';
  difficulty?: string;
  playerColor: 'r' | 'b';
  result: 'win' | 'loss' | 'draw';
  movesCount: number;
  durationSeconds: number;
  date: string;
  eloChange: number;
  finalElo: number;
  variant?: 'standard' | 'jieqi';
  pgn?: string;
}

export interface SavedGameData {
  id: string;
  userId: string;
  name: string;
  gameMode: string;
  variant?: 'standard' | 'jieqi';
  turn: 'r' | 'b';
  boardJson: string;
  hiddenBoardJson?: string | null;
  movesJson: string;
  capturedRed: string[];
  capturedBlack: string[];
  difficulty?: string;
  timeLimit: number;
  updatedAt: string;
}

export function createDefaultProfile(user: User): UserProfileData {
  const defaultElo = 1200;
  const rank = getRankTier(defaultElo);
  const rawPhoto = user.photoURL ? String(user.photoURL) : null;
  const safePhoto = rawPhoto && rawPhoto.length <= 480 ? rawPhoto : null;
  const emailPrefix = user.email ? user.email.split('@')[0]?.trim() : '';
  const safeName = (
    user.displayName?.trim() ||
    (user.isAnonymous ? 'Kỳ thủ Ẩn danh' : (emailPrefix || 'Kỳ thủ mới'))
  ).slice(0, 90);
  const safeEmail = user.email ? user.email.slice(0, 100) : null;

  return {
    uid: user.uid,
    email: safeEmail,
    displayName: safeName,
    photoURL: safePhoto,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    elo: defaultElo,
    eloStandard: defaultElo,
    eloJieqi: defaultElo,
    rankTier: rank.tier,
    rankTierStandard: rank.tier,
    rankTierJieqi: rank.tier,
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
    winRateJieqi: 0,
    isAnonymous: Boolean(user.isAnonymous)
  };
}

export async function getOrCreateUserProfile(user: User): Promise<UserProfileData> {
  const fallback = createDefaultProfile(user);
  const userRef = doc(db, 'users', user.uid);
  
  try {
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      const data = snap.data() as UserProfileData;
      const eloStd = data.eloStandard ?? data.elo ?? 1200;
      const eloJq = data.eloJieqi ?? 1200;
      const tierStd = getRankTier(eloStd);
      const tierJq = getRankTier(eloJq);
      return {
        ...data,
        elo: eloStd,
        eloStandard: eloStd,
        eloJieqi: eloJq,
        rankTier: tierStd.tier,
        rankTierStandard: tierStd.tier,
        rankTierJieqi: tierJq.tier,
        gamesPlayedStandard: data.gamesPlayedStandard ?? data.gamesPlayed ?? 0,
        winsStandard: data.winsStandard ?? data.wins ?? 0,
        lossesStandard: data.lossesStandard ?? data.losses ?? 0,
        drawsStandard: data.drawsStandard ?? data.draws ?? 0,
        gamesPlayedJieqi: data.gamesPlayedJieqi ?? 0,
        winsJieqi: data.winsJieqi ?? 0,
        lossesJieqi: data.lossesJieqi ?? 0,
        drawsJieqi: data.drawsJieqi ?? 0
      };
    }

    try {
      await setDoc(userRef, fallback);
    } catch (writeError) {
      console.warn('Could not write profile to Firestore (check Firestore Rules):', writeError);
    }
    return fallback;
  } catch (error) {
    console.warn('Could not read profile from Firestore (check Firestore Rules):', error);
    return fallback;
  }
}

function clampMatchFinalElo(elo: unknown): number {
  if (typeof elo !== 'number' || !Number.isFinite(elo)) {
    return 1200;
  }
  return Math.min(4000, Math.max(500, Math.round(elo)));
}

export async function recordMatchProgress(
  userId: string,
  match: Omit<MatchRecordData, 'id' | 'userId' | 'finalElo'> & { variant?: 'standard' | 'jieqi' }
): Promise<{ newElo: number; eloDelta: number; newEloStandard?: number; newEloJieqi?: number }> {
  // Server firebase-admin owns authoritative online ranked Elo and online match records.
  if (match.opponentType === 'online') {
    return { newElo: 1200, eloDelta: 0 };
  }

  const isJieqi = match.variant === 'jieqi';
  const userRef = doc(db, 'users', userId);

  let curStdElo = 1200;
  let curJqElo = 1200;

  try {
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        const profileData = snap.data() as Partial<UserProfileData>;
        curStdElo = clampMatchFinalElo(profileData.eloStandard ?? profileData.elo ?? 1200);
        curJqElo = clampMatchFinalElo(profileData.eloJieqi ?? 1200);
      }
    } catch {
      // Proceed with default snapshot Elo if profile read fails transiently
    }

    const clampedFinalElo = clampMatchFinalElo(isJieqi ? curJqElo : curStdElo);
    const safeOpponentType: 'ai' | 'pvp' = match.opponentType === 'pvp' ? 'pvp' : 'ai';
    const safePlayerColor: 'r' | 'b' = match.playerColor === 'b' ? 'b' : 'r';
    const safeMovesCount = Math.max(
      0,
      Math.floor(typeof match.movesCount === 'number' && Number.isFinite(match.movesCount) ? match.movesCount : 0)
    );
    const safeDurationSeconds = Math.max(
      0,
      Math.floor(typeof match.durationSeconds === 'number' && Number.isFinite(match.durationSeconds) ? match.durationSeconds : 0)
    );
    const safeDate = (typeof match.date === 'string' && match.date.trim()
      ? match.date.trim()
      : new Date().toISOString()
    ).slice(0, 64);

    const matchesCol = collection(db, 'users', userId, 'matches');
    const safeMatchPayload: Record<string, unknown> = {
      userId,
      opponentName: match.opponentName ? String(match.opponentName).slice(0, 90) : 'Đối thủ',
      opponentType: safeOpponentType,
      playerColor: safePlayerColor,
      result: match.result,
      movesCount: safeMovesCount,
      durationSeconds: safeDurationSeconds,
      eloChange: 0,
      finalElo: clampedFinalElo,
      variant: isJieqi ? 'jieqi' : 'standard',
      date: safeDate
    };
    if (match.difficulty) {
      safeMatchPayload.difficulty = String(match.difficulty).slice(0, 30);
    }
    if (match.pgn) {
      safeMatchPayload.pgn = String(match.pgn).slice(0, 10000);
    }
    await addDoc(matchesCol, safeMatchPayload);

    return {
      newElo: clampedFinalElo,
      eloDelta: 0,
      newEloStandard: curStdElo,
      newEloJieqi: curJqElo
    };
  } catch (error) {
    console.warn('[Firestore] Could not record casual match history.', extractSafeFirestoreCode(error));
    const fallbackElo = clampMatchFinalElo(isJieqi ? curJqElo : curStdElo);
    return {
      newElo: fallbackElo,
      eloDelta: 0,
      newEloStandard: curStdElo,
      newEloJieqi: curJqElo
    };
  }
}

export async function fetchUserMatches(userId: string, count = 20): Promise<MatchRecordData[]> {
  try {
    const matchesCol = collection(db, 'users', userId, 'matches');
    const q = query(matchesCol, orderBy('date', 'desc'), limit(count));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({
      id: d.id,
      ...(d.data() as Omit<MatchRecordData, 'id'>)
    }));
  } catch (error) {
    console.error('Error fetching matches:', error);
    return [];
  }
}

export async function saveGameState(
  userId: string,
  gameData: Omit<SavedGameData, 'id' | 'userId' | 'updatedAt'>
): Promise<string> {
  const path = `users/${userId}/savedGames`;
  try {
    const savedCol = collection(db, 'users', userId, 'savedGames');
    const docRef = await addDoc(savedCol, {
      ...gameData,
      userId,
      updatedAt: new Date().toISOString()
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchUserSavedGames(userId: string): Promise<SavedGameData[]> {
  try {
    const savedCol = collection(db, 'users', userId, 'savedGames');
    const q = query(savedCol, orderBy('updatedAt', 'desc'), limit(15));
    const snap = await getDocs(q);
    return snap.docs.map(d => ({
      id: d.id,
      ...(d.data() as Omit<SavedGameData, 'id'>)
    }));
  } catch (error) {
    console.error('Error fetching saved games:', error);
    return [];
  }
}

export async function deleteSavedGame(userId: string, gameId: string): Promise<void> {
  const path = `users/${userId}/savedGames/${gameId}`;
  try {
    const docRef = doc(db, 'users', userId, 'savedGames', gameId);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
