'use client';

import { ACTIVE_TRIP_STATUSES, type TripDto } from '@rentbook/types';
import { Alert, LoadingBlock } from '@rentbook/ui';
import { useApi, useErrorText } from '@rentbook/ui/client';
import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useLiveLocation } from '@/components/live-location';
import { PartnerShell } from '@/components/partner-shell';
import { TripActions } from '@/components/trip-actions';
import { Link, useRouter } from '@/i18n/navigation';

function Detail({ id }: { id: string }) {
  const errorText = useErrorText();
  const router = useRouter();
  const { data, error, loading, setData } = useApi<TripDto>(`/partner/trips/${id}`, {
    interval: 10_000,
  });
  const active = !!data && ACTIVE_TRIP_STATUSES.includes(data.status);
  const gps = useLiveLocation(active, active);
  if (loading) return <LoadingBlock />;
  if (error || !data) return <Alert variant="danger">{errorText(error)}</Alert>;
  return (
    <TripActions
      trip={data}
      me={gps.position}
      onChange={(trip) => (trip ? setData(trip) : router.replace('/'))}
    />
  );
}

export default function TripPage() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations('partner');
  return (
    <PartnerShell title={t('trips')}>
      <div className="mx-auto max-w-xl">
        <Link
          href="/trips"
          className="mb-3 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-muted-foreground"
        >
          <ArrowLeft className="size-4" />
          {t('history')}
        </Link>
        <Detail id={id} />
      </div>
    </PartnerShell>
  );
}
