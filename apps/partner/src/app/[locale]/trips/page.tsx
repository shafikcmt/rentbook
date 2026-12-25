'use client';

import { bidOutcome, type BidOutcome, type TripDto } from '@rentbook/types';
import { Alert, Badge, Card, EmptyState, ListSkeleton, RouteLine, Segmented } from '@rentbook/ui';
import { dateTime, money, TripStatusBadge, useApi, useErrorText } from '@rentbook/ui/client';
import { ChevronRight, Gavel, Route } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { PartnerShell } from '@/components/partner-shell';
import { vehicleIcons } from '@/components/vehicle-icons';
import { Link } from '@/i18n/navigation';

function History() {
  const t = useTranslations('partner');
  const locale = useLocale();
  const errorText = useErrorText();
  const { data, error, loading } = useApi<TripDto[]>('/partner/trips');
  if (loading) return <ListSkeleton />;
  if (error) return <Alert variant="danger">{errorText(error)}</Alert>;
  if (!data?.length) return <EmptyState icon={<Route className="size-5" />} title={t('noTrips')} />;
  return (
    <ul className="stagger flex flex-col gap-3">
      {data.map((trip) => {
        const Icon = vehicleIcons[trip.vehicleType];
        return (
          <li key={trip.id}>
            <Link href={`/trips/${trip.id}`} className="block transition active:scale-[0.98]">
              <Card className="p-4 hover:shadow-md">
                <div className="flex items-center gap-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                    <Icon className="size-5" />
                  </span>
                  <TripStatusBadge status={trip.status} />
                  <span className="ml-auto text-xs text-muted-foreground">
                    {dateTime(trip.acceptedAt ?? trip.createdAt, locale)}
                  </span>
                </div>
                <div className="mt-3 flex items-end gap-3">
                  <RouteLine
                    from={trip.pickupAddress}
                    to={trip.dropAddress}
                    className="min-w-0 flex-1"
                  />
                  <span className="flex shrink-0 items-center gap-1 text-base font-bold tabular-nums">
                    {money((trip.finalFare ?? 0) + trip.waitingCharge, locale)}
                    <ChevronRight className="size-4 text-muted-foreground" />
                  </span>
                </div>
              </Card>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

const outcomeTone = {
  WAITING: 'warning',
  WON: 'success',
  LOST: 'muted',
  WITHDRAWN: 'muted',
  TRIP_CANCELLED: 'danger',
} as const satisfies Record<BidOutcome, string>;

function MyBids() {
  const t = useTranslations('partner');
  const locale = useLocale();
  const errorText = useErrorText();
  const { data, error, loading } = useApi<TripDto[]>('/partner/bids', { interval: 15_000 });
  if (loading) return <ListSkeleton />;
  if (error) return <Alert variant="danger">{errorText(error)}</Alert>;
  if (!data?.length) return <EmptyState icon={<Gavel className="size-5" />} title={t('noBids')} />;
  return (
    <ul className="stagger flex flex-col gap-3">
      {data.map((trip) => {
        const bid = trip.myBid;
        if (!bid) return null;
        const outcome = bidOutcome(bid.status, trip.status);
        const Icon = vehicleIcons[trip.vehicleType];
        const row = (
          <Card className="p-4">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                <Icon className="size-5" />
              </span>
              <Badge variant={outcomeTone[outcome]}>{t(`bidOutcome.${outcome}`)}</Badge>
              <span className="ml-auto text-xs text-muted-foreground">
                {dateTime(bid.createdAt, locale)}
              </span>
            </div>
            <div className="mt-3 flex items-end gap-3">
              <RouteLine
                from={trip.pickupAddress}
                to={trip.dropAddress}
                className="min-w-0 flex-1"
              />
              <span className="flex shrink-0 items-center gap-1 text-base font-bold tabular-nums">
                {money(bid.amount, locale)}
                {outcome === 'WON' ? (
                  <ChevronRight className="size-4 text-muted-foreground" />
                ) : null}
              </span>
            </div>
          </Card>
        );
        return (
          <li key={bid.id}>
            {outcome === 'WON' ? <Link href={`/trips/${trip.id}`}>{row}</Link> : row}
          </li>
        );
      })}
    </ul>
  );
}

export default function TripsPage() {
  const t = useTranslations('partner');
  const [tab, setTab] = useState<'trips' | 'bids'>('trips');
  return (
    <PartnerShell title={t('history')}>
      <div className="flex flex-col gap-4">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'trips', label: t('tripsTab') },
            { value: 'bids', label: t('myBids') },
          ]}
        />
        {tab === 'trips' ? <History /> : <MyBids />}
      </div>
    </PartnerShell>
  );
}
