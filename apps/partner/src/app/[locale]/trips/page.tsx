'use client';

import { bidOutcome, type BidOutcome, type TripDto } from '@rentbook/types';
import { Alert, Badge, Card, EmptyState, LoadingBlock, Segmented } from '@rentbook/ui';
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
  if (loading) return <LoadingBlock />;
  if (error) return <Alert variant="danger">{errorText(error)}</Alert>;
  if (!data?.length) return <EmptyState icon={<Route className="size-5" />} title={t('noTrips')} />;
  return (
    <ul className="flex flex-col gap-2">
      {data.map((trip) => {
        const Icon = vehicleIcons[trip.vehicleType];
        return (
          <li key={trip.id}>
            <Link href={`/trips/${trip.id}`}>
              <Card className="flex items-center gap-3 p-4 hover:shadow-md">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                  <Icon className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <TripStatusBadge status={trip.status} />
                    <span className="text-xs text-muted-foreground">
                      {dateTime(trip.acceptedAt ?? trip.createdAt, locale)}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-sm">
                    {trip.pickupAddress} → {trip.dropAddress}
                  </div>
                </div>
                <div className="text-right text-sm font-semibold tabular-nums">
                  {money((trip.finalFare ?? 0) + trip.waitingCharge, locale)}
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
  if (loading) return <LoadingBlock />;
  if (error) return <Alert variant="danger">{errorText(error)}</Alert>;
  if (!data?.length) return <EmptyState icon={<Gavel className="size-5" />} title={t('noBids')} />;
  return (
    <ul className="flex flex-col gap-2">
      {data.map((trip) => {
        const bid = trip.myBid;
        if (!bid) return null;
        const outcome = bidOutcome(bid.status, trip.status);
        const Icon = vehicleIcons[trip.vehicleType];
        const row = (
          <Card className="flex items-center gap-3 p-4">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
              <Icon className="size-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={outcomeTone[outcome]}>{t(`bidOutcome.${outcome}`)}</Badge>
                <span className="text-xs text-muted-foreground">
                  {dateTime(bid.createdAt, locale)}
                </span>
              </div>
              <div className="mt-1 truncate text-sm">
                {trip.pickupAddress} → {trip.dropAddress}
              </div>
            </div>
            <div className="text-right text-sm font-semibold tabular-nums">
              {money(bid.amount, locale)}
            </div>
            {outcome === 'WON' ? <ChevronRight className="size-4 text-muted-foreground" /> : null}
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
