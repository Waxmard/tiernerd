import AsyncStorage from '@react-native-async-storage/async-storage';
import type React from 'react';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Platform } from 'react-native';
import { type User as ApiUser, authService } from '../services/authService';
import {
  googleSignInAvailable,
  renewNativeGoogleToken,
  signInNativeGoogle,
  signOutNativeGoogle,
} from '../services/googleSignIn';
import {
  type ListSort,
  parseListSort,
  reconcileListSort,
} from '../services/listSort';
import { restoreNavKey, restoreViewKey } from '../services/sessionRestore';
import { pendingOps } from '../services/syncQueue';

interface User {
  id: string;
  email: string;
  displayName: string;
  photoUrl?: string;
  backgroundPhotoId: string | null;
  listSort: ListSort;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isRestoring: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  googleAvailable: boolean;
  signOut: () => Promise<void>;
  renewSession: (userId: string) => Promise<string | null>;
  updateUser: (apiUser: ApiUser) => Promise<void>;
  setListSort: (listSort: ListSort) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

interface AuthProviderProps {
  children: ReactNode;
}

const AUTH_TOKEN_KEY = 'authToken';
const USER_DATA_KEY = 'userData';

const toLocalUser = (apiUser: ApiUser): User => ({
  id: apiUser.user_id,
  email: apiUser.email,
  displayName: apiUser.username || apiUser.email.split('@')[0] || apiUser.email,
  photoUrl: apiUser.photo_url ?? undefined,
  backgroundPhotoId: apiUser.background_photo_id ?? null,
  listSort: parseListSort(apiUser.list_sort),
});

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRestoring, setIsRestoring] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const signInPending = useRef(false);
  const userRef = useRef<User | null>(null);
  userRef.current = user;
  const sessionRef = useRef(0);
  const renewalRef = useRef<Promise<string | null> | null>(null);

  const saveAuthState = useCallback(async (newToken: string, newUser: User) => {
    sessionRef.current += 1;
    await AsyncStorage.setItem(AUTH_TOKEN_KEY, newToken);
    await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(newUser));
    setUser(newUser);
    setToken(newToken);
  }, []);

  const clearAuthState = useCallback(async () => {
    sessionRef.current += 1;
    await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, USER_DATA_KEY]);
    setUser(null);
    setToken(null);
  }, []);

  const renewSession = useCallback((userId: string): Promise<string | null> => {
    const renew = async (): Promise<string | null> => {
      const before = sessionRef.current;
      const idToken = await renewNativeGoogleToken();
      if (!idToken) return null;
      const result = await authService.loginWithGoogle(idToken);
      if (
        before !== sessionRef.current ||
        !result.token ||
        result.user?.user_id !== userId
      )
        return null;
      sessionRef.current += 1;
      const renewed = sessionRef.current;
      await AsyncStorage.setItem(AUTH_TOKEN_KEY, result.token);
      if (renewed !== sessionRef.current) return null;
      setToken(result.token);
      return result.token;
    };
    renewalRef.current ??= renew()
      .catch((error: unknown) => {
        console.warn('Session renewal failed:', error);
        return null;
      })
      .finally(() => {
        renewalRef.current = null;
      });
    return renewalRef.current;
  }, []);

  useEffect(() => {
    let cancelled = false;

    const settle = () => {
      setIsLoading(false);
      setIsRestoring(false);
    };

    const revalidate = async (storedToken: string, userId: string) => {
      const session = sessionRef.current;
      const isStale = () => cancelled || session !== sessionRef.current;
      const before = await pendingOps(userId);
      const result = await authService.validateToken(storedToken);
      const after = await pendingOps(userId);
      if (isStale()) {
        return;
      }
      if (result.tokenRejected) {
        const renewed = await renewSession(userId);
        if (!renewed && !isStale()) await clearAuthState();
        return;
      }
      if (result.error) {
        console.warn('Session revalidation failed:', result.error);
      }
      if (result.user) {
        const serverUser = toLocalUser(result.user);
        const localUser = {
          ...serverUser,
          listSort: reconcileListSort(serverUser.listSort, [
            ...before,
            ...after,
          ]),
        };
        setUser(localUser);
        await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(localUser));
      }
    };

    const restore = async () => {
      void AsyncStorage.getAllKeys().then((keys) =>
        AsyncStorage.multiRemove(
          keys.filter((key) => key.startsWith('rankingDraft:v1:'))
        )
      );
      const [storedToken, storedUser] = await Promise.all([
        AsyncStorage.getItem(AUTH_TOKEN_KEY),
        AsyncStorage.getItem(USER_DATA_KEY),
      ]);
      if (cancelled) {
        return;
      }
      if (storedToken && storedUser) {
        let restoredUserId: string;
        try {
          const parsed = JSON.parse(storedUser) as User;
          setUser({ ...parsed, listSort: parseListSort(parsed.listSort) });
          restoredUserId = parsed.id;
          setToken(storedToken);
        } catch {
          await clearAuthState();
          settle();
          return;
        }
        settle();
        void revalidate(storedToken, restoredUserId);
        return;
      }
      settle();
    };

    void restore();
    return () => {
      cancelled = true;
    };
  }, [clearAuthState, renewSession]);

  const signInWithGoogle = useCallback(async (): Promise<void> => {
    if (Platform.OS !== 'ios') {
      setError('Google sign-in is only available on iOS.');
      return;
    }
    if (!googleSignInAvailable) {
      setError('Google sign-in is not configured.');
      return;
    }
    if (signInPending.current) {
      return;
    }
    signInPending.current = true;
    setIsLoading(true);
    setError(null);
    try {
      const idToken = await signInNativeGoogle();
      if (idToken) {
        const result = await authService.loginWithGoogle(idToken);
        if (result.success && result.user && result.token) {
          await saveAuthState(result.token, toLocalUser(result.user));
        } else {
          setError(result.error ?? 'Google sign-in failed');
        }
      }
    } catch (error: unknown) {
      setError(
        error instanceof Error ? error.message : 'Google sign-in failed'
      );
    } finally {
      signInPending.current = false;
      setIsLoading(false);
    }
  }, [saveAuthState]);

  const updateUser = useCallback(async (apiUser: ApiUser): Promise<void> => {
    const localUser = {
      ...toLocalUser(apiUser),
      listSort: userRef.current?.listSort ?? 'modified',
    };
    userRef.current = localUser;
    setUser(localUser);
    await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(localUser));
  }, []);

  const setListSort = useCallback(async (listSort: ListSort): Promise<void> => {
    const current = userRef.current;
    if (!current) return;
    const next = { ...current, listSort };
    userRef.current = next;
    setUser(next);
    await AsyncStorage.setItem(USER_DATA_KEY, JSON.stringify(next));
  }, []);

  const signOut = useCallback(async () => {
    try {
      sessionRef.current += 1;
      setIsLoading(true);
      if (user) {
        await AsyncStorage.multiRemove([
          restoreNavKey(user.id),
          restoreViewKey(user.id),
        ]);
      }
      await clearAuthState();
      if (Platform.OS === 'ios') {
        await signOutNativeGoogle();
      }
    } catch (error) {
      console.error('Error signing out:', error);
      if (Platform.OS === 'ios') {
        setError(
          error instanceof Error ? error.message : 'Google sign-out failed.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, [clearAuthState, user]);

  const contextValue = useMemo(
    () => ({
      user,
      token,
      isLoading,
      isRestoring,
      error,
      signInWithGoogle,
      googleAvailable: Platform.OS === 'ios' && googleSignInAvailable,
      signOut,
      renewSession,
      updateUser,
      setListSort,
    }),
    [
      user,
      token,
      isLoading,
      isRestoring,
      error,
      signInWithGoogle,
      signOut,
      renewSession,
      updateUser,
      setListSort,
    ]
  );

  return (
    <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>
  );
};
