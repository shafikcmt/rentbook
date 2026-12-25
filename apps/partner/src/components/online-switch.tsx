'use client';

import { cn, Spinner } from '@rentbook/ui';
import { Power } from 'lucide-react';
import { useTranslations } from 'next-intl';

/** One big switch for the whole card: green and pulsing while the driver is online. */
export function OnlineSwitch({
  online,
  busy,
  disabled,
  onToggle,
}: {
  online: boolean;
  busy: boolean;
  disabled: boolean;
  onToggle: () => void;
}) {
  const t = useTranslations('partner');
  return (
    <button
      type="button"
      role="switch"
      aria-checked={online}
      disabled={disabled || busy}
      onClick={onToggle}
      className={cn(
        'flex w-full items-center gap-4 rounded-3xl p-5 text-left shadow-sm transition active:scale-[0.98] disabled:opacity-60',
        online
          ? 'bg-gradient-to-br from-primary to-emerald-700 text-primary-foreground shadow-lg shadow-primary/25'
          : 'border border-border bg-card',
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block text-lg font-bold">{online ? t('online') : t('offline')}</span>
        <span
          className={cn('mt-0.5 block text-sm', online ? 'opacity-90' : 'text-muted-foreground')}
        >
          {online ? t('onlineHint') : t('offlineHint')}
        </span>
      </span>
      <span
        className={cn(
          'relative h-11 w-20 shrink-0 rounded-full transition-colors duration-300',
          online ? 'bg-white/25' : 'bg-muted-foreground/25',
        )}
      >
        <span
          className={cn(
            'absolute left-1 top-1 grid size-9 place-items-center rounded-full bg-white shadow-md transition-transform duration-300 ease-out',
            online ? 'translate-x-9 text-primary' : 'text-muted-foreground',
          )}
        >
          {busy ? <Spinner /> : <Power className="size-4.5" />}
        </span>
      </span>
    </button>
  );
}
