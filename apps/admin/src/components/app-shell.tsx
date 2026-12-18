'use client';

import { useAuth } from '@rentbook/ui/client';
import { cn } from '@rentbook/ui';
import { LogOut, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { LocaleSwitcher } from './locale-switcher';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

/** Calm panel layout: sidebar on desktop, bottom tabs on phones. */
export function AppShell({
  title,
  nav,
  children,
}: {
  title: string;
  nav: NavItem[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const t = useTranslations('common');
  const { me, signOut } = useAuth();
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  return (
    <div className="flex min-h-dvh bg-muted/40">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border bg-card p-4 md:flex">
        <div className="flex items-center gap-2 px-2 pb-6 text-lg font-bold">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            R
          </span>
          RentBook
        </div>
        <nav className="flex flex-col gap-1">
          {nav.map(({ label, href, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm',
                isActive(href)
                  ? 'bg-primary/10 font-semibold text-primary'
                  : 'font-medium text-muted-foreground hover:bg-muted hover:text-foreground',
              )}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          ))}
        </nav>
        {me ? (
          <div className="mt-auto border-t border-border pt-4 text-sm">
            <div className="truncate px-2 font-medium">{me.name || me.phone}</div>
            <button
              type="button"
              onClick={signOut}
              className="mt-2 flex w-full items-center gap-2 rounded-xl px-2 py-2 text-muted-foreground hover:bg-muted"
            >
              <LogOut className="size-4" />
              {t('logout')}
            </button>
          </div>
        ) : null}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-border bg-background/85 px-4 backdrop-blur md:px-8">
          <h1 className="truncate text-lg font-semibold">{title}</h1>
          <div className="flex items-center gap-2">
            <LocaleSwitcher />
            {me ? (
              <button
                type="button"
                onClick={signOut}
                className="grid size-9 place-items-center rounded-full border border-border md:hidden"
                aria-label={t('logout')}
              >
                <LogOut className="size-4" />
              </button>
            ) : null}
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 p-4 md:p-8">{children}</main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-20 grid border-t border-border bg-card md:hidden"
        style={{ gridTemplateColumns: `repeat(${Math.min(nav.length, 5)}, minmax(0, 1fr))` }}
      >
        {nav.slice(0, 5).map(({ label, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] font-medium',
              isActive(href) ? 'text-primary' : 'text-muted-foreground',
            )}
          >
            <Icon className="size-5" />
            <span className="truncate">{label}</span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
