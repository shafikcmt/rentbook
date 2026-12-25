'use client';

import type { TripDto } from '@rentbook/types';
import { Alert, Button, Card, cn, EmptyState, ListSkeleton, RouteLine } from '@rentbook/ui';
import { dateTime, money, TripStatusBadge, useApi, useErrorText } from '@rentbook/ui/client';
import { ChevronRight, Plus, Route } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { RequireLogin } from '@/components/require-login';
import { SiteHeaderClientless } from '@/components/simple-header';
import { vehicleIcons } from '@/components/vehicle-icons';
import { Link } from '@/i18n/navigation';
import { isOpenTrip } from '@/lib/trips';

function TripsList() {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const { data, error, loading } = useApi<TripDto[]>('/trips', { interval: 15_000 });

  if (loading) return <ListSkeleton />;
  if (error) return <Alert variant="danger">{errorText(error)}</Alert>;
  if (!data?.length)
    return (
      <EmptyState icon={<Route className="size-5" />} title={t('trip.noTrips')}>
        <Button asChild size="lg" className="mt-2">
          <Link href="/#book">{t('common.bookNow')}</Link>
        </Button>
      </EmptyState>
    );

  const open = data.filter((trip) => isOpenTrip(trip.status));
  const past = data.filter((trip) => !isOpenTrip(trip.status));
  const row = (trip: TripDto) => {
    const Icon = vehicleIcons[trip.vehicleType];
    const live = isOpenTrip(trip.status);
    const price = trip.finalFare ?? trip.estimatedFare;
    return (
      <li key={trip.id}>
        <Link href={`/trips/${trip.id}`} className="block transition active:scale-[0.98]">
          <Card className={cn('p-4 hover:shadow-md', live && 'border-primary/40 bg-primary/5')}>
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                <Icon className="size-5" />
              </span>
              <TripStatusBadge status={trip.status} />
              <span className="ml-auto text-xs text-muted-foreground">
                {dateTime(trip.createdAt, locale)}
              </span>
            </div>
            <div className="mt-3 flex items-end gap-3">
              <RouteLine
                from={trip.pickupAddress}
                to={trip.dropAddress}
                className="min-w-0 flex-1"
              />
              <span className="flex shrink-0 items-center gap-1 text-base font-bold tabular-nums">
                {trip.pricingMode === 'BIDDING' && !trip.finalFare ? null : money(price, locale)}
                <ChevronRight className="size-4 text-muted-foreground" />
              </span>
            </div>
          </Card>
        </Link>
      </li>
    );
  };

  return (
    <div className="flex flex-col gap-6">
      {open.length ? (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-primary">{t('trip.openTrips')}</h2>
          <ul className="stagger flex flex-col gap-3">{open.map(row)}</ul>
        </section>
      ) : null}
      {past.length ? (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-muted-foreground">
            {t('trip.pastTrips')}
          </h2>
          <ul className="stagger flex flex-col gap-3">{past.map(row)}</ul>
        </section>
      ) : null}
    </div>
  );
}

export default function TripsPage() {
  const t = useTranslations();
  return (
    <div className="min-h-dvh bg-muted/40 pb-24">
      <SiteHeaderClientless />
      <RequireLogin>
        <div className="mx-auto max-w-3xl px-4 py-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h1 className="text-2xl font-bold tracking-tight">{t('trip.myTrips')}</h1>
            <Button asChild>
              <Link href="/#book">
                <Plus />
                {t('common.bookNow')}
              </Link>
            </Button>
          </div>
          <TripsList />
        </div>
      </RequireLogin>
    </div>
  );
}
