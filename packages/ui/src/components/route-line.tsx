import { cn } from '../lib/utils';

/** Pickup and drop on two lines joined by a dotted line, so long addresses stay readable. */
export function RouteLine({
  from,
  to,
  className,
}: {
  from: string;
  to: string;
  className?: string;
}) {
  return (
    <div className={cn('grid grid-cols-[0.75rem_1fr] gap-x-2.5 text-sm', className)}>
      <span className="flex flex-col items-center pt-1.5">
        <span className="size-2.5 shrink-0 rounded-full border-2 border-primary" />
        <span className="my-1 w-0 flex-1 border-l-2 border-dotted border-border" />
      </span>
      <span className="truncate pb-1.5 font-medium">{from}</span>
      <span className="flex justify-center pt-1.5">
        <span className="size-2.5 shrink-0 rounded-[3px] bg-accent" />
      </span>
      <span className="truncate font-medium">{to}</span>
    </div>
  );
}
