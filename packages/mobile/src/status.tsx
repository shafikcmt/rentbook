import type { TripStatus } from '@rentbook/types';
import { useI18n } from './i18n';
import { Badge } from './ui';

const tones: Record<TripStatus, 'muted' | 'primary' | 'warning' | 'danger'> = {
  REQUESTED: 'warning',
  BIDDING: 'warning',
  ACCEPTED: 'primary',
  DRIVER_ARRIVING: 'primary',
  IN_PROGRESS: 'primary',
  WAITING: 'warning',
  COMPLETED: 'muted',
  CANCELLED: 'danger',
};

export function TripStatusBadge({ status }: { status: TripStatus }) {
  const { m } = useI18n();
  return <Badge label={m.trip.status[status]} tone={tones[status]} />;
}

export const vehicleEmoji = {
  BIKE: '🏍️',
  CAR: '🚗',
  MICROBUS: '🚐',
  PICKUP: '🛻',
  TRUCK: '🚚',
} as const;
