import { formatTaka } from '@rentbook/types';

export const money = (poisha: number | null | undefined, locale: string) =>
  formatTaka(poisha ?? 0, locale === 'en' ? 'en' : 'bn');

export function dateTime(iso: string | null | undefined, locale: string): string {
  if (!iso) return '';
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-BD' : 'bn-BD', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso));
}

export function number(value: number, locale: string, digits = 1): string {
  return new Intl.NumberFormat(locale === 'en' ? 'en-BD' : 'bn-BD', {
    maximumFractionDigits: digits,
  }).format(value);
}

/** 01712345678 for display and tel: links */
export const localPhone = (phone: string) => (phone.startsWith('+88') ? phone.slice(3) : phone);
