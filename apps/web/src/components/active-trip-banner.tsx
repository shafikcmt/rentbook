'use client';

import type { TripDto } from '@rentbook/types';
import { useApi, useAuth } from '@rentbook/ui/client';
import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { isOpenTrip } from '@/lib/trips';
import { vehicleIcons } from './vehicle-icons';

/** A trip is running: one tap from the home page back to its live status. */
export function ActiveTripBanner() {
  const t = useTranslations('trip');
  const { me } = useAuth();
  const { data } = useApi<TripDto[]>(me ? '/trips' : null, { interval: 20_000 });
  const trip = data?.find((x) => isOpenTrip(x.status));
  if (!trip) return null;
  const Icon = vehicleIcons[trip.vehicleType];
  return (
    <Link
      href={`/trips/${trip.id}`}
      className="animate-rise mb-4 flex min-h-16 items-center gap-3 rounded-2xl bg-gradient-to-br from-primary to-emerald-700 p-3.5 text-primary-foreground shadow-lg shadow-primary/20 transition active:scale-[0.98]"
    >
      <span className="relative grid size-11 shrink-0 place-items-center rounded-xl bg-white/15">
        <span className="absolute inset-0 animate-pulse rounded-xl bg-white/20" />
        <Icon className="relative size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{t(`status.${trip.status}`)}</span>
        <span className="block truncate text-sm opacity-90">
          {trip.pickupAddress} → {trip.dropAddress}
        </span>
      </span>
      <ChevronRight className="size-5 shrink-0" />
    </Link>
  );
}
