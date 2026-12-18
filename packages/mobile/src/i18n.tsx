import {
  defaultLocale,
  getMessages,
  isLocale,
  type AppLocale,
  type Messages,
} from '@rentbook/i18n';
import { formatTaka } from '@rentbook/types';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { storage } from './storage';

type Vars = Record<string, string | number>;

interface I18nValue {
  locale: AppLocale;
  m: Messages;
  setLocale: (locale: AppLocale) => void;
  /** Fill `{name}` placeholders, e.g. f(m.trip.payNow, { amount }) */
  f: (template: string, vars?: Vars) => string;
  money: (poisha: number | null | undefined) => string;
  num: (n: number | null | undefined) => string;
  dateTime: (iso: string | null | undefined) => string;
}

const I18nContext = createContext<I18nValue | null>(null);
const KEY = 'rentbook.locale';

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<AppLocale>(defaultLocale);

  // Bangla first (like the website); English only when the user picked it before.
  useEffect(() => {
    void storage.get(KEY).then((saved) => {
      if (isLocale(saved)) setLocaleState(saved);
    });
  }, []);

  const setLocale = useCallback((next: AppLocale) => {
    setLocaleState(next);
    void storage.set(KEY, next);
  }, []);

  const value = useMemo<I18nValue>(() => {
    const tag = locale === 'bn' ? 'bn-BD' : 'en-BD';
    const num = (n: number | null | undefined) =>
      n == null ? '' : new Intl.NumberFormat(tag, { maximumFractionDigits: 1 }).format(n);
    return {
      locale,
      m: getMessages(locale),
      setLocale,
      f: (template, vars = {}) =>
        template.replace(/\{(\w+)\}/g, (_, k: string) =>
          vars[k] === undefined
            ? `{${k}}`
            : typeof vars[k] === 'number'
              ? num(vars[k])
              : String(vars[k]),
        ),
      money: (p) => (p == null ? '' : formatTaka(p, locale)),
      num,
      dateTime: (iso) =>
        iso
          ? new Intl.DateTimeFormat(tag, {
              day: 'numeric',
              month: 'short',
              hour: 'numeric',
              minute: '2-digit',
            }).format(new Date(iso))
          : '',
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}

/** Turn an API error into a friendly sentence in the current language. */
export function useErrorText() {
  const { m } = useI18n();
  return (error: unknown): string => {
    const e = error as { message?: string; status?: number } | null;
    if (!e) return '';
    if (e.message === 'NETWORK') return m.common.networkError;
    const known = (m.errors as Record<string, string>)[e.message ?? ''];
    if (known) return known;
    // API messages are short English sentences; show them rather than a generic error.
    return e.message && e.message !== 'ERROR' ? e.message : m.common.somethingWrong;
  };
}

export type { Messages };
