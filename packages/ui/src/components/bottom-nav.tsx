'use client';

import type { ComponentType, ReactNode } from 'react';
import { cn } from '../lib/utils';

export interface BottomNavItem {
  key: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  active?: boolean;
  /** A page, or … */
  href?: string;
  /** … something to open, like a sheet */
  onClick?: () => void;
}

/** App-like tabs at the bottom of a phone. Pass the app's own locale-aware `Link`. */
export function BottomNav({
  items,
  link: Link,
  label,
}: {
  items: BottomNavItem[];
  link: ComponentType<{
    href: string;
    className?: string;
    'aria-current'?: 'page';
    children: ReactNode;
  }>;
  label: string;
}) {
  return (
    <nav
      aria-label={label}
      className="fixed inset-x-0 bottom-0 z-30 border-t border-border/70 bg-card/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_24px_-12px_rgb(0_0_0/0.18)] backdrop-blur md:hidden print:hidden"
    >
      <div
        className="mx-auto grid max-w-lg px-1"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map(({ key, label: text, icon: Icon, active, href, onClick }) => {
          const className = cn(
            'flex min-h-16 w-full min-w-0 flex-col items-center justify-center gap-1 text-xs transition active:scale-95',
            active ? 'font-semibold text-primary' : 'font-medium text-muted-foreground',
          );
          const body = (
            <>
              <span className="relative grid h-7 w-14 place-items-center">
                {active ? (
                  <span className="animate-tab absolute inset-0 rounded-full bg-primary/12" />
                ) : null}
                <Icon className={cn('relative size-5.5', active && 'animate-pop')} />
              </span>
              <span className="max-w-full truncate px-0.5 leading-none">{text}</span>
            </>
          );
          return href ? (
            <Link
              key={key}
              href={href}
              className={className}
              aria-current={active ? 'page' : undefined}
            >
              {body}
            </Link>
          ) : (
            <button
              key={key}
              type="button"
              onClick={onClick}
              className={className}
              aria-haspopup="dialog"
            >
              {body}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
