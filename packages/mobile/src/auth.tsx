import type { AuthTokens, MeDto } from '@rentbook/types';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, onAuthChange, readAuth, writeAuth } from './api';

interface AuthValue {
  me: MeDto | null;
  loading: boolean;
  signIn: (tokens: AuthTokens & { me: MeDto }) => Promise<void>;
  signOut: () => Promise<void>;
  reload: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<MeDto | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const auth = await readAuth();
    if (!auth) {
      setMe(null);
      setLoading(false);
      return;
    }
    setMe(auth.me ?? null);
    try {
      const fresh = await api<MeDto>('/auth/me');
      await writeAuth({ ...auth, me: fresh });
      setMe(fresh);
    } catch {
      // Offline: keep the saved profile. Expired login: writeAuth(null) already ran.
      const still = await readAuth();
      setMe(still?.me ?? null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(reload);
    return onAuthChange(() => {
      void readAuth().then((a) => setMe(a?.me ?? null));
    });
  }, [reload]);

  const signIn = useCallback(async (res: AuthTokens & { me: MeDto }) => {
    await writeAuth({ accessToken: res.accessToken, refreshToken: res.refreshToken, me: res.me });
    setMe(res.me);
  }, []);

  const signOut = useCallback(async () => {
    await writeAuth(null);
    setMe(null);
  }, []);

  return (
    <AuthContext.Provider value={{ me, loading, signIn, signOut, reload }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
