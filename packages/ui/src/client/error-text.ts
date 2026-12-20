'use client';

import { useTranslations } from 'next-intl';
import type { ApiError } from './api';

const KNOWN = [
  'WALLET_BLOCKED',
  'NOT_APPROVED',
  'NO_ACTIVE_VEHICLE',
  'TOO_MANY_CANCELS',
  'NO_BUSINESS_ACCOUNT',
  'BUSINESS_LIMIT_REACHED',
  'SMS_FAILED',
  'WRONG_PASSWORD',
  'HAS_PASSWORD',
  'NO_PASSWORD',
  'TOO_MANY_TRIES',
  'EMAIL_NOT_FOUND',
  'EMAIL_TAKEN',
  'SOCIAL_FAILED',
  'SOCIAL_OFF',
] as const;

/** Human message for an API error, translated where we know the code. */
export function useErrorText() {
  const t = useTranslations();
  return (error: ApiError | null | undefined): string | null => {
    if (!error) return null;
    if (error.message === 'NETWORK') return t('common.networkError');
    if ((KNOWN as readonly string[]).includes(error.message)) {
      return t(`errors.${error.message as (typeof KNOWN)[number]}`);
    }
    if (error.message === 'ERROR' || error.status >= 500) return t('common.somethingWrong');
    return error.message;
  };
}
