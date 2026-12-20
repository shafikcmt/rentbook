'use client';

import type { MeDto } from '@rentbook/types';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { api, readAuth, writeAuth, type StoredAuth } from './api';

interface AuthState {
  me: MeDto | null;
  /** True until the stored login has been read in the browser */
  loading: boolean;
  signIn: (auth: StoredAuth & { me: MeDto }) => void;
  signOut: () => void;
  reload: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

// localStorage as an external store, so every tab and component sees the same login.
let cachedRaw: string | null | undefined;
let cachedMe: MeDto | null = null;

function subscribe(onChange: () => void) {
  window.addEventListener('rentbook-auth', onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener('rentbook-auth', onChange);
    window.removeEventListener('storage', onChange);
  };
}

function getMe(): MeDto | null {
  const raw = window.localStorage.getItem('rentbook.auth');
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedMe = (readAuth()?.me as MeDto | undefined) ?? null;
  }
  return cachedMe;
}

const noopSubscribe = () => () => {};

export function AuthProvider({ children }: { children: ReactNode }) {
  const me = useSyncExternalStore(subscribe, getMe, () => null);
  const hydrated = useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

  const reload = useCallback(async () => {
    if (!readAuth()) return;
    try {
      const fresh = await api<MeDto>('/auth/me');
      const latest = readAuth();
      if (latest) writeAuth({ ...latest, me: fresh });
    } catch {
      // A 401 here already tried the refresh token: api() logs out only if that was refused.
      // Anything else (network, deploy restart) keeps the login.
    }
  }, []);

  // Refresh the profile once per page load (roles/approval may have changed).
  useEffect(() => {
    void reload();
  }, [reload]);

  const value = useMemo<AuthState>(
    () => ({
      me,
      loading: !hydrated,
      signIn: (auth) => writeAuth(auth),
      signOut: () => writeAuth(null),
      reload,
    }),
    [me, hydrated, reload],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
