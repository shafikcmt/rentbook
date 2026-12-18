import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { LocaleSwitcher } from './locale-switcher';

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  active?: boolean;
}

/** Simple, calm dashboard layout: sidebar on desktop, bottom tabs on phones. */
export function AppShell({
  title,
  nav,
  children,
}: {
  title: string;
  nav: NavItem[];
  children: ReactNode;
}) {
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
          {nav.map(({ label, href, icon: Icon, active }) => (
            <a
              key={href}
              href={href}
              className={
                active
                  ? 'flex items-center gap-3 rounded-xl bg-primary/10 px-3 py-2.5 text-sm font-semibold text-primary'
                  : 'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground'
              }
            >
              <Icon className="size-4" />
              {label}
            </a>
          ))}
        </nav>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur md:px-8">
          <h1 className="text-lg font-semibold">{title}</h1>
          <LocaleSwitcher />
        </header>
        <main className="flex-1 p-4 md:p-8">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-border bg-card md:hidden">
        {nav.slice(0, 4).map(({ label, href, icon: Icon, active }) => (
          <a
            key={href}
            href={href}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${active ? 'text-primary' : 'text-muted-foreground'}`}
          >
            <Icon className="size-5" />
            {label}
          </a>
        ))}
      </nav>
    </div>
  );
}
