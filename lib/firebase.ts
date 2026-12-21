import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, type User } from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  updateDoc,
  query,
  orderBy,
  limit,
} from 'firebase/firestore/lite';
import firebaseConfig from '../firebase-applet-config.json';
import { getRankTier } from './xiangqi-types';
import {
  MAX_EMAIL_LENGTH,
  isSafeFirestoreUid,
  normalizeSafeDisplayName
} from './input-security';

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

export const db = runtimeFirebase.databaseId
  ? getFirestore(app, runtimeFirebase.databaseId)
  : getFirestore(app);

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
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
  operationType: OperationType
): never {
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

const VALID_UID_REGEX = /^[a-zA-Z0-9_-]{4,128}$/;

function sanitizeHttpsPhotoUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.startsWith('https://') && trimmed.length <= 480 ? trimmed : null;
}

export function createDefaultProfile(user: User): UserProfileData {
  const defaultElo = 1200;
  const rank = getRankTier(defaultElo);
  const emailPrefix = user.email ? user.email.split('@')[0]?.trim() : '';
  const fallbackName = user.isAnonymous ? 'Kỳ thủ Ẩn danh' : (emailPrefix || 'Kỳ thủ mới');
  const safeName = normalizeSafeDisplayName(user.displayName || fallbackName, 'Kỳ thủ mới');
  const rawEmail = user.emailVerified && typeof user.email === 'string' ? user.email.trim() : '';
  const safeEmail = rawEmail && rawEmail.length <= MAX_EMAIL_LENGTH ? rawEmail : null;

  return {
    uid: user.uid,
    email: safeEmail,
    displayName: safeName,
    photoURL: null,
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
  try {
    const savedCol = collection(db, 'users', userId, 'savedGames');
    const docRef = await addDoc(savedCol, {
      ...gameData,
      userId,
      updatedAt: new Date().toISOString()
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE);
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
  try {
    const docRef = doc(db, 'users', userId, 'savedGames', gameId);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE);
  }
}

export type FriendStatus = 'pending_sent' | 'pending_received' | 'accepted';

export interface FriendRecord {
  uid: string;
  displayName: string;
  photoURL: string | null;
  status: FriendStatus;
  updatedAt: string;
}

export interface H2HRecord {
  opponentUid: string;
  opponentName: string;
  wins: number;
  losses: number;
  draws: number;
  lastPlayedAt: string;
}

export interface CloudTrainerProgress {
  solvedIds: string[];
  masteredOpenings: string[];
  currentStreak: number;
  bestStreak: number;
  lastSolvedDate: string | null;
  updatedAt: string;
}

export async function fetchUserFriends(uid: string): Promise<FriendRecord[]> {
  if (!uid) return [];
  try {
    const friendsCol = collection(db, 'users', uid, 'friends');
    const q = query(friendsCol, orderBy('updatedAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Partial<FriendRecord>;
      const status: FriendStatus =
        data.status === 'accepted' ||
        data.status === 'pending_sent' ||
        data.status === 'pending_received'
          ? data.status
          : 'pending_sent';
      return {
        uid: typeof data.uid === 'string' && data.uid ? data.uid : d.id,
        displayName:
          typeof data.displayName === 'string' && data.displayName.trim()
            ? data.displayName
            : 'Kỳ thủ',
        photoURL: sanitizeHttpsPhotoUrl(data.photoURL),
        status,
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : ''
      };
    });
  } catch (error) {
    console.warn('[Firestore] Error fetching friends:', extractSafeFirestoreCode(error));
    return [];
  }
}

export async function sendFriendRequest(
  myUser: { uid: string; displayName: string; photoURL?: string | null; isAnonymous?: boolean },
  targetUid: string,
  targetName?: string
): Promise<{ ok: boolean; error?: string }> {
  const cleanTargetUid = targetUid.trim();
  if (!myUser?.uid) {
    return { ok: false, error: 'Vui lòng đăng nhập để kết bạn.' };
  }
  if (myUser.isAnonymous || (auth.currentUser?.uid === myUser.uid && auth.currentUser.isAnonymous)) {
    return {
      ok: false,
      error: 'Tài khoản khách không thể kết bạn. Vui lòng đăng nhập bằng Google hoặc Email.'
    };
  }
  if (!VALID_UID_REGEX.test(cleanTargetUid)) {
    return {
      ok: false,
      error: 'Mã kỳ thủ không hợp lệ. Chỉ chấp nhận chữ, số, dấu gạch dưới hoặc gạch ngang (4–128 ký tự).'
    };
  }
  if (cleanTargetUid === myUser.uid) {
    return { ok: false, error: 'Bạn không thể tự kết bạn với chính mình.' };
  }

  try {
    const existingSnap = await getDoc(doc(db, 'users', myUser.uid, 'friends', cleanTargetUid));
    if (existingSnap.exists()) {
      const existing = existingSnap.data() as Partial<FriendRecord>;
      if (existing.status === 'accepted') {
        return { ok: false, error: 'Hai bạn đã là bạn bè rồi.' };
      }
      if (existing.status === 'pending_sent') {
        return { ok: false, error: 'Bạn đã gửi lời mời kết bạn cho kỳ thủ này rồi.' };
      }
      if (existing.status === 'pending_received') {
        const accepted = await respondFriendRequest(myUser.uid, cleanTargetUid, true);
        return accepted
          ? { ok: true }
          : { ok: false, error: 'Không thể chấp nhận lời mời kết bạn. Vui lòng thử lại.' };
      }
    }

    let resolvedTargetName = normalizeSafeDisplayName(targetName, 'Kỳ thủ');
    try {
      const targetSnap = await getDoc(doc(db, 'users', cleanTargetUid));
      if (targetSnap.exists()) {
        const tData = targetSnap.data() as Partial<UserProfileData>;
        if (typeof tData.displayName === 'string' && tData.displayName.trim()) {
          resolvedTargetName = normalizeSafeDisplayName(tData.displayName, resolvedTargetName);
        }
      }
    } catch {
      // Target profile may be restricted; fall back to provided targetName
    }

    const now = new Date().toISOString();
    const myName = normalizeSafeDisplayName(myUser.displayName, 'Kỳ thủ');

    const myRecord: FriendRecord = {
      uid: cleanTargetUid,
      displayName: resolvedTargetName,
      photoURL: null,
      status: 'pending_sent',
      updatedAt: now
    };
    const targetRecord: FriendRecord = {
      uid: myUser.uid,
      displayName: myName,
      photoURL: null,
      status: 'pending_received',
      updatedAt: now
    };

    await Promise.all([
      setDoc(doc(db, 'users', myUser.uid, 'friends', cleanTargetUid), myRecord),
      setDoc(doc(db, 'users', cleanTargetUid, 'friends', myUser.uid), targetRecord)
    ]);

    return { ok: true };
  } catch (error) {
    const code = extractSafeFirestoreCode(error);
    console.warn('[Firestore] Error sending friend request:', code);
    return {
      ok: false,
      error: getSafeFirestoreErrorMessage(code, OperationType.WRITE)
    };
  }
}

export async function respondFriendRequest(
  myUid: string,
  friendUid: string,
  accept: boolean
): Promise<boolean> {
  if (!myUid || !friendUid || myUid === friendUid) return false;
  try {
    const myRef = doc(db, 'users', myUid, 'friends', friendUid);
    const friendRef = doc(db, 'users', friendUid, 'friends', myUid);
    if (accept) {
      const now = new Date().toISOString();
      await Promise.all([
        updateDoc(myRef, { status: 'accepted', updatedAt: now }),
        updateDoc(friendRef, { status: 'accepted', updatedAt: now })
      ]);
    } else {
      await Promise.all([deleteDoc(myRef), deleteDoc(friendRef)]);
    }
    return true;
  } catch (error) {
    console.warn('[Firestore] Error responding to friend request:', extractSafeFirestoreCode(error));
    return false;
  }
}

export async function removeFriend(myUid: string, friendUid: string): Promise<boolean> {
  if (!myUid || !friendUid || myUid === friendUid) return false;
  try {
    await Promise.all([
      deleteDoc(doc(db, 'users', myUid, 'friends', friendUid)),
      deleteDoc(doc(db, 'users', friendUid, 'friends', myUid))
    ]);
    return true;
  } catch (error) {
    console.warn('[Firestore] Error removing friend:', extractSafeFirestoreCode(error));
    return false;
  }
}

export async function fetchUserH2H(uid: string): Promise<Record<string, H2HRecord>> {
  if (!uid) return Object.create(null);
  try {
    const h2hCol = collection(db, 'users', uid, 'h2h');
    const snap = await getDocs(query(h2hCol, limit(100)));
    const result: Record<string, H2HRecord> = Object.create(null);
    for (const d of snap.docs) {
      const data = d.data() as Partial<H2HRecord>;
      const opponentUid =
        typeof data.opponentUid === 'string' && data.opponentUid ? data.opponentUid : d.id;
      if (!isSafeFirestoreUid(opponentUid)) continue;
      result[opponentUid] = {
        opponentUid,
        opponentName:
          typeof data.opponentName === 'string' && data.opponentName.trim()
            ? data.opponentName
            : 'Kỳ thủ',
        wins:
          typeof data.wins === 'number' && Number.isFinite(data.wins)
            ? Math.max(0, Math.floor(data.wins))
            : 0,
        losses:
          typeof data.losses === 'number' && Number.isFinite(data.losses)
            ? Math.max(0, Math.floor(data.losses))
            : 0,
        draws:
          typeof data.draws === 'number' && Number.isFinite(data.draws)
            ? Math.max(0, Math.floor(data.draws))
            : 0,
        lastPlayedAt: typeof data.lastPlayedAt === 'string' ? data.lastPlayedAt : ''
      };
    }
    return result;
  } catch (error) {
    console.warn('[Firestore] Error fetching H2H records:', extractSafeFirestoreCode(error));
    return {};
  }
}

function sanitizeStringList(input: unknown, maxLen: number): string[] {
  if (!Array.isArray(input)) return [];
  const unique = new Set<string>();
  for (const item of input) {
    if (typeof item === 'string' && item.trim().length > 0 && item.length <= 128) {
      unique.add(item.trim());
      if (unique.size >= maxLen) break;
    }
  }
  return Array.from(unique);
}

function sanitizeNonNegInt(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return 0;
  return Math.floor(value);
}

function sanitizeDateKey(value: unknown): string | null {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  return null;
}

export async function syncTrainerProgressWithCloud(
  uid: string,
  local: {
    solvedIds: string[];
    masteredOpenings: string[];
    currentStreak: number;
    bestStreak: number;
    lastSolvedDate: string | null;
  }
): Promise<CloudTrainerProgress | null> {
  if (!uid) return null;
  try {
    const progressRef = doc(db, 'users', uid, 'trainerProgress', 'summary');
    let cloudData: Partial<CloudTrainerProgress> | null = null;
    try {
      const snap = await getDoc(progressRef);
      if (snap.exists()) {
        cloudData = snap.data() as Partial<CloudTrainerProgress>;
      }
    } catch {
      // Proceed with local progress if initial read fails transiently
    }

    const solvedIds = sanitizeStringList(
      [...(local.solvedIds || []), ...(cloudData?.solvedIds || [])],
      200
    );
    const masteredOpenings = sanitizeStringList(
      [...(local.masteredOpenings || []), ...(cloudData?.masteredOpenings || [])],
      50
    );

    const localCurrent = sanitizeNonNegInt(local.currentStreak);
    const cloudCurrent = sanitizeNonNegInt(cloudData?.currentStreak);
    const currentStreak = Math.max(localCurrent, cloudCurrent);

    const localBest = sanitizeNonNegInt(local.bestStreak);
    const cloudBest = sanitizeNonNegInt(cloudData?.bestStreak);
    const bestStreak = Math.max(localBest, cloudBest, currentStreak);

    const localDate = sanitizeDateKey(local.lastSolvedDate);
    const cloudDate = sanitizeDateKey(cloudData?.lastSolvedDate);
    let lastSolvedDate: string | null = localDate;
    if (cloudDate && (!localDate || cloudDate > localDate)) {
      lastSolvedDate = cloudDate;
    }

    const merged: CloudTrainerProgress = {
      solvedIds,
      masteredOpenings,
      currentStreak,
      bestStreak,
      lastSolvedDate,
      updatedAt: new Date().toISOString()
    };

    await setDoc(progressRef, merged);
    return merged;
  } catch (error) {
    console.warn('[Firestore] Error syncing trainer progress:', extractSafeFirestoreCode(error));
    return null;
  }
}

const APP_LOCAL_STORAGE_PREFIXES = ['xq_', 'xiangqi_', 'cotuong_trainer_'] as const;
const APP_SESSION_STORAGE_PREFIXES = ['xq_', 'chunk_'] as const;

function removePrefixedKeys(storage: Pick<Storage, 'length' | 'key' | 'removeItem'> | undefined, prefixes: readonly string[]): void {
  if (!storage) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && prefixes.some((prefix) => k.startsWith(prefix))) {
        keys.push(k);
      }
    }
    for (const k of keys) {
      storage.removeItem(k);
    }
  } catch {
    // Storage unavailable in restricted/private contexts
  }
}

