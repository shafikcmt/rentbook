'use client';

import {
  driverProgress,
  priceFairness,
  travelTimeText,
  type BidDto,
  type PaymentGateway,
  type TripDto,
} from '@rentbook/types';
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
  LiveMap,
  localPhone,
  money,
  number,
  PayMethodPicker,
  RatingBadge,
  ShareTripButton,
  SosButton,
  StarInput,
  TripChatButton,
  gatewayColor,
  Hotline,
  useAction,
  useApi,
  useErrorText,
} from '@rentbook/ui/client';
import type { OnlinePaymentStart } from '@rentbook/types';
import {
  ArrowLeft,
  Building2,
  Check,
  FileText,
  Gavel,
  LifeBuoy,
  MapPin,
  Star,
  Navigation,
  Phone,
  Receipt,
  UserRound,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useParams, useSearchParams } from 'next/navigation';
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

const fairnessStyle = {
  low: 'bg-emerald-500/10 text-emerald-800',
  fair: 'bg-secondary text-secondary-foreground',
  high: 'bg-amber-500/15 text-amber-900',
} as const;

function BidCard({
  bid,
  onAccept,
  busy,
  typical,
}: {
  bid: BidDto;
  onAccept: () => void;
  busy: boolean;
  typical?: number | null;
}) {
  const t = useTranslations('trip');
  const tf = useTranslations('fair');
  const locale = useLocale();
  const fairness = typical ? priceFairness(bid.amount, typical) : null;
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
        <RatingBadge rating={bid.bidder.rating} count={bid.bidder.ratingCount} />
        <div className="mt-0.5 text-xs text-muted-foreground">
          {bid.bidder.completedTrips
            ? t('completedTrips', { count: number(bid.bidder.completedTrips, locale) })
            : t('newDriver')}
        </div>
        {bid.message ? <div className="mt-1 text-xs italic">“{bid.message}”</div> : null}
      </div>
      <div className="flex flex-col items-end gap-2">
        <div className="text-lg font-bold tabular-nums">{money(bid.amount, locale)}</div>
        {fairness ? (
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${fairnessStyle[fairness]}`}
          >
            {tf(fairness)}
          </span>
        ) : null}
        <Button size="sm" onClick={onAccept} disabled={busy}>
          {t('acceptBid')}
        </Button>
      </div>
    </Card>
  );
}

function RateDriver({ trip, onDone }: { trip: TripDto; onDone: () => void }) {
  const t = useTranslations('trip');
  const errorText = useErrorText();
  const action = useAction();
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  if (trip.myRating) {
    return (
      <Card className="flex items-center justify-between gap-3 p-4 text-sm">
        <span className="text-muted-foreground">{t('yourRating')}</span>
        <span className="flex items-center gap-0.5">
          {[1, 2, 3, 4, 5].map((n) => (
            <Star
              key={n}
              className={`size-4 ${n <= trip.myRating!.stars ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30'}`}
            />
          ))}
        </span>
      </Card>
    );
  }
  const submit = async () => {
    const ok = await action.run(() =>
      api(`/trips/${trip.id}/rate`, { body: { stars, comment: comment.trim() || undefined } }),
    );
    if (ok) onDone();
  };
  return (
    <Card className="flex flex-col gap-3 p-4 text-center">
      <div>
        <h2 className="font-semibold">{t('rateTitle')}</h2>
        <p className="text-xs text-muted-foreground">{t('rateHint')}</p>
      </div>
      <StarInput value={stars} onChange={setStars} label={(n) => t('stars', { count: n })} />
      {stars ? (
        <>
          <Textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={t('ratingComment')}
            maxLength={300}
            rows={2}
          />
          {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
          <Button disabled={action.busy} onClick={() => void submit()}>
            {t('submitRating')}
          </Button>
        </>
      ) : null}
    </Card>
  );
}

