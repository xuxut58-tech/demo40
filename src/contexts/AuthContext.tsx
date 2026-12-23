import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../firebase';
import { UserProfile } from '../types';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  isAdmin: boolean;
  isVerifiedMerchant: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signInRedirect: () => Promise<void>;
  logOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateDisplayName: (newName: string) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const ensureUserProfile = useCallback(async (user: User): Promise<UserProfile> => {
    const userRef = doc(db, 'users', user.uid);
    const snap = await getDoc(userRef);

    if (snap.exists()) {
      return snap.data() as UserProfile;
    }

    const displayName = (user.displayName || user.email?.split('@')[0] || '榴联企服用户').slice(0, 60);
    const avatarUrl = (user.photoURL || '').slice(0, 500);

    const newProfilePayload = {
      uid: user.uid,
      displayName,
      avatarUrl,
      role: 'member' as const,
      merchantVerified: false,
      companyName: '',
      merchantBadge: '',
      publishQuotaTotal: 0,
      publishQuotaUsed: 0,
      pinQuotaTotal: 0,
      pinQuotaUsed: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    try {
      await setDoc(userRef, newProfilePayload);
      await setDoc(doc(db, 'users', user.uid, 'private', 'info'), {
        uid: user.uid,
        email: (user.email || '').slice(0, 160),
        phone: '',
        wechatId: '',
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
    }

    const refreshed = await getDoc(userRef);
    return refreshed.data() as UserProfile;
  }, []);

  const checkAdminRole = useCallback(async (user: User): Promise<boolean> => {
    if (user.emailVerified && user.email === ADMIN_EMAIL) {
      return true;
    }
    try {
      const adminSnap = await getDoc(doc(db, 'admins', user.uid));
      return adminSnap.exists();
    } catch {
      return false;
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    const current = auth.currentUser;
    if (!current) return;
    try {
      const snap = await getDoc(doc(db, 'users', current.uid));
      if (snap.exists()) {
        setProfile(snap.data() as UserProfile);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${current.uid}`);
    }
  }, []);

  useEffect(() => {
    // Complete redirect-based Google sign-in if the browser used redirect fallback
    getRedirectResult(auth).catch((error) => {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain') {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          `当前域名（${host}）尚未加入 Firebase 授权域名列表，请在 Firebase 控制台 Authentication → Settings → Authorized domains 中添加。`,
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError('无法连接 Google 登录服务，请检查网络环境后重试。');
      } else if (code && code !== 'auth/null-user') {
        console.error('Redirect sign-in error:', error);
        setAuthError('跳转登录未能完成，请重试。');
      }
    });

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setIsAdmin(false);
        setAuthReady(true);
        void testConnection();
        return;
      }

      try {
        const [loadedProfile, adminFlag] = await Promise.all([
          ensureUserProfile(user),
          checkAdminRole(user),
        ]);
        setProfile(loadedProfile);
        setIsAdmin(adminFlag);
      } catch (err) {
        console.error('Failed to initialize user profile:', err);
        setAuthError('读取账户信息失败，请稍后重试。');
      } finally {
        setAuthReady(true);
        void testConnection();
      }
    });
    return unsub;
  }, [checkAdminRole, ensureUserProfile]);

  const mapAuthError = useCallback((error: unknown): string => {
    const code = (error as { code?: string })?.code || '';
    const msg = error instanceof Error ? error.message : String(error);
    if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      return `当前域名（${host}）未授权：请在 Firebase 控制台 Authentication → Settings → Authorized domains 中添加该域名。`;
    }
    if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
      return '已取消登录窗口。';
    }
    if (code === 'auth/cancelled-popup-request' || msg.includes('cancelled-popup-request')) {
      return '已有正在打开的登录窗口，请先完成或关闭它。';
    }
    if (code === 'auth/network-request-failed' || msg.includes('network-request-failed')) {
      return '无法连接 Google 登录服务，请确认当前网络可以访问 Google。';
    }
    if (code === 'auth/popup-blocked' || msg.includes('popup-blocked')) {
      return '浏览器拦截了登录弹窗，请允许弹窗或点击“跳转方式登录”。';
    }
    return `登录失败（${code || '未知原因'}），请稍后重试或改用跳转方式登录。`;
  }, []);

  const signInRedirect = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithRedirect(auth, googleProvider);
    } catch (error) {
      setAuthError(mapAuthError(error));
    }
  }, [mapAuthError]);

  const signIn = useCallback(async () => {
    setAuthError(null);
    try {
      // Keep signInWithPopup synchronous with user click gesture so browsers allow opening the popup
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const code = (error as { code?: string })?.code || '';
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        try {
          await signInWithRedirect(auth, googleProvider);
          return;
        } catch (redirectErr) {
          setAuthError(mapAuthError(redirectErr));
          return;
        }
      }
      setAuthError(mapAuthError(error));
    }
  }, [mapAuthError]);

  const logOut = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const updateDisplayName = useCallback(
    async (newName: string) => {
      const current = auth.currentUser;
      if (!current) return;
      const trimmed = newName.trim().slice(0, 60);
      if (!trimmed) return;
      try {
        await updateDoc(doc(db, 'users', current.uid), {
          displayName: trimmed,
          updatedAt: serverTimestamp(),
        });
        await refreshProfile();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `users/${current.uid}`);
      }
    },
    [refreshProfile],
  );

  const isVerifiedMerchant = Boolean(
    profile && profile.role === 'merchant' && profile.merchantVerified,
  );

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        authReady,
        isAdmin,
        isVerifiedMerchant,
        authError,
        signIn,
        signInRedirect,
        logOut,
        refreshProfile,
        updateDisplayName,
        clearAuthError: () => setAuthError(null),
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
