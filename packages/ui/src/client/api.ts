import type { AuthTokens, MeDto } from '@rentbook/types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fields?: string[],
  ) {
    super(message);
  }
}

export interface StoredAuth extends AuthTokens {
  me?: MeDto;
}

const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const STORAGE_KEY = 'rentbook.auth';

export const apiUrl = API_URL;

/** Absolute URL for a file served by the API (uploads). */
export function fileUrl(path: string | null | undefined): string {
  if (!path) return '';
  return path.startsWith('http') ? path : `${API_URL}${path}`;
}

export function readAuth(): StoredAuth | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredAuth) : null;
  } catch {
    return null;
  }
}

export function writeAuth(auth: StoredAuth | null) {
  if (typeof window === 'undefined') return;
  if (auth) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
  else window.localStorage.removeItem(STORAGE_KEY);
  window.dispatchEvent(new Event('rentbook-auth'));
}

let refreshing: Promise<boolean> | null = null;

async function refreshTokens(): Promise<boolean> {
  const auth = readAuth();
  if (!auth?.refreshToken) return false;
  refreshing ??= (async () => {
    try {
      const res = await fetch(`${API_URL}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: auth.refreshToken }),
      });
      if (!res.ok) {
        // Only a refused refresh token ends the login. A 5xx/502 (e.g. during a deploy)
        // must not log people out; they stay logged in and we try again later.
        if (res.status === 400 || res.status === 401 || res.status === 403) writeAuth(null);
        return false;
      }
      const tokens = (await res.json()) as AuthTokens;
      writeAuth({ ...auth, ...tokens });
      return true;
    } catch {
      return false;
    } finally {
      setTimeout(() => (refreshing = null), 0);
    }
  })();
  return refreshing;
}

/** Fetch JSON from the RentBook API with the stored login, refreshing it once on 401. */
export async function api<T>(
  path: string,
  init: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  const doFetch = () => {
    const token = init.auth === false ? null : readAuth()?.accessToken;
    const isForm = typeof FormData !== 'undefined' && init.body instanceof FormData;
    return fetch(`${API_URL}/api/v1${path}`, {
      method: init.method ?? (init.body ? 'POST' : 'GET'),
      headers: {
        ...(isForm || init.body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: isForm
        ? (init.body as FormData)
        : init.body === undefined
          ? undefined
          : JSON.stringify(init.body),
    });
  };

  let res: Response;
  try {
    res = await doFetch();
    if (res.status === 401 && init.auth !== false && (await refreshTokens())) res = await doFetch();
  } catch {
    throw new ApiError('NETWORK', 0);
  }

  const text = await res.text();
  const data = text ? (JSON.parse(text) as unknown) : null;
  if (!res.ok) {
    const body = (data ?? {}) as {
      message?: string | string[] | { message?: string; fields?: string[] };
      fields?: string[];
    };
    const message = Array.isArray(body.message)
      ? body.message[0]
      : typeof body.message === 'string'
        ? body.message
        : 'ERROR';
    throw new ApiError(message ?? 'ERROR', res.status, body.fields);
  }
  return data as T;
}
