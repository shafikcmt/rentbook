import { Button } from '@rentbook/ui';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { AccountLink } from './account-link';
import { LocaleSwitcher } from './locale-switcher';

export async function SiteHeader() {
  const t = await getTranslations();
  return (
    <header className="sticky top-0 z-30 border-b border-border/60 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4">
        <Link href="/" className="flex items-center gap-2 text-lg font-bold">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            R
          </span>
          <span className="hidden min-[380px]:inline">{t('common.appName')}</span>
        </Link>
        <nav className="flex items-center gap-1.5 sm:gap-2">
          <Link href="/#how" className="hidden px-3 text-sm font-medium sm:inline">
            {t('web.howItWorks')}
          </Link>
          <LocaleSwitcher />
          <AccountLink />
          <Button asChild size="sm" className="hidden sm:inline-flex">
            <Link href="/#book">{t('common.bookNow')}</Link>
          </Button>
        </nav>
      </div>
    </header>
  );
}
