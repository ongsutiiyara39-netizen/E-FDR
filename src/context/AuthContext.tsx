import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  apiFetch,
  apiPost,
  setAuthToken,
  setUnauthorizedHandler,
} from '../lib/apiClient';
import type { AuthUser } from '../types';

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes inactivity timeout

interface AuthStatusResponse {
  needsSetup: boolean;
  hasRecoveryCode: boolean;
  configuredByEnv?: boolean;
}

interface LoginResponse {
  token: string;
  user: AuthUser;
  expiresAt?: string;
}

interface SetupPayload {
  adminPhone: string;
  adminPassword: string;
  adminName?: string;
  accountantPhone: string;
  accountantPassword: string;
  accountantName?: string;
  recoveryCode: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  authReady: boolean;
  needsSetup: boolean;
  hasRecoveryCode: boolean;
  serverUnavailable: boolean;
  authError: string | null;
  isAdmin: boolean;
  isAccountingAuthorized: boolean;
  login: (phone: string, password: string) => Promise<AuthUser | null>;
  setupInitialAccounts: (payload: SetupPayload) => Promise<boolean>;
  logout: (reason?: string) => Promise<void>;
  refreshStatus: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  resetPassword: (phone: string, recoveryCode: string, newPassword: string) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [hasRecoveryCode, setHasRecoveryCode] = useState(false);
  const [serverUnavailable, setServerUnavailable] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const isAdmin = Boolean(user && (user.role === 'admin' || user.canAccessAccounting));
  const isAccountingAuthorized = Boolean(user && user.canAccessAccounting);

  const refreshStatus = useCallback(async () => {
    try {
      const status = await apiFetch<AuthStatusResponse>('/api/auth/status', {
        skipAuthClearOn401: true,
      });
      setNeedsSetup(Boolean(status.needsSetup));
      setHasRecoveryCode(Boolean(status.hasRecoveryCode));
      setServerUnavailable(false);
    } catch {
      setNeedsSetup(false);
      setServerUnavailable(true);
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    setUnauthorizedHandler((msg) => {
      setUser(null);
      setAuthToken(null);
      if (msg) setAuthError(msg);
    });
    refreshStatus();
    return () => setUnauthorizedHandler(null);
  }, [refreshStatus]);

  const logout = useCallback(async (reason?: string) => {
    try {
      await apiPost('/api/auth/logout', undefined, { skipAuthClearOn401: true });
    } catch {
      // Ignore network errors during logout; always clear client session.
    } finally {
      setAuthToken(null);
      setUser(null);
      if (reason) {
        setAuthError(reason);
      } else {
        setAuthError(null);
      }
    }
  }, []);

  // Automatic logout after 30 minutes of inactivity when signed in
  useEffect(() => {
    if (!user) return;
    const resetTimer = () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      idleTimerRef.current = window.setTimeout(() => {
        logout('Session expirée après 30 minutes d’inactivité. Veuillez vous reconnecter.');
      }, IDLE_TIMEOUT_MS);
    };

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    resetTimer();

    return () => {
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [user, logout]);

  const login = useCallback(async (phone: string, password: string): Promise<AuthUser | null> => {
    setAuthError(null);
    try {
      const res = await apiPost<LoginResponse>(
        '/api/auth/login',
        { phone, password },
        { skipAuthClearOn401: true }
      );
      setAuthToken(res.token);
      setUser(res.user);
      setNeedsSetup(false);
      return res.user;
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Impossible de vous connecter. Vérifiez vos identifiants.';
      setAuthError(message);
      return null;
    }
  }, []);

  const setupInitialAccounts = useCallback(
    async (payload: SetupPayload): Promise<boolean> => {
      setAuthError(null);
      try {
        await apiPost('/api/auth/setup', payload, { skipAuthClearOn401: true });
        await refreshStatus();
        return true;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Échec de la configuration initiale des comptes.';
        setAuthError(message);
        return false;
      }
    },
    [refreshStatus]
  );

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    await apiPost('/api/auth/change-password', { currentPassword, newPassword });
    // Server revokes all existing sessions after password change.
    setAuthToken(null);
    setUser(null);
    setAuthError('Mot de passe modifié avec succès. Veuillez vous reconnecter.');
  }, []);

  const resetPassword = useCallback(
    async (phone: string, recoveryCode: string, newPassword: string) => {
      await apiPost(
        '/api/auth/reset-password',
        { phone, recoveryCode, newPassword },
        { skipAuthClearOn401: true }
      );
    },
    []
  );

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        needsSetup,
        hasRecoveryCode,
        serverUnavailable,
        authError,
        isAdmin,
        isAccountingAuthorized,
        login,
        setupInitialAccounts,
        logout,
        refreshStatus,
        changePassword,
        resetPassword,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
