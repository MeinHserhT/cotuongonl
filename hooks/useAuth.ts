'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { User } from 'firebase/auth';
import type { UserProfileData } from '@/lib/firebase';

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const listenerAttachedRef = useRef<boolean>(false);
  const unsubscribeRef = useRef<(() => void) | null>(null);
  const cancelledRef = useRef<boolean>(false);
  const syncedTrainerUidRef = useRef<string | null>(null);

  const refreshProfile = useCallback(async (currUser?: User | null) => {
    const targetUser = currUser !== undefined ? currUser : user;
    if (!targetUser) {
      setProfile(null);
      return;
    }
    try {
      const { getOrCreateUserProfile } = await import('@/lib/firebase');
      const p = await getOrCreateUserProfile(targetUser);
      setProfile(p);
    } catch (err) {
      console.error('Failed to load user profile:', err);
    }
  }, [user]);

  const ensureAuthListener = useCallback(async () => {
    if (typeof window === 'undefined' || listenerAttachedRef.current || cancelledRef.current) {
      return;
    }
    listenerAttachedRef.current = true;
    try {
      const [{ onAuthStateChanged }, { auth, getOrCreateUserProfile }] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase')
      ]);
      if (cancelledRef.current) {
        listenerAttachedRef.current = false;
        return;
      }
      unsubscribeRef.current = onAuthStateChanged(auth, async (currentUser) => {
        if (cancelledRef.current) return;
        setUser(currentUser);
        if (currentUser) {
          try {
            localStorage.setItem('xq_auth_active', '1');
          } catch {}
          try {
            const prof = await getOrCreateUserProfile(currentUser);
            if (!cancelledRef.current) setProfile(prof);
          } catch (err) {
            console.error('Profile fetch error:', err);
          }
        } else {
          try {
            localStorage.removeItem('xq_auth_active');
          } catch {}
          setProfile(null);
        }
        setLoading(false);
      });
    } catch {
      listenerAttachedRef.current = false;
      if (!cancelledRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    cancelledRef.current = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const detectCachedSession = async (): Promise<boolean> => {
      try {
        if (localStorage.getItem('xq_auth_active') === '1') {
          return true;
        }
        for (let i = 0; i < localStorage.length; i++) {
          const k = localStorage.key(i);
          if (k && k.startsWith('firebase:authUser:')) {
            return true;
          }
        }
      } catch {
        // localStorage unavailable
      }

      // Firebase Auth Web SDK v10+ persists sessions in IndexedDB (`firebaseLocalStorageDb`)
      try {
        if (typeof indexedDB !== 'undefined' && typeof indexedDB.databases === 'function') {
          const dbs = await indexedDB.databases();
          if (dbs.some((dbInfo) => dbInfo.name === 'firebaseLocalStorageDb')) {
            return true;
          }
        }
      } catch {
        // indexedDB.databases() unsupported or blocked
      }

      return false;
    };

    void detectCachedSession().then((hasCachedAuth) => {
      if (cancelledRef.current || !hasCachedAuth) return;
      setLoading(true);
      timer = setTimeout(() => {
        void ensureAuthListener();
      }, 150);
    });

    return () => {
      cancelledRef.current = true;
      if (timer) clearTimeout(timer);
      if (unsubscribeRef.current) {
        unsubscribeRef.current();
        unsubscribeRef.current = null;
      }
      listenerAttachedRef.current = false;
    };
  }, [ensureAuthListener]);

  const signInWithEmail = useCallback(async (email: string, pass: string) => {
    setAuthError(null);
    try {
      const [{ signInWithEmailAndPassword }, { auth, getOrCreateUserProfile }] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase')
      ]);
      const res = await signInWithEmailAndPassword(auth, email.trim(), pass);
      try { localStorage.setItem('xq_auth_active', '1'); } catch {}
      setUser(res.user);
      void ensureAuthListener();
      const prof = await getOrCreateUserProfile(res.user);
      setProfile(prof);
      return res.user;
    } catch (err: unknown) {
      const friendlyMsg = getFriendlyErrorMessage(err);
      setAuthError(friendlyMsg);
      throw new Error(friendlyMsg);
    }
  }, [ensureAuthListener]);

  const signUpWithEmail = useCallback(async (email: string, pass: string, displayName: string) => {
    setAuthError(null);
    try {
      const [
        { createUserWithEmailAndPassword, updateProfile },
        { auth, getOrCreateUserProfile },
        { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, isValidEmailAddress, sanitizeDisplayName }
      ] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase'),
        import('@/lib/input-security')
      ]);
      const cleanEmail = email.trim();
      if (!isValidEmailAddress(cleanEmail)) {
        throw new FriendlyAuthError('Địa chỉ email không hợp lệ. Vui lòng kiểm tra lại.');
      }
      if (pass.length < MIN_PASSWORD_LENGTH || pass.length > MAX_PASSWORD_LENGTH) {
        throw new FriendlyAuthError(`Mật khẩu phải từ ${MIN_PASSWORD_LENGTH} đến ${MAX_PASSWORD_LENGTH} ký tự.`);
      }
      const nameCheck = sanitizeDisplayName(displayName);
      if (!nameCheck.ok) {
        throw new FriendlyAuthError(nameCheck.error);
      }
      const res = await createUserWithEmailAndPassword(auth, cleanEmail, pass);
      await updateProfile(res.user, { displayName: nameCheck.value });
      try { localStorage.setItem('xq_auth_active', '1'); } catch {}
      setUser(res.user);
      void ensureAuthListener();
      const prof = await getOrCreateUserProfile(res.user);
      setProfile(prof);
      return res.user;
    } catch (err: unknown) {
      const friendlyMsg = getFriendlyErrorMessage(err);
      setAuthError(friendlyMsg);
      throw new Error(friendlyMsg);
    }
  }, [ensureAuthListener]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      const [{ signInWithPopup }, { auth, googleProvider, getOrCreateUserProfile, createDefaultProfile }] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase')
      ]);
      const res = await signInWithPopup(auth, googleProvider);
      try { localStorage.setItem('xq_auth_active', '1'); } catch {}
      setUser(res.user);
      void ensureAuthListener();
      try {
        const prof = await getOrCreateUserProfile(res.user);
        setProfile(prof);
      } catch {
        setProfile(createDefaultProfile(res.user));
      }
      return res.user;
    } catch (err: unknown) {
      const friendlyMsg = getFriendlyErrorMessage(err);
      setAuthError(friendlyMsg);
      throw new Error(friendlyMsg);
    }
  }, [ensureAuthListener]);

  const signInGuest = useCallback(async () => {
    setAuthError(null);
    try {
      const [{ signInAnonymously }, { auth, getOrCreateUserProfile, createDefaultProfile }] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase')
      ]);
      const res = await signInAnonymously(auth);
      try { localStorage.setItem('xq_auth_active', '1'); } catch {}
      setUser(res.user);
      void ensureAuthListener();
      try {
        const prof = await getOrCreateUserProfile(res.user);
        setProfile(prof);
      } catch {
        setProfile(createDefaultProfile(res.user));
      }
      return res.user;
    } catch (err: unknown) {
      const friendlyMsg = getFriendlyErrorMessage(err);
      setAuthError(friendlyMsg);
      throw new Error(friendlyMsg);
    }
  }, [ensureAuthListener]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!user || user.isAnonymous || !profile || profile.isAnonymous) return;
    if (syncedTrainerUidRef.current === user.uid) return;
    syncedTrainerUidRef.current = user.uid;

    let cancelled = false;
    void (async () => {
      try {
        const [
          { syncTrainerProgressWithCloud },
          {
            loadSolvedPuzzles,
            loadMasteredOpenings,
            loadDailyStreak,
            markPuzzleSolved,
            markOpeningMastered
          }
        ] = await Promise.all([
          import('@/lib/firebase'),
          import('@/lib/trainer-storage')
        ]);
        if (cancelled || cancelledRef.current) return;

        const localSolved = loadSolvedPuzzles();
        const localOpenings = loadMasteredOpenings();
        const localStreak = loadDailyStreak();
        const merged = await syncTrainerProgressWithCloud(user.uid, {
          solvedIds: localSolved,
          masteredOpenings: localOpenings,
          currentStreak: localStreak.currentStreak,
          bestStreak: localStreak.bestStreak,
          lastSolvedDate: localStreak.lastSolvedDate
        });
        if (!merged || cancelled || cancelledRef.current) return;

        for (const id of merged.solvedIds) {
          if (!localSolved.includes(id)) {
            markPuzzleSolved(id, false);
          }
        }
        for (const opId of merged.masteredOpenings) {
          if (!localOpenings.includes(opId)) {
            markOpeningMastered(opId);
          }
        }
        try {
          if (
            merged.bestStreak > localStreak.bestStreak ||
            merged.currentStreak > localStreak.currentStreak ||
            (merged.lastSolvedDate &&
              (!localStreak.lastSolvedDate || merged.lastSolvedDate > localStreak.lastSolvedDate))
          ) {
            window.localStorage.setItem(
              'cotuong_trainer_daily_streak',
              JSON.stringify({
                currentStreak: merged.currentStreak,
                bestStreak: merged.bestStreak,
                lastSolvedDate: merged.lastSolvedDate
              })
            );
          }
        } catch {
          // Ignore localStorage quota or privacy-mode errors
        }
      } catch {
        // Non-critical background sync
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, profile]);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    try {
      const [{ signOut }, { auth }] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase')
      ]);
      await signOut(auth);
      try { localStorage.removeItem('xq_auth_active'); } catch {}
      syncedTrainerUidRef.current = null;
      setUser(null);
      setProfile(null);
    } catch {
      console.warn('[Auth] Sign out failed.');
    }
  }, []);

  const resetPassword = useCallback(async (email: string) => {
    setAuthError(null);
    try {
      const [{ sendPasswordResetEmail }, { auth }] = await Promise.all([
        import('firebase/auth'),
        import('@/lib/firebase')
      ]);
      await sendPasswordResetEmail(auth, email.trim());
    } catch (err: unknown) {
      const raw = extractRawAuthErrorText(err);
      // Swallow auth/user-not-found so password reset cannot enumerate registered accounts.
      if (raw.includes('auth/user-not-found')) {
        return;
      }
      const friendlyMsg = getFriendlyErrorMessage(err);
      setAuthError(friendlyMsg);
      throw new Error(friendlyMsg);
    }
  }, []);

  const deleteAccountAndData = useCallback(async (): Promise<'full' | 'client' | 'local'> => {
    setAuthError(null);
    const { clearLocalAppData, deleteClientOwnedCloudData, auth } = await import('@/lib/firebase');
    const currentUser = auth.currentUser ?? user;

    if (!currentUser) {
      clearLocalAppData();
      setUser(null);
      setProfile(null);
      return 'local';
    }

    try {
      const idToken = await currentUser.getIdToken(true);
      const res = await fetch('/api/account/delete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`
        },
        body: JSON.stringify({ confirm: true })
      });

      if (res.ok) {
        const { signOut } = await import('firebase/auth');
        await signOut(auth).catch(() => {});
        clearLocalAppData();
        syncedTrainerUidRef.current = null;
        setUser(null);
        setProfile(null);
        return 'full';
      }

      const payload = (await res.json().catch(() => null)) as { code?: string; error?: string } | null;
      if (res.status !== 501 && payload?.code !== 'admin-unavailable') {
        if (payload?.code === 'requires-recent-login') {
          throw new Error('auth/requires-recent-login');
        }
        throw new FriendlyAuthError(
          payload?.error || 'Không thể xóa tài khoản lúc này. Vui lòng thử lại sau.'
        );
      }

      // Fallback when Admin SDK is not configured on the frontend host:
      // Check recent-login window before deleting client-owned subcollections so we never partially wipe data before `requires-recent-login`.
      if (!currentUser.isAnonymous) {
        const tokenResult = await currentUser.getIdTokenResult();
        const authMs = Date.parse(tokenResult.authTime);
        if (Number.isFinite(authMs) && Date.now() - authMs > 4.5 * 60 * 1000) {
          throw new Error('auth/requires-recent-login');
        }
      }

      await deleteClientOwnedCloudData(currentUser.uid);
      const { deleteUser } = await import('firebase/auth');
      await deleteUser(currentUser);
      clearLocalAppData();
      syncedTrainerUidRef.current = null;
      setUser(null);
      setProfile(null);
      return 'client';
    } catch (err: unknown) {
      const friendlyMsg = getFriendlyErrorMessage(err);
      setAuthError(friendlyMsg);
      throw new Error(friendlyMsg);
    }
  }, [user]);

  return {
    user,
    profile,
    loading,
    authError,
    setAuthError,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
    signInGuest,
    signOutUser,
    resetPassword,
    deleteAccountAndData,
    refreshProfile
  };
}

class FriendlyAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FriendlyAuthError';
  }
}

function extractRawAuthErrorText(err: unknown): string {
  if (typeof err === 'string') return err;
  if (err && typeof err === 'object') {
    const code = 'code' in err && typeof err.code === 'string' ? err.code : '';
    const message = 'message' in err && typeof err.message === 'string' ? err.message : '';
    return `${code} ${message}`.trim();
  }
  return '';
}

function getFriendlyErrorMessage(err: unknown): string {
  if (err instanceof FriendlyAuthError) {
    return err.message;
  }
  const msg = extractRawAuthErrorText(err);
  if (msg.includes('auth/unauthorized-domain')) {
    return 'Tên miền hiện tại chưa hỗ trợ đăng nhập Google. Bạn có thể đăng nhập bằng Email hoặc chọn "Chơi với tư cách khách" bên dưới.';
  }
  if (msg.includes('auth/popup-blocked')) {
    return 'Trình duyệt đã chặn cửa sổ đăng nhập Google. Vui lòng cho phép mở cửa sổ bật lên trên thanh địa chỉ, hoặc dùng Email / chế độ khách.';
  }
  if (msg.includes('auth/operation-not-allowed')) {
    return 'Phương thức đăng nhập Google hiện chưa khả dụng. Vui lòng đăng nhập bằng Email hoặc chọn "Chơi với tư cách khách".';
  }
  if (msg.includes('auth/popup-closed-by-user')) {
    return 'Cửa sổ đăng nhập Google đã đóng trước khi hoàn tất xác thực.';
  }
  if (msg.includes('auth/cancelled-popup-request')) {
    return 'Yêu cầu đăng nhập trước đó chưa hoàn tất hoặc đã bị hủy. Vui lòng thử lại.';
  }
  if (msg.includes('auth/account-exists-with-different-credential')) {
    return 'Email này đã liên kết với phương thức mật khẩu. Vui lòng đăng nhập bằng Email và Mật khẩu.';
  }
  if (msg.includes('auth/requires-recent-login') || msg.includes('requires-recent-login')) {
    return 'Vì lý do bảo mật, vui lòng đăng xuất rồi đăng nhập lại trước khi xóa tài khoản.';
  }
  if (msg.includes('auth/too-many-requests')) {
    return 'Bạn đã thử quá nhiều lần. Vui lòng chờ vài phút rồi thử lại.';
  }
  if (msg.includes('auth/invalid-email')) return 'Email không hợp lệ. Vui lòng kiểm tra lại.';
  if (
    msg.includes('auth/user-not-found') ||
    msg.includes('auth/wrong-password') ||
    msg.includes('auth/invalid-credential')
  ) {
    return 'Email hoặc mật khẩu không chính xác.';
  }
  if (msg.includes('auth/email-already-in-use')) {
    return 'Email này đã được đăng ký. Vui lòng chuyển sang tab Đăng nhập.';
  }
  if (msg.includes('auth/weak-password')) {
    return 'Mật khẩu quá ngắn. Vui lòng nhập tối thiểu 8 ký tự.';
  }
  if (msg.includes('auth/network-request-failed')) {
    return 'Lỗi kết nối mạng. Vui lòng kiểm tra đường truyền và thử lại.';
  }
  return 'Không thể xác thực lúc này. Vui lòng thử lại sau.';
}
