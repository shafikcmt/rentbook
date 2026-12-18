'use client';

import { Input } from '@rentbook/ui';

/** Edit an amount in Taka while the value stays in poisha. */
export function MoneyInput({
  value,
  onChange,
  allowNegative,
}: {
  value: number;
  onChange: (poisha: number) => void;
  allowNegative?: boolean;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground">
        ৳
      </span>
      <Input
        type="number"
        inputMode="decimal"
        step="1"
        min={allowNegative ? undefined : 0}
        value={Number.isFinite(value) ? value / 100 : ''}
        onChange={(e) => onChange(Math.round(Number(e.target.value) * 100))}
        className="pl-8 tabular-nums"
      />
    </div>
  );
}
