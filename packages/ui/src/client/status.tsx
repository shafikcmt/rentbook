'use client';

import type { TripStatus } from '@rentbook/types';
import { useTranslations } from 'next-intl';
import { Badge } from '../components/badge';

const VARIANT: Record<TripStatus, 'default' | 'success' | 'warning' | 'danger' | 'muted'> = {
  REQUESTED: 'warning',
  BIDDING: 'warning',
  ACCEPTED: 'default',
  DRIVER_ARRIVING: 'default',
  IN_PROGRESS: 'default',
  WAITING: 'default',
  COMPLETED: 'success',
  CANCELLED: 'muted',
};

export function TripStatusBadge({ status }: { status: TripStatus }) {
  const t = useTranslations('trip.status');
  return <Badge variant={VARIANT[status]}>{t(status)}</Badge>;
}
