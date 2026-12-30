import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { ACCOUNTANT_EMAIL, auth, db, googleProvider, logAuditEvent } from '../lib/firebase';
import type { StaffRoleType } from '../types';

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutes inactivity timeout

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isAccountant: boolean;
  isStaff: boolean;
  staffRole: StaffRoleType | null;
  authError: string | null;
  signInWithGoogle: () => Promise<User | null>;
  logout: (reason?: string) => Promise<void>;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [staffRole, setStaffRole] = useState<StaffRoleType | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const isAccountant = Boolean(
    user &&
      user.emailVerified &&
      user.email &&
      user.email.toLowerCase() === ACCOUNTANT_EMAIL.toLowerCase()
  );

  const isStaff = Boolean(isAccountant || staffRole);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser || !nextUser.email || !nextUser.emailVerified) {
        setStaffRole(null);
        setAuthReady(true);
        return;
      }

      if (nextUser.email.toLowerCase() === ACCOUNTANT_EMAIL.toLowerCase()) {
        setStaffRole('super_admin');
        setAuthReady(true);
        return;
      }

      try {
        const snap = await getDoc(doc(db, 'staff_roles', nextUser.email));
        if (snap.exists() && snap.data().active === true) {
          setStaffRole(snap.data().role as StaffRoleType);
        } else {
          setStaffRole(null);
        }
      } catch {
        setStaffRole(null);
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, []);

  const logout = useCallback(async (reason?: string) => {
    try {
      if (auth.currentUser?.email) {
        await logAuditEvent(
          'DECONNEXION',
          'session',
          reason || 'Déconnexion manuelle de la session'
        );
      }
      await signOut(auth);
      setStaffRole(null);
      if (reason) {
        setAuthError(reason);
      }
    } catch (err) {
      console.error('Sign out error:', err);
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

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user.email) {
        const isAcc =
          result.user.emailVerified &&
          result.user.email.toLowerCase() === ACCOUNTANT_EMAIL.toLowerCase();
        if (isAcc) {
          await logAuditEvent(
            'CONNEXION_COMPTABLE',
            'session',
            `Connexion autorisée à l'espace comptable (${result.user.email})`
          );
        }
      }
      return result.user;
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setAuthError('Connexion annulée.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('La fenêtre de connexion Google a été bloquée par le navigateur. Veuillez autoriser les pop-ups.');
      } else {
        setAuthError('Impossible de finaliser la connexion Google. Veuillez réessayer.');
      }
      return null;
    }
  }, []);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAccountant,
        isStaff,
        staffRole,
        authError,
        signInWithGoogle,
        logout,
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
