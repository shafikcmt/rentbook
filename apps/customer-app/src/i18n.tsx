import {
  defaultLocale,
  getMessages,
  isLocale,
  type AppLocale,
  type Messages,
} from '@rentbook/i18n';
import { getLocales } from 'expo-localization';
import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';

interface I18nValue {
  locale: AppLocale;
  m: Messages;
  setLocale: (locale: AppLocale) => void;
}

const I18nContext = createContext<I18nValue | null>(null);

function deviceLocale(): AppLocale {
  const code = getLocales()[0]?.languageCode;
  return isLocale(code) ? code : defaultLocale;
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState<AppLocale>(deviceLocale);
  const value = useMemo(() => ({ locale, m: getMessages(locale), setLocale }), [locale]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}
