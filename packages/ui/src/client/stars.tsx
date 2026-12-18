'use client';

import { Star } from 'lucide-react';
import { cn } from '../lib/utils';

/** Read-only stars, e.g. "★ 4.8 (23)". */
export function RatingBadge({
  rating,
  count,
  className,
}: {
  rating: number | null | undefined;
  count?: number;
  className?: string;
}) {
  if (!rating) return null;
  return (
    <span className={cn('inline-flex items-center gap-1 text-xs font-medium', className)}>
      <Star className="size-3.5 fill-amber-400 text-amber-400" />
      {rating.toFixed(1)}
      {count ? <span className="text-muted-foreground">({count})</span> : null}
    </span>
  );
}

/** Tap a star (big 44px targets). */
export function StarInput({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (stars: number) => void;
  label: (n: number) => string;
}) {
  return (
    <div className="flex justify-center gap-1" role="radiogroup">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={label(n)}
          onClick={() => onChange(n)}
          className="grid size-11 place-items-center rounded-full transition active:scale-90"
        >
          <Star
            className={cn(
              'size-8',
              n <= value ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40',
            )}
          />
        </button>
      ))}
    </div>
  );
}
