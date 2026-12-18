import { defaultLocale, locales } from '@rentbook/i18n';
import { defineRouting } from 'next-intl/routing';

export const routing = defineRouting({ locales, defaultLocale });