export function clearLocalAppData(target?: {
  localStorage?: Pick<Storage, 'length' | 'key' | 'removeItem'>;
  sessionStorage?: Pick<Storage, 'length' | 'key' | 'removeItem'>;
}): void {
  const ls = target ? target.localStorage : typeof window !== 'undefined' ? window.localStorage : undefined;
  const ss = target ? target.sessionStorage : typeof window !== 'undefined' ? window.sessionStorage : undefined;
  removePrefixedKeys(ls, APP_LOCAL_STORAGE_PREFIXES);
  removePrefixedKeys(ss, APP_SESSION_STORAGE_PREFIXES);
}

export async function deleteClientOwnedCloudData(uid: string): Promise<void> {
  if (!uid || !VALID_UID_REGEX.test(uid)) return;

  const deletions: Promise<unknown>[] = [];

  try {
    const savedSnap = await getDocs(query(collection(db, 'users', uid, 'savedGames'), limit(100)));
    for (const d of savedSnap.docs) {
      deletions.push(deleteDoc(d.ref));
    }
  } catch {
    // Ignore transient read errors during best-effort cleanup
  }

  try {
    const matchesSnap = await getDocs(query(collection(db, 'users', uid, 'matches'), limit(200)));
    for (const d of matchesSnap.docs) {
      const oppType = (d.data() as Partial<MatchRecordData>).opponentType;
      if (oppType === 'ai' || oppType === 'pvp') {
        deletions.push(deleteDoc(d.ref));
      }
    }
  } catch {
    // Ignore transient read errors during best-effort cleanup
  }

  try {
    const friendsSnap = await getDocs(query(collection(db, 'users', uid, 'friends'), limit(200)));
    for (const d of friendsSnap.docs) {
      deletions.push(deleteDoc(d.ref));
      if (VALID_UID_REGEX.test(d.id)) {
        deletions.push(deleteDoc(doc(db, 'users', d.id, 'friends', uid)));
      }
    }
  } catch {
    // Ignore transient read errors during best-effort cleanup
  }

  deletions.push(deleteDoc(doc(db, 'users', uid, 'trainerProgress', 'summary')));

  await Promise.allSettled(deletions);
}
