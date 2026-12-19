'use client';

import type { PaymentGateway } from '@rentbook/types';
import { CreditCard, Smartphone, Wallet } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '../lib/utils';

/** Brand colours of the payment gateways (their own brand, not RentBook tokens). */
export const gatewayColor: Record<PaymentGateway, string> = {
  bkash: '#e2136e',
  nagad: '#ec1c24',
  card: '#1d4ed8',
};

const icons = { bkash: Smartphone, nagad: Wallet, card: CreditCard };

/** Three big tiles: bKash, Nagad, card. */
export function PayMethodPicker({
  value,
  onChange,
}: {
  value: PaymentGateway;
  onChange: (v: PaymentGateway) => void;
}) {
  const t = useTranslations('pay');
  return (
    <div role="radiogroup" aria-label={t('choose')} className="grid grid-cols-3 gap-2">
      {(['bkash', 'nagad', 'card'] as const).map((id) => {
        const Icon = icons[id];
        const active = value === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={active}
            onClick={() => onChange(id)}
            className={cn(
              'flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border-2 p-2 text-sm font-semibold transition',
              active
                ? 'bg-background shadow-sm'
                : 'border-border bg-muted/40 text-muted-foreground',
            )}
            style={active ? { borderColor: gatewayColor[id], color: gatewayColor[id] } : undefined}
          >
            <Icon className="size-5" />
            {t(id)}
            {id === 'card' ? (
              <span className="text-[10px] font-normal text-muted-foreground">{t('cardHint')}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
