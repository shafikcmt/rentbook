import { bn } from './locales/bn.js';
import { en, type Messages } from './locales/en.js';

export const locales = ['bn', 'en'] as const;
export type AppLocale = (typeof locales)[number];
/** Bangla is the default language across every RentBook app. */
export const defaultLocale: AppLocale = 'bn';

export const messages: Record<AppLocale, Messages> = { bn, en };

export function isLocale(value: string | undefined | null): value is AppLocale {
  return !!value && (locales as readonly string[]).includes(value);
}

export function getMessages(locale: AppLocale): Messages {
  return messages[locale];
}

export type { Messages };
export { bn, en };
