'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, ApiError } from './api';

export interface ApiState<T> {
  data: T | undefined;
  error: ApiError | null;
  loading: boolean;
  reload: () => Promise<void>;
  setData: (data: T) => void;
}

interface Loaded<T> {
  path: string | null;
  data?: T;
  error: ApiError | null;
}

const asApiError = (e: unknown) => (e instanceof ApiError ? e : new ApiError('ERROR', 0));

/**
 * Load an API path, optionally polling. Pass null to skip.
 * Polling pauses while the tab is hidden to save data on slow networks.
 */
export function useApi<T>(path: string | null, opts: { interval?: number } = {}): ApiState<T> {
  const [state, setState] = useState<Loaded<T>>({ path: null, error: null });

  const load = useCallback(async (target: string, isCancelled: () => boolean = () => false) => {
    try {
      const data = await api<T>(target);
      if (!isCancelled()) setState({ path: target, data, error: null });
    } catch (e) {
      if (!isCancelled()) {
        setState((s) => ({
          path: target,
          data: s.path === target ? s.data : undefined,
          error: asApiError(e),
        }));
      }
    }
  }, []);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    void load(path, () => cancelled);
    const id = opts.interval
      ? window.setInterval(() => {
          if (document.visibilityState === 'visible') void load(path, () => cancelled);
        }, opts.interval)
      : undefined;
    return () => {
      cancelled = true;
      if (id) window.clearInterval(id);
    };
  }, [path, opts.interval, load]);

  const reload = useCallback(async () => {
    if (path) await load(path);
  }, [path, load]);

  const setData = useCallback((data: T) => setState({ path, data, error: null }), [path]);
  const current = state.path === path;

  return {
    data: current ? state.data : undefined,
    error: current ? state.error : null,
    loading: !!path && !current,
    reload,
    setData,
  };
}

/** Wrap an async action with a busy flag and error message. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const run = useCallback(async <R>(fn: () => Promise<R>): Promise<R | undefined> => {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError(asApiError(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run, setError };
}
