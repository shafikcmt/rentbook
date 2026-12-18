'use client';

import type { BidDto, TripDto } from '@rentbook/types';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingBlock,
  Sheet,
  Textarea,
} from '@rentbook/ui';
import {
  api,
  dateTime,
  localPhone,
  money,
  number,
  useAction,
  useApi,
  useErrorText,
} from '@rentbook/ui/client';
import {
  ArrowLeft,
  Check,
  Gavel,
  MapPin,
  Navigation,
  Phone,
  Receipt,
  UserRound,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { RequireLogin } from '@/components/require-login';
import { SiteHeaderClientless } from '@/components/simple-header';
import { vehicleIcons } from '@/components/vehicle-icons';
import { Link } from '@/i18n/navigation';
import { track } from '@/lib/tracking';

const FINAL = ['COMPLETED', 'CANCELLED'];

function Timeline({ trip }: { trip: TripDto }) {
  const t = useTranslations('trip.timeline');
  const locale = useLocale();
  const steps = [
    { key: 'booked', at: trip.createdAt },
    { key: 'assigned', at: trip.acceptedAt },
    { key: 'started', at: trip.startedAt },
    { key: 'completed', at: trip.completedAt },
  ] as const;
  return (
    <ol className="grid grid-cols-4 gap-1">
      {steps.map((s, i) => {
        const done = !!s.at;
        return (
          <li key={s.key} className="flex flex-col items-center text-center">
            <div className="flex w-full items-center">
              <div
                className={`h-0.5 flex-1 ${i === 0 ? 'opacity-0' : done ? 'bg-primary' : 'bg-border'}`}
              />
              <span
                className={`grid size-7 place-items-center rounded-full text-xs font-bold ${done ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}
              >
                {done ? <Check className="size-4" /> : i + 1}
              </span>
              <div
                className={`h-0.5 flex-1 ${i === steps.length - 1 ? 'opacity-0' : steps[i + 1]?.at ? 'bg-primary' : 'bg-border'}`}
              />
            </div>
            <span className="mt-1.5 text-[11px] font-medium leading-tight">{t(s.key)}</span>
            {s.at ? (
              <span className="text-[10px] text-muted-foreground">{dateTime(s.at, locale)}</span>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

function BidCard({ bid, onAccept, busy }: { bid: BidDto; onAccept: () => void; busy: boolean }) {
  const t = useTranslations('trip');
  const locale = useLocale();
  return (
    <Card className="flex items-center gap-3 p-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-secondary text-primary">
        <UserRound className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{bid.bidder.name}</div>
        <div className="text-xs text-muted-foreground">
          {[bid.vehicle.brand, bid.vehicle.model, bid.vehicle.color].filter(Boolean).join(' ')}
        </div>
        <div className="mt-0.5 text-xs text-muted-foreground">
          {bid.bidder.completedTrips
            ? t('completedTrips', { count: number(bid.bidder.completedTrips, locale) })
            : t('newDriver')}
        </div>
        {bid.message ? <div className="mt-1 text-xs italic">“{bid.message}”</div> : null}
      </div>
      <div className="flex flex-col items-end gap-2">
        <div className="text-lg font-bold tabular-nums">{money(bid.amount, locale)}</div>
        <Button size="sm" onClick={onAccept} disabled={busy}>
          {t('acceptBid')}
        </Button>
      </div>
    </Card>
  );
}

function TripDetail({ id }: { id: string }) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const [polling, setPolling] = useState(true);
  const {
    data: trip,
    error,
    loading,
    reload,
    setData,
  } = useApi<TripDto>(`/trips/${id}`, {
    interval: polling ? 5000 : undefined,
  });
  const action = useAction();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');

  const isFinal = trip ? FINAL.includes(trip.status) : false;
  if (isFinal && polling) setPolling(false);

  // Conversion: completed trip = purchase (once per trip, same event ID as the server).
  useEffect(() => {
    if (trip?.status !== 'COMPLETED') return;
    const key = `rb.purchase.${trip.id}`;
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
    const total = (trip.finalFare ?? 0) + trip.waitingCharge;
    track(
      'purchase',
      { value: total - Math.min(trip.discount, total), vehicle_type: trip.vehicleType },
      `purchase-${trip.id}`,
    );
  }, [trip]);

  if (loading) return <LoadingBlock />;
  if (error || !trip) return <Alert variant="danger">{errorText(error)}</Alert>;

  const Icon = vehicleIcons[trip.vehicleType];
  const pendingBids = (trip.bids ?? []).filter((b) => b.status === 'PENDING');
  const canCancel = ['REQUESTED', 'BIDDING', 'ACCEPTED', 'DRIVER_ARRIVING'].includes(trip.status);
  const total = (trip.finalFare ?? 0) + trip.waitingCharge;
  const discount = Math.min(trip.discount, total);

  const acceptBid = async (bidId: string) => {
    const updated = await action.run(() =>
      api<TripDto>(`/trips/${id}/bids/${bidId}/accept`, { body: {} }),
    );
    if (updated) await reload();
  };
  const cancel = async () => {
    const updated = await action.run(() =>
      api<TripDto>(`/trips/${id}/cancel`, { body: { reason: reason || undefined } }),
    );
    if (updated) {
      setData(updated);
      setCancelOpen(false);
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Card className="overflow-hidden">
        <div className="flex items-start gap-3 bg-gradient-to-br from-primary to-emerald-700 p-5 text-primary-foreground">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15">
            <Icon className="size-6" />
          </span>
          <div className="flex-1">
            <div className="text-xs opacity-80">{t('trip.code', { code: trip.code })}</div>
            <div className="text-xl font-bold">{t(`trip.status.${trip.status}`)}</div>
            <div className="mt-1 text-sm opacity-90">{t(`trip.statusHint.${trip.status}`)}</div>
          </div>
        </div>
        {trip.status !== 'CANCELLED' ? (
          <div className="p-4">
            <Timeline trip={trip} />
          </div>
        ) : null}
      </Card>

      {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}

      {trip.status === 'BIDDING' ? (
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-semibold">
              <Gavel className="size-4 text-primary" />
              {t('trip.bids')}
            </h2>
            <span className="text-xs text-muted-foreground">
              {t('trip.bidRange')}: {money(trip.minBid, locale)} – {money(trip.maxBid, locale)}
            </span>
          </div>
          {pendingBids.length ? (
            <div className="flex flex-col gap-2">
              {pendingBids.map((bid) => (
                <BidCard
                  key={bid.id}
                  bid={bid}
                  busy={action.busy}
                  onAccept={() => void acceptBid(bid.id)}
                />
              ))}
            </div>
          ) : (
            <EmptyState icon={<Gavel className="size-5" />} title={t('trip.noBids')} />
          )}
        </section>
      ) : null}

      {trip.driver ? (
        <Card className="flex items-center gap-3 p-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-secondary text-primary">
            <UserRound className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-muted-foreground">{t('trip.driver')}</div>
            <div className="font-semibold">{trip.driver.name}</div>
            {trip.vehicle ? (
              <div className="text-xs text-muted-foreground">
                {trip.vehicle.registrationNumber} ·{' '}
                {[trip.vehicle.brand, trip.vehicle.model, trip.vehicle.color]
                  .filter(Boolean)
                  .join(' ')}
              </div>
            ) : null}
          </div>
          {!isFinal ? (
            <Button asChild size="lg">
              <a href={`tel:${localPhone(trip.driver.phone)}`}>
                <Phone />
                <span className="hidden sm:inline">{t('trip.callDriver')}</span>
              </a>
            </Button>
          ) : null}
        </Card>
      ) : null}

      <Card className="p-4 text-sm">
        <div className="flex gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
          <div>
            <div className="text-xs text-muted-foreground">{t('trip.from')}</div>
            {trip.pickupAddress}
          </div>
        </div>
        <div className="ml-2 h-3 border-l-2 border-dotted border-border" />
        <div className="flex gap-2">
          <Navigation className="mt-0.5 size-4 shrink-0" />
          <div>
            <div className="text-xs text-muted-foreground">{t('trip.to')}</div>
            {trip.dropAddress}
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Badge variant="muted">{t(`vehicles.${trip.vehicleType}`)}</Badge>
          <Badge variant="muted">
            {trip.type === 'ROUND_TRIP' ? t('trip.roundTrip') : t('trip.oneWay')}
          </Badge>
          {trip.distanceKm ? (
            <Badge variant="muted">
              {number(trip.distanceKm, locale)} {t('common.km')}
            </Badge>
          ) : null}
          {trip.scheduledAt ? (
            <Badge>{t('trip.scheduledFor', { time: dateTime(trip.scheduledAt, locale) })}</Badge>
          ) : null}
        </div>
        {trip.note ? <p className="mt-3 rounded-xl bg-muted p-3 text-xs">{trip.note}</p> : null}
      </Card>

      <Card className="p-4 text-sm">
        <h2 className="mb-3 flex items-center gap-2 font-semibold">
          <Receipt className="size-4 text-primary" />
          {trip.status === 'COMPLETED' ? t('trip.receipt') : t('trip.estimated')}
        </h2>
        <dl className="space-y-2">
          <div className="flex justify-between">
            <dt className="text-muted-foreground">{t('trip.fare')}</dt>
            <dd className="font-medium tabular-nums">
              {(trip.finalFare ?? trip.pricingMode === 'FIXED')
                ? money(trip.finalFare ?? trip.estimatedFare, locale)
                : `${money(trip.minBid, locale)} – ${money(trip.maxBid, locale)}`}
            </dd>
          </div>
          {trip.waitingCharge ? (
            <div className="flex justify-between">
              <dt className="text-muted-foreground">
                {t('trip.waitingCharge')} ({number(trip.waitedMinutes, locale)}{' '}
                {t('common.minutes')})
              </dt>
              <dd className="font-medium tabular-nums">{money(trip.waitingCharge, locale)}</dd>
            </div>
          ) : null}
          {trip.discount ? (
            <div className="flex justify-between text-emerald-700">
              <dt>{t('trip.discount')}</dt>
              <dd className="font-medium tabular-nums">
                −{money(trip.status === 'COMPLETED' ? discount : trip.discount, locale)}
              </dd>
            </div>
          ) : null}
          {trip.status === 'COMPLETED' ? (
            <div className="flex justify-between border-t border-border pt-2 text-base font-bold">
              <dt>{t('trip.total')}</dt>
              <dd className="tabular-nums">{money(total - discount, locale)}</dd>
            </div>
          ) : null}
        </dl>
        <p className="mt-3 text-xs text-muted-foreground">{t('trip.paidCash')}</p>
      </Card>

      {canCancel ? (
        <Button variant="outline" className="text-destructive" onClick={() => setCancelOpen(true)}>
          {t('trip.cancelTrip')}
        </Button>
      ) : null}
      {isFinal ? (
        <Button asChild size="lg">
          <Link href="/#book">{t('trip.bookAnother')}</Link>
        </Button>
      ) : null}

      <Sheet open={cancelOpen} onClose={() => setCancelOpen(false)} title={t('trip.cancelConfirm')}>
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t('trip.cancelReason')}
          maxLength={200}
        />
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={() => setCancelOpen(false)}>
            {t('common.no')}
          </Button>
          <Button variant="destructive" disabled={action.busy} onClick={() => void cancel()}>
            {t('trip.cancelTrip')}
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

export default function TripPage() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations('trip');
  return (
    <div className="min-h-dvh bg-muted/40 pb-24">
      <SiteHeaderClientless />
      <RequireLogin>
        <div className="mx-auto max-w-xl px-4 py-5">
          <Link
            href="/trips"
            className="mb-3 inline-flex min-h-9 items-center gap-1.5 text-sm font-medium text-muted-foreground"
          >
            <ArrowLeft className="size-4" />
            {t('myTrips')}
          </Link>
          <TripDetail id={id} />
        </div>
      </RequireLogin>
    </div>
  );
}
