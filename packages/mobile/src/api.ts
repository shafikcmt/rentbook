import type { AuthTokens, MeDto } from '@rentbook/types';
import { config } from './config';
import { storage } from './storage';

const KEY = 'rentbook.auth';

export interface StoredAuth extends AuthTokens {
  me?: MeDto;
}

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

let cached: StoredAuth | null | undefined;
const listeners = new Set<() => void>();

export function onAuthChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export async function readAuth(): Promise<StoredAuth | null> {
  if (cached !== undefined) return cached;
  const raw = await storage.get(KEY);
  try {
    cached = raw ? (JSON.parse(raw) as StoredAuth) : null;
  } catch {
    cached = null;
  }
  return cached;
}

export async function writeAuth(auth: StoredAuth | null) {
  cached = auth;
  await storage.set(KEY, auth ? JSON.stringify(auth) : null);
  listeners.forEach((fn) => fn());
}

let refreshing: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const auth = await readAuth();
  if (!auth?.refreshToken) return false;
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${config().apiUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: auth.refreshToken }),
      });
      if (!res.ok) {
        // Only a refused refresh token ends the login; a server hiccup must not log out.
        if (res.status === 400 || res.status === 401 || res.status === 403) await writeAuth(null);
        return false;
      }
      const tokens = (await res.json()) as AuthTokens;
      await writeAuth({ ...auth, ...tokens });
      return true;
    } catch {
      return false;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

/** Call the RentBook API (`/api/v1` + path). Sends JSON when `body` is set. */
export async function api<T = unknown>(
  path: string,
  opts: { method?: string; body?: unknown; retried?: boolean } = {},
): Promise<T> {
  const auth = await readAuth();
  let res: Response;
  try {
    res = await fetch(`${config().apiUrl}/api/v1${path}`, {
      method: opts.method ?? (opts.body !== undefined ? 'POST' : 'GET'),
      headers: {
        Accept: 'application/json',
        ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(auth?.accessToken ? { Authorization: `Bearer ${auth.accessToken}` } : {}),
      },
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError('NETWORK', 0);
  }
  if (res.status === 401 && auth && !opts.retried && (await refreshTokens())) {
    return api<T>(path, { ...opts, retried: true });
  }
  const text = await res.text();
  const json: unknown = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const message = (json as { message?: string | string[] } | null)?.message;
    throw new ApiError(Array.isArray(message) ? message[0] : (message ?? 'ERROR'), res.status);
  }
  return json as T;
}
