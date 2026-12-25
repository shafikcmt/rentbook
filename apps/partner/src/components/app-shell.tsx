'use client';

import { localPhone, useAuth } from '@rentbook/ui/client';
import { cn, Sheet } from '@rentbook/ui';
import { CircleUserRound, LogOut, Menu, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, usePathname } from '@/i18n/navigation';
import { LocaleSwitcher } from './locale-switcher';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export interface NavGroup {
  title?: string;
  items: NavItem[];
}

/** Most tabs that fit at the bottom of a phone; with more pages the last one opens the menu. */
const MAX_TABS = 6;

/**
 * Calm panel layout: sidebar on desktop, bottom tabs on phones.
 * The sidebar's page list scrolls on its own, so "Log out" always stays in view, and on
 * phones the menu sheet reaches every page.
 */
export function AppShell({
  title,
  nav,
  children,
}: {
  title: string;
  nav: NavGroup[];
  children: ReactNode;
}) {
  const pathname = usePathname();
  const t = useTranslations('common');
  const { me, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const list = useRef<HTMLElement>(null);
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  // Every page draws its own shell, so bring the current page's link back into view.
  useEffect(() => {
    const box = list.current;
    const link = box?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!box || !link) return;
    const below = link.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom;
    if (below > 0) box.scrollTop += below + 48;
  }, [pathname]);

  const items = nav.flatMap((g) => g.items);
  const allFit = items.length <= MAX_TABS;
  const tabs = allFit ? items : items.slice(0, 4);
  const inTabs = tabs.some((i) => isActive(i.href));
  const tabClass = (active: boolean) =>
    cn(
      'flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 px-0.5 text-[11px] font-medium',
      active ? 'text-primary' : 'text-muted-foreground',
    );

  return (
    <div className="flex min-h-dvh bg-muted/40">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-border bg-card md:flex">
        <div className="flex h-16 shrink-0 items-center gap-2 px-6 text-lg font-bold">
          <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
            R
          </span>
          RentBook
        </div>
        <nav
          ref={list}
          className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-4 py-2"
        >
          {nav.map((group, i) => (
            <div key={group.title ?? i} className="flex flex-col gap-0.5">
              {group.title ? (
                <div className="px-3 pb-1 text-xs font-semibold text-muted-foreground">
                  {group.title}
                </div>
              ) : null}
              {group.items.map(({ label, href, icon: Icon }) => (
                <Link
                  key={href}
                  href={href}
                  aria-current={isActive(href) ? 'page' : undefined}
                  className={cn(
                    'flex min-h-10 items-center gap-3 rounded-xl px-3 py-2 text-sm',
                    isActive(href)
                      ? 'bg-primary/10 font-semibold text-primary'
                      : 'font-medium text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  <Icon className="size-4 shrink-0" />
                  {label}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        {me ? (
          <div className="shrink-0 border-t border-border p-4 text-sm">
            <div className="truncate px-2 font-medium">{me.name || localPhone(me.phone)}</div>
            <LogOutButton className="mt-2" onClick={signOut} label={t('logout')} />
          </div>
        ) : null}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-border bg-background/85 px-4 backdrop-blur md:px-8">
          <h1 className="truncate text-lg font-semibold">{title}</h1>
          <div className="flex shrink-0 items-center gap-2">
            <LocaleSwitcher />
            {me ? (
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                className="grid size-11 place-items-center rounded-full border border-border md:hidden"
                aria-label={t('menu')}
              >
                <CircleUserRound className="size-5" />
              </button>
            ) : null}
          </div>
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 p-4 md:p-8">{children}</main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-20 grid border-t border-border bg-card md:hidden"
        style={{
          gridTemplateColumns: `repeat(${tabs.length + (allFit ? 0 : 1)}, minmax(0, 1fr))`,
        }}
      >
        {tabs.map(({ label, href, icon: Icon }) => (
          <Link key={href} href={href} className={tabClass(isActive(href))}>
            <Icon className="size-5" />
            <span className="max-w-full truncate">{label}</span>
          </Link>
        ))}
        {allFit ? null : (
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            className={tabClass(!inTabs)}
            aria-haspopup="dialog"
          >
            <Menu className="size-5" />
            <span>{t('menu')}</span>
          </button>
        )}
      </nav>

      <Sheet
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={me?.name || (me ? localPhone(me.phone) : t('menu'))}
      >
        <div className="flex flex-col gap-5">
          {nav.map((group, i) => (
            <div key={group.title ?? i}>
              {group.title ? (
                <div className="mb-2 text-xs font-semibold text-muted-foreground">
                  {group.title}
                </div>
              ) : null}
              <div className="grid grid-cols-3 gap-2">
                {group.items.map(({ label, href, icon: Icon }) => (
                  <Link
                    key={href}
                    href={href}
                    onClick={() => setMenuOpen(false)}
                    className={cn(
                      'flex min-h-20 flex-col items-center justify-center gap-2 rounded-2xl p-2 text-center text-xs font-medium',
                      isActive(href) ? 'bg-primary/10 text-primary' : 'bg-muted/60',
                    )}
                  >
                    <Icon className="size-5 shrink-0 text-primary" />
                    {label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
          {/* Stays at the bottom of the sheet however long the list is */}
          <div className="sticky -bottom-5 -mx-5 -mb-5 border-t border-border bg-card p-4">
            <LogOutButton onClick={signOut} label={t('logout')} />
          </div>
        </div>
      </Sheet>
    </div>
  );
}

function LogOutButton({
  onClick,
  label,
  className,
}: {
  onClick: () => void;
  label: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-red-500/10 px-3 text-sm font-semibold text-red-700 hover:bg-red-500/15',
        className,
      )}
    >
      <LogOut className="size-4" />
      {label}
    </button>
  );
}
