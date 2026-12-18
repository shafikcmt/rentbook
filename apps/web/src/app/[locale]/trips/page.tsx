'use client';

import type { TripDto } from '@rentbook/types';
import { Alert, Button, Card, EmptyState, LoadingBlock } from '@rentbook/ui';
import {
  dateTime,
  money,
  TripStatusBadge,
  useApi,
  useAuth,
  useErrorText,
} from '@rentbook/ui/client';
import { ChevronRight, CircleUserRound, Plus, Route } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { RequireLogin } from '@/components/require-login';
import { SiteHeaderClientless } from '@/components/simple-header';
import { vehicleIcons } from '@/components/vehicle-icons';
import { Link } from '@/i18n/navigation';

function TripsList() {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const { data, error, loading } = useApi<TripDto[]>('/trips', { interval: 15_000 });

  if (loading) return <LoadingBlock />;
  if (error) return <Alert variant="danger">{errorText(error)}</Alert>;
  if (!data?.length)
    return (
      <EmptyState icon={<Route className="size-5" />} title={t('trip.noTrips')}>
        <Button asChild className="mt-2">
          <Link href="/#book">{t('common.bookNow')}</Link>
        </Button>
      </EmptyState>
    );

  return (
    <ul className="flex flex-col gap-3">
      {data.map((trip) => {
        const Icon = vehicleIcons[trip.vehicleType];
        const price = trip.finalFare ?? trip.estimatedFare;
        return (
          <li key={trip.id}>
            <Link href={`/trips/${trip.id}`}>
              <Card className="flex items-center gap-3 p-4 transition hover:shadow-md">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <TripStatusBadge status={trip.status} />
                    <span className="text-xs text-muted-foreground">
                      {dateTime(trip.createdAt, locale)}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-sm font-medium">
                    {trip.pickupAddress} → {trip.dropAddress}
                  </div>
                </div>
                <div className="text-right text-sm font-semibold tabular-nums">
                  {trip.pricingMode === 'BIDDING' && !trip.finalFare ? '—' : money(price, locale)}
                </div>
                <ChevronRight className="size-4 text-muted-foreground" />
              </Card>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

export default function TripsPage() {
  const t = useTranslations();
  const { me } = useAuth();
  return (
    <div className="min-h-dvh bg-muted/40 pb-24">
      <SiteHeaderClientless />
      <RequireLogin>
        <div className="mx-auto max-w-3xl px-4 py-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{t('trip.myTrips')}</h1>
            <div className="flex gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/account">
                  <CircleUserRound />
                  {me?.name || t('account.title')}
                </Link>
              </Button>
              <Button asChild size="sm">
                <Link href="/#book">
                  <Plus />
                  {t('common.bookNow')}
                </Link>
              </Button>
            </div>
          </div>
          <TripsList />
        </div>
      </RequireLogin>
    </div>
  );
}
