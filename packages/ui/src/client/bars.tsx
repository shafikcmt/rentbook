'use client';

import { cn } from '../lib/utils';

export interface BarDatum {
  label: string;
  value: number;
  /** Shown on hover / screen readers, e.g. "12 trips · ৳4,500" */
  title?: string;
}

/**
 * Tiny dependency-free column chart for daily numbers (reports, analytics).
 * One colour, labels under every bar on short ranges and every 5th on long ones.
 */
export function MiniBars({
  data,
  className,
  format = (v) => String(v),
}: {
  data: BarDatum[];
  className?: string;
  format?: (v: number) => string;
}) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const every = data.length > 14 ? 5 : 1;
  return (
    <div className={cn('flex h-40 items-end gap-1', className)} role="list">
      {data.map((d, i) => (
        <div
          key={d.label}
          role="listitem"
          className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
          title={d.title ?? `${d.label}: ${format(d.value)}`}
        >
          <div
            className={cn(
              'w-full rounded-t-md bg-primary/80 transition group-hover:bg-primary',
              d.value === 0 && 'bg-border',
            )}
            style={{ height: `${Math.max(2, (d.value / max) * 100)}%` }}
          />
          <span className="h-3 text-[9px] leading-3 text-muted-foreground">
            {i % every === 0 ? d.label : ''}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Horizontal share bars (by vehicle, by source…). */
export function ShareBars({
  rows,
  format = (v) => String(v),
}: {
  rows: Array<{ label: string; value: number; extra?: string }>;
  format?: (v: number) => string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map((r) => (
        <li key={r.label} className="text-sm">
          <div className="mb-1 flex justify-between gap-2">
            <span className="truncate font-medium">{r.label}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">
              {format(r.value)}
              {r.extra ? ` · ${r.extra}` : ''}
            </span>
          </div>
          <div className="h-2 rounded-full bg-muted">
            <div
              className="h-2 rounded-full bg-primary"
              style={{ width: `${(r.value / max) * 100}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
