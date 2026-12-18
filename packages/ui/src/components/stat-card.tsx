import type { ReactNode } from 'react';
import { cn } from '../lib/utils';
import { Card } from './card';

export interface StatCardProps {
  label: string;
  value: string;
  hint?: string;
  icon?: ReactNode;
  className?: string;
}

/** Small KPI card used on the admin and partner dashboards. */
export function StatCard({ label, value, hint, icon, className }: StatCardProps) {
  return (
    <Card className={cn('p-5', className)}>
      <div className="flex items-center justify-between text-sm text-muted-foreground">
        <span>{label}</span>
        {icon ? <span className="text-primary">{icon}</span> : null}
      </div>
      <div className="mt-2 text-2xl font-bold tracking-tight">{value}</div>
      {hint ? <div className="mt-1 text-xs text-muted-foreground">{hint}</div> : null}
    </Card>
  );
}
