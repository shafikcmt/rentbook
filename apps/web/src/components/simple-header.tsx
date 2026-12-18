'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { AccountLink } from './account-link';
import { LocaleSwitcher } from './locale-switcher';

/** Header for client-rendered pages (trips, account, login). */
export function SiteHeaderClientless() {
  const t = useTranslations('common');
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-3xl items-center justify-between gap-2 px-4">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            R
          </span>
          <span className="hidden min-[380px]:inline">{t('appName')}</span>
        </Link>
        <nav className="flex items-center gap-1.5">
          <LocaleSwitcher />
          <AccountLink />
        </nav>
      </div>
    </header>
  );
}