function PayOnline({ trip }: { trip: TripDto }) {
  const t = useTranslations('trip');
  const tp = useTranslations('pay');
  const locale = useLocale();
  const errorText = useErrorText();
  const action = useAction();
  const [method, setMethod] = useState<PaymentGateway>('bkash');
  const pay = async () => {
    const res = await action.run(() =>
      api<OnlinePaymentStart>(`/trips/${trip.id}/pay`, { body: { returnTo: 'web', method } }),
    );
    if (res) window.location.assign(res.url);
  };
  return (
    <Card className="flex flex-col gap-3 border-primary/40 p-4">
      <div>
        <div className="font-semibold">{t('payTitle')}</div>
        <div className="text-sm text-muted-foreground">
          {t('amountDue')}: <b className="text-foreground">{money(trip.amountDue, locale)}</b>
        </div>
      </div>
      <PayMethodPicker value={method} onChange={setMethod} />
      {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
      <Button
        size="lg"
        disabled={action.busy}
        onClick={() => void pay()}
        className="text-white hover:opacity-90"
        style={{ backgroundColor: gatewayColor[method] }}
      >
        {tp('payWith', { amount: money(trip.amountDue, locale), method: tp(method) })}
      </Button>
    </Card>
  );
}

function TripMap({ trip }: { trip: TripDto }) {
  const t = useTranslations('trip');
  const locale = useLocale();
  const tc = useTranslations('common');
  const loc = trip.driverLocation;
  const away = driverProgress(trip);
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 text-sm">
        <span className="flex items-center gap-2 font-semibold">
          <span className="relative flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
            <span className="relative inline-flex size-2.5 rounded-full bg-primary" />
          </span>
          {t('liveMap')}
        </span>
        {loc ? (
          <span className="text-xs text-muted-foreground">
            {t('updatedAgo', { time: dateTime(loc.at, locale) })}
          </span>
        ) : null}
      </div>
      <LiveMap
        className="h-64 w-full sm:h-80"
        pickup={{ lat: trip.pickupLat, lng: trip.pickupLng }}
        drop={{ lat: trip.dropLat, lng: trip.dropLng }}
        driver={loc}
        toDrop={away?.to === 'drop'}
        labels={{ pickup: t('pickupPin'), drop: t('dropPin'), driver: t('driverHere') }}
      />
      {away ? (
        <p className="px-4 py-3 font-semibold">
          {t(away.to === 'pickup' ? 'awayPickup' : 'awayDrop', {
            km: number(away.km, locale),
            time: travelTimeText(
              away.minutes,
              { hours: tc('hours'), minutes: tc('minutes') },
              (n) => number(n, locale),
            ),
          })}
        </p>
      ) : null}
      {!loc ? <p className="px-4 py-3 text-xs text-muted-foreground">{t('noLocation')}</p> : null}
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
  const paymentResult = useSearchParams().get('payment');
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');

  // Keep polling until the trip is over and paid (driver location, bids, payment).
  const isFinal = trip ? FINAL.includes(trip.status) : false;
  const settled = isFinal && !trip?.amountDue;
  if (settled && polling) setPolling(false);

  // Conversion: completed trip = purchase (once per trip, same event ID as the server).
  useEffect(() => {
    if (trip?.status !== 'COMPLETED' || trip.paymentStatus !== 'PAID') return;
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
  const isActive = ['ACCEPTED', 'DRIVER_ARRIVING', 'IN_PROGRESS', 'WAITING'].includes(trip.status);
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
    <div className="stagger flex flex-col gap-4">
      <Card className="overflow-hidden">
        <div className="flex items-start gap-3 bg-gradient-to-br from-primary to-emerald-700 p-5 text-primary-foreground">
          <span className="relative grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15">
            {isFinal ? null : (
              <span className="absolute inset-0 animate-pulse rounded-2xl bg-white/20" />
            )}
            <Icon className="relative size-6" />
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

      {paymentResult === 'success' ||
      paymentResult === 'cancelled' ||
      paymentResult === 'failed' ? (
        <Alert variant={paymentResult === 'success' ? 'success' : 'warning'}>
          {t(`trip.payment.${paymentResult}`)}
        </Alert>
      ) : null}

      {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}

      {trip.amountDue ? <PayOnline trip={trip} /> : null}

      {['ACCEPTED', 'DRIVER_ARRIVING', 'IN_PROGRESS', 'WAITING'].includes(trip.status) ? (
        <TripMap trip={trip} />
      ) : null}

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
          {trip.typicalFare ? (
            <p className="mb-2 rounded-xl bg-secondary px-3 py-2 text-xs text-secondary-foreground">
              {t('fair.typical', { amount: money(trip.typicalFare, locale) })}
            </p>
          ) : null}
          {pendingBids.length ? (
            <div className="stagger flex flex-col gap-2">
              {pendingBids.map((bid) => (
                <BidCard
                  key={bid.id}
                  bid={bid}
                  typical={trip.typicalFare}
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
        <Card className="flex flex-wrap items-center gap-3 p-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-full bg-secondary text-primary">
            <UserRound className="size-6" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-xs text-muted-foreground">{t('trip.driver')}</div>
            <div className="flex items-center gap-2 font-semibold">
              {trip.driver.name}
              <RatingBadge rating={trip.driver.rating} count={trip.driver.ratingCount} />
            </div>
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
            <div className="grid w-full grid-cols-[auto_1fr] gap-2 sm:flex sm:w-auto">
              <TripChatButton
                tripId={trip.id}
                role="customer"
                otherName={trip.driver.name}
                unread={trip.unreadMessages}
                onClosed={() => void reload()}
              />
              <Button asChild size="lg">
                <a href={`tel:${localPhone(trip.driver.phone)}`} aria-label={t('trip.callDriver')}>
                  <Phone />
                  {t('trip.callDriver')}
                </a>
              </Button>
            </div>
          ) : null}
        </Card>
      ) : null}

      {isActive ? (
        <div className="grid grid-cols-2 gap-2">
          <ShareTripButton tripId={trip.id} shared={trip.shared} onChange={() => void reload()} />
          <SosButton tripId={trip.id} />
        </div>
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
          {trip.businessName ? (
            <Badge variant="muted">
              <Building2 className="mr-1 size-3" />
              {trip.businessName}
            </Badge>
          ) : null}
        </div>
        {trip.note ? <p className="mt-3 rounded-xl bg-muted p-3 text-xs">{trip.note}</p> : null}
      </Card>

      <Hotline audience="customer" />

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
        <p className="mt-3 text-xs text-muted-foreground">
          {trip.paymentMethod === 'INVOICE'
            ? t('pay.billedMonthly')
            : trip.paymentMethod === 'ONLINE'
              ? trip.paymentStatus === 'PAID'
                ? t('trip.paidOnline')
                : t('trip.payAfterTrip')
              : trip.status === 'COMPLETED'
                ? t('trip.paidCash')
                : t('booking.payCash')}
        </p>
      </Card>

      {trip.status === 'COMPLETED' ? (
        <Button asChild variant="outline">
          <Link href={`/trips/${trip.id}/receipt`}>
            <FileText />
            {t('receipt.open')}
          </Link>
        </Button>
      ) : null}

      {trip.status === 'COMPLETED' && trip.driver ? (
        <RateDriver trip={trip} onDone={() => void reload()} />
      ) : null}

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
      <Link
        href={`/support?trip=${trip.id}`}
        className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-medium text-muted-foreground"
      >
        <LifeBuoy className="size-4" />
        {t('trip.needHelp')}
      </Link>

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
