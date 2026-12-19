'use client';

import type { SharedTripDto } from '@rentbook/types';
import { Alert, Badge, Button, Card, LoadingBlock } from '@rentbook/ui';
import { dateTime, LiveMap, RatingBadge, useApi } from '@rentbook/ui/client';
import { MapPin, Navigation, ShieldCheck, UserRound } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { SiteHeaderClientless } from '@/components/simple-header';
import { vehicleIcons } from '@/components/vehicle-icons';
import { Link } from '@/i18n/navigation';

const LIVE = ['ACCEPTED', 'DRIVER_ARRIVING', 'IN_PROGRESS', 'WAITING'];

/** Public live view of a trip someone shared with family. No login, no phone numbers. */
function SharedTrip({ token }: { token: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const { data, error, loading } = useApi<SharedTripDto>(`/share/${token}`, { interval: 8000 });
  if (loading) return <LoadingBlock />;
  if (error || !data)
    return (
      <Alert variant="warning" title={t('share.notFound')}>
        <Link href="/" className="font-semibold underline">
          {t('share.bookYours')}
        </Link>
      </Alert>
    );
  const Icon = vehicleIcons[data.vehicleType];
  const live = LIVE.includes(data.status) && !data.ended;
  return (
    <div className="flex flex-col gap-4">
      <Card className="overflow-hidden">
        <div className="flex items-start gap-3 bg-gradient-to-br from-primary to-emerald-700 p-5 text-primary-foreground">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15">
            <Icon className="size-6" />
          </span>
          <div className="flex-1">
            <div className="text-xs opacity-80">{t('share.pageTitle', { code: data.code })}</div>
            <div className="text-xl font-bold">{t(`trip.status.${data.status}`)}</div>
            <div className="mt-1 text-sm opacity-90">
              {t('share.following', { name: data.customerName })}
            </div>
          </div>
        </div>
        {live ? (
          <LiveMap
            className="h-72 w-full sm:h-96"
            pickup={{ lat: data.pickupLat, lng: data.pickupLng }}
            drop={{ lat: data.dropLat, lng: data.dropLng }}
            driver={data.driverLocation}
            labels={{
              pickup: t('trip.pickupPin'),
              drop: t('trip.dropPin'),
              driver: t('trip.driverHere'),
            }}
          />
        ) : null}
        {data.driverLocation && live ? (
          <p className="px-4 py-2 text-xs text-muted-foreground">
            {t('share.updated', { time: dateTime(data.driverLocation.at, locale) })}
          </p>
        ) : null}
      </Card>

      {data.ended || data.status === 'COMPLETED' ? (
        <Alert variant="success">{t('share.ended')}</Alert>
      ) : null}

      {data.driverName ? (
        <Card className="flex items-center gap-3 p-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-secondary text-primary">
            <UserRound className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-muted-foreground">{t('share.driver')}</div>
            <div className="flex items-center gap-2 font-semibold">
              {data.driverName}
              <RatingBadge rating={data.driverRating} />
            </div>
            {data.vehicle ? (
              <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                <Badge>{data.vehicle.registrationNumber}</Badge>
                {[data.vehicle.brand, data.vehicle.model, data.vehicle.color]
                  .filter(Boolean)
                  .join(' ')}
              </div>
            ) : null}
          </div>
        </Card>
      ) : null}

      <Card className="p-4 text-sm">
        <div className="flex gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <div className="text-xs text-muted-foreground">{t('trip.from')}</div>
            {data.pickupAddress}
          </div>
        </div>
        <div className="ml-2 h-3 border-l-2 border-dotted border-border" />
        <div className="flex gap-2">
          <Navigation className="mt-0.5 size-4 shrink-0" />
          <div>
            <div className="text-xs text-muted-foreground">{t('trip.to')}</div>
            {data.dropAddress}
          </div>
        </div>
      </Card>

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5 text-primary" />
        {t('share.sharedFrom')}
      </p>
      <Button asChild size="lg" variant="outline">
        <Link href="/#book">{t('share.bookYours')}</Link>
      </Button>
    </div>
  );
}

export default function SharePage() {
  const { token } = useParams<{ token: string }>();
  return (
    <div className="min-h-dvh bg-muted/40 pb-16">
      <SiteHeaderClientless />
      <div className="mx-auto max-w-xl px-4 py-5">
        <SharedTrip token={token} />
      </div>
    </div>
  );
}
