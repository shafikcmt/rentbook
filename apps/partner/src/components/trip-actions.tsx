'use client';

import {
  ACTIVE_TRIP_STATUSES,
  driverProgress,
  travelTimeText,
  type TripDto,
  type TripStatus,
} from '@rentbook/types';
import { Alert, Badge, Button, Card, Field, Input, Sheet } from '@rentbook/ui';
import {
  api,
  dateTime,
  LiveMap,
  localPhone,
  money,
  number,
  RatingBadge,
  SosButton,
  StarInput,
  TripChatButton,
  TripStatusBadge,
  useAction,
  useErrorText,
  type MapPoint,
} from '@rentbook/ui/client';
import {
  ArrowRight,
  Banknote,
  Clock,
  MapPin,
  Navigation,
  Phone,
  Smartphone,
  Undo2,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { vehicleIcons } from './vehicle-icons';

const mapLink = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

/** The driver's current trip with one big "next step" button. */
export function TripActions({
  trip,
  me,
  onChange,
}: {
  trip: TripDto;
  /** My position right now, from this device */
  me?: MapPoint | null;
  onChange: (trip: TripDto | null) => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const action = useAction();
  const [completeOpen, setCompleteOpen] = useState(false);
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [waited, setWaited] = useState(String(trip.waitHours ? trip.waitHours * 60 : 0));
  const [cashOpen, setCashOpen] = useState(false);
  const [stars, setStars] = useState(0);
  const [rated, setRated] = useState(false);
  const here = me ?? trip.driverLocation ?? null;
  const started = trip.status === 'IN_PROGRESS' || trip.status === 'WAITING';
  const away = driverProgress({ ...trip, driverLocation: here });
  const Icon = vehicleIcons[trip.vehicleType];
  const isRound = trip.type === 'ROUND_TRIP';

  const move = async (status: TripStatus, waitedMinutes?: number) => {
    const updated = await action.run(() =>
      api<TripDto>(`/partner/trips/${trip.id}/status`, { body: { status, waitedMinutes } }),
    );
    if (updated) {
      setCompleteOpen(false);
      onChange(updated);
    }
  };

  const release = async () => {
    const ok = await action.run(() => api(`/partner/trips/${trip.id}/release`, { body: {} }));
    if (ok) {
      setReleaseOpen(false);
      onChange(null);
    }
  };

  const cashReceived = async () => {
    const updated = await action.run(() =>
      api<TripDto>(`/partner/trips/${trip.id}/cash-received`, { body: {} }),
    );
    if (updated) {
      setCashOpen(false);
      onChange(updated);
    }
  };

  const rate = async (value: number) => {
    setStars(value);
    const ok = await action.run(() =>
      api(`/partner/trips/${trip.id}/rate`, { body: { stars: value } }),
    );
    if (ok) setRated(true);
  };

  let next: { label: string; run: () => void } | null = null;
  if (trip.status === 'ACCEPTED')
    next = { label: t('partner.steps.DRIVER_ARRIVING'), run: () => void move('DRIVER_ARRIVING') };
  else if (trip.status === 'DRIVER_ARRIVING')
    next = { label: t('partner.steps.IN_PROGRESS'), run: () => void move('IN_PROGRESS') };
  else if (trip.status === 'IN_PROGRESS' || trip.status === 'WAITING')
    next = {
      label: t('partner.steps.COMPLETED'),
      run: () => (isRound ? setCompleteOpen(true) : void move('COMPLETED')),
    };

  const total = (trip.finalFare ?? 0) + trip.waitingCharge;
  const collect = total - Math.min(trip.discount, total);
  const nav =
    trip.status === 'IN_PROGRESS' || trip.status === 'WAITING'
      ? { lat: trip.dropLat, lng: trip.dropLng }
      : { lat: trip.pickupLat, lng: trip.pickupLng };

  return (
    <Card className="overflow-clip">
      <div className="flex items-center gap-3 border-b border-border p-4">
        <span className="grid size-11 place-items-center rounded-xl bg-secondary text-primary">
          <Icon className="size-5" />
        </span>
        <div className="flex-1">
          <div className="text-xs text-muted-foreground">{trip.code}</div>
          <TripStatusBadge status={trip.status} />
        </div>
        <div className="text-right">
          <div className="text-xl font-bold tabular-nums">{money(trip.finalFare, locale)}</div>
          {isRound ? (
            <div className="text-xs text-muted-foreground">{t('trip.roundTrip')}</div>
          ) : null}
        </div>
      </div>

      {ACTIVE_TRIP_STATUSES.includes(trip.status) ? (
        <div className="border-b border-border">
          <LiveMap
            key={`${trip.id}:${started}`}
            className="h-64 w-full"
            pickup={{ lat: trip.pickupLat, lng: trip.pickupLng }}
            drop={{ lat: trip.dropLat, lng: trip.dropLng }}
            driver={here}
            toDrop={started}
            labels={{
              pickup: started ? t('trip.pickupPin') : t('trip.customerHere'),
              drop: t('trip.dropPin'),
              driver: t('trip.youHere'),
            }}
          />
          <p className="px-4 py-3 text-sm font-semibold">
            {away
              ? t(away.to === 'pickup' ? 'trip.awayPickup' : 'trip.awayDrop', {
                  km: number(away.km, locale),
                  time: travelTimeText(
                    away.minutes,
                    { hours: t('common.hours'), minutes: t('common.minutes') },
                    (n) => number(n, locale),
                  ),
                })
              : t('trip.turnOnGps')}
          </p>
        </div>
      ) : null}

      <div className="space-y-2 p-4 text-sm">
        <div className="flex gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>{trip.pickupAddress}</span>
        </div>
        <div className="flex gap-2">
          <Navigation className="mt-0.5 size-4 shrink-0" />
          <span>{trip.dropAddress}</span>
        </div>
        <div className="flex flex-wrap gap-2 pt-1">
          {trip.distanceKm ? (
            <Badge variant="muted">
              {number(trip.distanceKm, locale)} {t('common.km')}
            </Badge>
          ) : null}
          {trip.scheduledAt ? (
            <Badge>{t('trip.scheduledFor', { time: dateTime(trip.scheduledAt, locale) })}</Badge>
          ) : null}
          {trip.waitHours ? (
            <Badge variant="muted">
              {t('booking.waitHours')}: {number(trip.waitHours, locale)} {t('common.hours')}
            </Badge>
          ) : null}
        </div>
        {trip.note ? <p className="rounded-xl bg-muted p-3 text-xs">{trip.note}</p> : null}
        {trip.customer ? (
          <div className="pt-1 text-xs text-muted-foreground">
            {t('trip.customer')}:{' '}
            <span className="font-medium text-foreground">
              {trip.customer.name || localPhone(trip.customer.phone)}
            </span>{' '}
            <RatingBadge rating={trip.customer.rating} count={trip.customer.ratingCount} />
          </div>
        ) : null}
      </div>

      {trip.status === 'COMPLETED' && trip.paymentMethod === 'ONLINE' ? (
        trip.paymentStatus === 'PAID' ? (
          <div className="mx-4 mb-4 flex items-center gap-2 rounded-2xl bg-emerald-500/10 p-4 font-semibold text-emerald-800">
            <Smartphone className="size-5" />
            {t('partner.paidOnlineDone', { amount: money(total - trip.commission, locale) })}
          </div>
        ) : (
          <div className="mx-4 mb-4 flex flex-col gap-3 rounded-2xl bg-amber-500/10 p-4 text-amber-900">
            <div className="flex items-center gap-2 font-semibold">
              <Clock className="size-5" />
              {t('partner.waitingPayment')} · {money(collect, locale)}
            </div>
            <p className="text-sm">{t('partner.customerPaysOnline')}</p>
            <Button variant="outline" onClick={() => setCashOpen(true)}>
              <Banknote />
              {t('partner.cashInstead')}
            </Button>
          </div>
        )
      ) : trip.status === 'COMPLETED' ? (
        <div className="mx-4 mb-4 flex items-center gap-2 rounded-2xl bg-emerald-500/10 p-4 font-semibold text-emerald-800">
          <Banknote className="size-5" />
          {t('partner.collectCash', { amount: money(collect, locale) })}
        </div>
      ) : trip.paymentMethod === 'ONLINE' ? (
        <p className="mx-4 mb-3 flex items-center gap-2 text-xs text-muted-foreground">
          <Smartphone className="size-4" />
          {t('partner.customerPaysOnline')}
        </p>
      ) : null}

      {trip.status === 'COMPLETED' && !trip.myRating && !rated ? (
        <div className="mx-4 mb-4 rounded-2xl border border-border p-3 text-center">
          <div className="mb-1 text-sm font-medium">{t('partner.rateCustomer')}</div>
          <StarInput
            value={stars}
            onChange={(n) => void rate(n)}
            label={(n) => t('trip.stars', { count: n })}
          />
        </div>
      ) : null}
      {rated ? (
        <p className="mx-4 mb-4 text-center text-sm text-emerald-700">{t('trip.ratingThanks')}</p>
      ) : null}

      {action.error ? (
        <div className="px-4 pb-3">
          <Alert variant="danger">{errorText(action.error)}</Alert>
        </div>
      ) : null}

      {!['COMPLETED', 'CANCELLED'].includes(trip.status) ? (
        <div className="grid gap-2 border-t border-border p-4">
          <div className="grid grid-cols-2 gap-2">
            {trip.customer?.phone ? (
              <Button asChild variant="secondary" size="lg">
                <a href={`tel:${localPhone(trip.customer.phone)}`}>
                  <Phone />
                  {t('partner.callCustomer')}
                </a>
              </Button>
            ) : null}
            <Button asChild variant="outline" size="lg">
              <a href={mapLink(nav.lat, nav.lng)} target="_blank" rel="noopener noreferrer">
                <Navigation />
                {t('partner.openMap')}
              </a>
            </Button>
          </div>
          {trip.customer && trip.status !== 'REQUESTED' && trip.status !== 'BIDDING' ? (
            <div className="grid grid-cols-2 gap-2">
              <TripChatButton
                tripId={trip.id}
                role="driver"
                otherName={trip.customer.name || localPhone(trip.customer.phone)}
                unread={trip.unreadMessages}
              />
              <SosButton tripId={trip.id} />
            </div>
          ) : null}
          {isRound && trip.status === 'IN_PROGRESS' ? (
            <Button
              variant="outline"
              size="lg"
              disabled={action.busy}
              onClick={() => void move('WAITING')}
            >
              {t('partner.steps.WAITING')}
            </Button>
          ) : null}
          {isRound && trip.status === 'WAITING' ? (
            <Button
              variant="outline"
              size="lg"
              disabled={action.busy}
              onClick={() => void move('IN_PROGRESS')}
            >
              {t('partner.steps.RESUME')}
            </Button>
          ) : null}
        </div>
      ) : null}
      {next ? (
        // Always in reach: follows the thumb above the tabs until the card ends.
        <div className="bg-card px-4 pb-4 max-md:sticky max-md:bottom-16 max-md:z-10 max-md:pt-2">
          <Button
            size="lg"
            className="h-14 w-full text-base"
            disabled={action.busy}
            onClick={next.run}
          >
            {next.label}
            <ArrowRight />
          </Button>
        </div>
      ) : null}
      {trip.status === 'ACCEPTED' || trip.status === 'DRIVER_ARRIVING' ? (
        <button
          type="button"
          onClick={() => setReleaseOpen(true)}
          className="mx-auto mb-3 flex min-h-10 items-center gap-1.5 text-sm text-muted-foreground"
        >
          <Undo2 className="size-4" />
          {t('partner.release')}
        </button>
      ) : null}

      <Sheet
        open={completeOpen}
        onClose={() => setCompleteOpen(false)}
        title={t('partner.steps.COMPLETED')}
      >
        <Field label={t('partner.waitedMinutes')}>
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            max={4320}
            value={waited}
            onChange={(e) => setWaited(e.target.value)}
          />
        </Field>
        <Button
          size="lg"
          className="mt-4 w-full"
          disabled={action.busy}
          onClick={() => void move('COMPLETED', Math.max(0, Number(waited) || 0))}
        >
          {t('partner.steps.COMPLETED')}
        </Button>
      </Sheet>

      <Sheet open={cashOpen} onClose={() => setCashOpen(false)} title={t('partner.cashInstead')}>
        <p className="text-sm">
          {t('partner.cashInsteadConfirm', { amount: money(collect, locale) })}
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => setCashOpen(false)}>
            {t('common.no')}
          </Button>
          <Button disabled={action.busy} onClick={() => void cashReceived()}>
            {t('common.yes')}
          </Button>
        </div>
      </Sheet>

      <Sheet
        open={releaseOpen}
        onClose={() => setReleaseOpen(false)}
        title={t('partner.releaseConfirm')}
      >
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => setReleaseOpen(false)}>
            {t('common.no')}
          </Button>
          <Button variant="destructive" disabled={action.busy} onClick={() => void release()}>
            {t('common.yes')}
          </Button>
        </div>
      </Sheet>
    </Card>
  );
}
