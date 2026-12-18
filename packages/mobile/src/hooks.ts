import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { api } from './api';

export interface ApiState<T> {
  data: T | undefined;
  error: unknown;
  loading: boolean;
  refreshing: boolean;
  reload: () => Promise<void>;
  setData: (data: T) => void;
}

/**
 * Load an API path (null = skip). Optional polling, paused while the app is in the background
 * to save data and battery.
 */
export function useApi<T>(path: string | null, opts: { interval?: number } = {}): ApiState<T> {
  const [state, setState] = useState<{ path: string | null; data?: T; error: unknown }>({
    path: null,
    error: null,
  });
  const [refreshing, setRefreshing] = useState(false);
  const current = useRef(path);

  const load = useCallback(async (target: string) => {
    try {
      const res = await api<T>(target);
      if (current.current === target) setState({ path: target, data: res, error: null });
    } catch (e) {
      if (current.current === target)
        setState((s) => ({ path: target, data: s.path === target ? s.data : undefined, error: e }));
    }
  }, []);

  useEffect(() => {
    current.current = path;
    if (!path) return;
    void load(path);
    if (!opts.interval) return;
    const id = setInterval(() => {
      if (AppState.currentState === 'active') void load(path);
    }, opts.interval);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void load(path);
    });
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [path, opts.interval, load]);

  const reload = useCallback(async () => {
    if (!path) return;
    setRefreshing(true);
    await load(path);
    setRefreshing(false);
  }, [path, load]);

  const setData = useCallback(
    (data: T) => setState({ path: current.current, data, error: null }),
    [],
  );

  const mine = state.path === path;
  return {
    data: mine ? state.data : undefined,
    error: mine ? state.error : null,
    loading: !!path && !mine,
    refreshing,
    reload,
    setData,
  };
}

/** Run a mutation with busy + error state. Returns undefined on failure. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const run = useCallback(async <R>(fn: () => Promise<R>): Promise<R | undefined> => {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (e) {
      setError(e);
      return undefined;
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run, setError };
}
