'use client';

import {
  describePoint,
  movePin,
  VehicleType,
  type MeDto,
  type NearbyDto,
  type NearbyVehicleDto,
  type QuoteDto,
  type TripDto,
  type TripType,
} from '@rentbook/types';
import { Alert, Button, cn, Segmented, Textarea } from '@rentbook/ui';
import {
  api,
  LoginForm,
  money,
  number,
  PinMap,
  useAction,
  useApi,
  useAuth,
  useErrorText,
} from '@rentbook/ui/client';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Building2,
  CalendarClock,
  Gavel,
  Gift,
  MapPin,
  Navigation,
  ShieldCheck,
  Timer,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { attribution, clientContext, newEventId, savedReferral, track } from '@/lib/tracking';
import { vehicleIcons } from '../vehicle-icons';
import { NearbyVehicles, PickedVehicleNote } from './nearby-vehicles';
import { PlaceInput, type PickedPlace } from './place-input';

const WAIT_OPTIONS = [0, 1, 2, 3, 4, 6, 8, 12];

function localDateTimeValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * The whole booking in one card: route → fare → verify phone → booked.
 * Used on the home page and every landing page (ads land here).
 */
export function BookingFlow({
  defaultVehicle = 'CAR',
  defaultPickup,
  source,
  className,
}: {
  defaultVehicle?: VehicleType;
  defaultPickup?: PickedPlace;
  source?: string;
  className?: string;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const errorText = useErrorText();
  const { me } = useAuth();

  const [vehicle, setVehicle] = useState<VehicleType>(defaultVehicle);
  const [tripType, setTripType] = useState<TripType>('ONE_WAY');
  const [pickup, setPickup] = useState<PickedPlace | null>(defaultPickup ?? null);
  const [drop, setDrop] = useState<PickedPlace | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [mapEnd, setMapEnd] = useState<'pickup' | 'drop' | null>(null);
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [scheduledAt, setScheduledAt] = useState('');
  const [waitHours, setWaitHours] = useState(2);
  const [note, setNote] = useState('');
  const [payMethod, setPayMethod] = useState<'CASH' | 'ONLINE' | 'INVOICE'>('CASH');
  const business = me?.business?.canInvoice ? me.business : null;
  const nearby = useApi<NearbyDto>(
    pickup ? `/nearby?vehicleType=${vehicle}&lat=${pickup.lat}&lng=${pickup.lng}` : null,
    { interval: 30_000 },
  );
  // A vehicle the customer tapped: its driver gets the request first.
  const [picked, setPicked] = useState<NearbyVehicleDto | null>(null);
  const chosen = picked && picked.type === vehicle ? picked : null;
  const [quoted, setQuoted] = useState<{ key: string; quote: QuoteDto } | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const quoteAction = useAction();
  const bookAction = useAction();

  // Any change to the route invalidates the shown fare.
  const routeKey = [
    vehicle,
    tripType,
    pickup?.lat,
    pickup?.lng,
    drop?.lat,
    drop?.lng,
    waitHours,
  ].join('|');
  const quote = quoted?.key === routeKey ? quoted.quote : null;
  const setQuote = (q: QuoteDto | null) => setQuoted(q ? { key: routeKey, quote: q } : null);

  // Which place a tap on the map sets: the one the customer chose, else the one still missing.
  // With both set, a stray tap must not move anything.
  const tapEnd = mapEnd ?? (!pickup ? 'pickup' : !drop ? 'drop' : null);
  const placeOnMap = (end: 'pickup' | 'drop', to: { lat: number; lng: number }) => {
    const lang = locale === 'en' ? 'en' : 'bn';
    const from = end === 'pickup' ? pickup : drop;
    const place: PickedPlace = from
      ? { ...movePin(from, to, lang), approx: false }
      : { address: describePoint(to, lang).label, ...to };
    if (end === 'pickup') setPickup(place);
    else setDrop(place);
    setMapEnd(null);
  };

  const getQuote = async () => {
    if (!pickup || !drop || (when === 'later' && !scheduledAt)) {
      setShowErrors(true);
      return;
    }
    const params = new URLSearchParams({
      vehicleType: vehicle,
      tripType,
      pickupLat: String(pickup.lat),
      pickupLng: String(pickup.lng),
      dropLat: String(drop.lat),
      dropLng: String(drop.lng),
      waitHours: String(tripType === 'ROUND_TRIP' ? waitHours : 0),
    });
    const q = await quoteAction.run(() => api<QuoteDto>(`/fares/quote?${params}`, { auth: false }));
    if (q) {
      setQuote(q);
      // The fare card is shorter than the form: without this the page ends up below it.
      requestAnimationFrame(() => document.getElementById('book')?.scrollIntoView());
      track('begin_checkout', {
        value: q.fare,
        vehicle_type: vehicle,
        content_name: q.pricingMode,
      });
    }
  };

  const book = async () => {
    if (!pickup || !drop || !quote) return;
    const eventId = newEventId('lead');
    const trip = await bookAction.run(() =>
      api<TripDto>('/trips', {
        body: {
          vehicleType: vehicle,
          tripType,
          pickupAddress: pickup.address,
          pickupLat: pickup.lat,
          pickupLng: pickup.lng,
          dropAddress: drop.address,
          dropLat: drop.lat,
          dropLng: drop.lng,
          scheduledAt:
            when === 'later' && scheduledAt ? new Date(scheduledAt).toISOString() : undefined,
          waitHours: tripType === 'ROUND_TRIP' ? waitHours : undefined,
          note: note.trim() || undefined,
          paymentMethod: payMethod,
          preferredVehicleId: chosen?.id,
          source: source ?? attribution(),
          tracking: clientContext(eventId),
        },
      }),
    );
    if (trip) {
      track(
        'generate_lead',
        { value: trip.estimatedFare ?? 0, vehicle_type: vehicle, content_name: trip.pricingMode },
        eventId,
      );
      router.push(`/trips/${trip.id}`);
    }
  };

  const onLoggedIn = (_me: MeDto, isNew: boolean) => {
    if (isNew) track('sign_up', { method: 'otp' });
    void book();
  };

  const captureLead = (phone: string, name: string) => {
    track('contact', { content_name: 'otp', vehicle_type: vehicle });
    void api('/leads', {
      auth: false,
      body: {
        phone,
        name: name || undefined,
        vehicleType: vehicle,
        pickupAddress: pickup?.address,
        dropAddress: drop?.address,
        source: source ?? attribution(),
        tracking: clientContext(),
      },
    }).catch(() => undefined);
  };

  const discount = me?.firstRideDiscount ?? 0;
  const total = quote ? quote.fare + quote.waitingEstimate : 0;

  return (
    <div
      id="book"
      className={cn(
        'w-full min-w-0 scroll-mt-20 rounded-3xl border border-border bg-card p-4 shadow-xl shadow-primary/5 sm:p-6',
        className,
      )}
    >
      {!quote ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void getQuote();
          }}
          className="flex flex-col gap-4"
        >
          <div
            className="grid grid-cols-5 gap-1.5 sm:gap-2"
            role="radiogroup"
            aria-label={t('booking.vehicle')}
          >
            {Object.values(VehicleType).map((type) => {
              const Icon = vehicleIcons[type];
              const active = vehicle === type;
              return (
                <button
                  key={type}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setVehicle(type)}
                  className={cn(
                    'flex min-h-16 flex-col items-center justify-center gap-1 rounded-2xl border px-1 py-2.5 text-[11px] font-medium transition active:scale-95 sm:text-xs',
                    active
                      ? 'border-primary bg-primary/10 text-primary'
                      : 'border-border text-muted-foreground hover:bg-muted',
                  )}
                >
                  <Icon className={cn('size-6', active && 'animate-pop')} />
                  {t(`vehicles.${type}`)}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-3">
            <PlaceInput
              label={t('booking.pickup')}
              icon={<MapPin className="size-4 shrink-0 text-primary" />}
              placeholder={t('booking.pickupPlaceholder')}
              value={pickup}
              onChange={setPickup}
              allowMyLocation
              autoLocate={!defaultPickup}
              invalid={showErrors && !pickup}
            />
            <PlaceInput
              label={t('booking.drop')}
              icon={<Navigation className="size-4 shrink-0 text-accent-foreground" />}
              placeholder={t('booking.dropPlaceholder')}
              value={drop}
              onChange={setDrop}
              invalid={showErrors && !drop}
            />
            {showErrors && (!pickup || !drop) ? (
              <p className="text-xs text-destructive">{t('booking.pickFromList')}</p>
            ) : null}
          </div>

          {mapOpen || pickup || drop ? (
            <div className="overflow-hidden rounded-2xl border border-border">
              <div className="grid grid-cols-2 gap-2 p-2">
                {(['pickup', 'drop'] as const).map((end) => (
                  <button
                    key={end}
                    type="button"
                    aria-pressed={tapEnd === end}
                    onClick={() => setMapEnd(end)}
                    className={cn(
                      'min-h-11 rounded-xl border px-3 text-sm font-medium',
                      tapEnd === end
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-border text-muted-foreground',
                    )}
                  >
                    {t(end === 'pickup' ? 'booking.setPickup' : 'booking.setDrop')}
                  </button>
                ))}
              </div>
              <PinMap
                pickup={pickup}
                drop={drop}
                labels={{ pickup: t('booking.pickup'), drop: t('booking.drop') }}
                focus={mapEnd}
                onMove={placeOnMap}
                onTap={(at) => {
                  if (tapEnd) placeOnMap(tapEnd, at);
                }}
              />
              {pickup?.approx || drop?.approx ? (
                <p className="bg-amber-50 px-4 py-2.5 text-sm font-medium text-amber-900">
                  {t('booking.pinApprox')}
                </p>
              ) : (
                <p className="px-4 py-2.5 text-xs text-muted-foreground">
                  {t(tapEnd ? 'booking.tapHint' : 'booking.pinHint')}
                </p>
              )}
            </div>
          ) : (
            <Button type="button" variant="outline" onClick={() => setMapOpen(true)}>
              <MapPin />
              {t('booking.pickOnMap')}
            </Button>
          )}

          {pickup && nearby.data ? (
            <NearbyVehicles
              nearby={nearby.data}
              selectedId={chosen?.id ?? null}
              onSelect={setPicked}
            />
          ) : null}

          <Segmented
            value={tripType}
            onChange={setTripType}
            options={[
              { value: 'ONE_WAY', label: t('booking.oneWay') },
              { value: 'ROUND_TRIP', label: t('booking.roundTrip') },
            ]}
          />

          {tripType === 'ROUND_TRIP' ? (
            <div className="rounded-2xl bg-muted/60 p-3">
              <div className="flex items-center gap-2 text-sm font-medium">
                <Timer className="size-4 text-primary" />
                {t('booking.waitHours')}
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {WAIT_OPTIONS.map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setWaitHours(h)}
                    className={cn(
                      'h-10 min-w-12 rounded-xl border px-3 text-sm font-medium',
                      waitHours === h
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-card',
                    )}
                  >
                    {number(h, locale)}
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <Segmented
              value={when}
              onChange={setWhen}
              options={[
                { value: 'now', label: t('common.now') },
                { value: 'later', label: t('common.later') },
              ]}
            />
            {when === 'later' ? (
              <label className="flex items-center gap-3 rounded-2xl bg-muted px-4 py-2.5">
                <CalendarClock className="size-4 text-primary" />
                <span className="flex flex-1 flex-col">
                  <span className="text-[11px] font-medium text-muted-foreground">
                    {t('booking.pickTime')}
                  </span>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    min={localDateTimeValue(new Date())}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="field-input"
                    required
                  />
                </span>
              </label>
            ) : null}
          </div>

          <details className="group text-sm">
            <summary className="cursor-pointer list-none font-medium text-muted-foreground">
              + {t('booking.note')} <span className="font-normal">({t('common.optional')})</span>
            </summary>
            <Textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={300}
              placeholder={t('booking.notePlaceholder')}
              className="mt-2"
            />
          </details>

          {quoteAction.error ? (
            <Alert variant="danger">{errorText(quoteAction.error)}</Alert>
          ) : null}

          <Button
            type="submit"
            size="lg"
            className={cn(
              'h-14 w-full text-base',
              // Both places chosen: the next step follows the thumb while the form scrolls.
              pickup && drop && 'max-md:sticky max-md:bottom-20 max-md:z-10 max-md:shadow-lg',
            )}
            disabled={quoteAction.busy}
          >
            {quoteAction.busy ? t('booking.calculating') : t('booking.seeFare')}
            <ArrowRight />
          </Button>
        </form>
      ) : (
        <div className="stagger flex flex-col gap-4">
          <button
            type="button"
            onClick={() => setQuote(null)}
            className="inline-flex min-h-9 items-center gap-1.5 self-start text-sm font-medium text-muted-foreground"
          >
            <ArrowLeft className="size-4" />
            {t('booking.edit')}
          </button>

          <div className="rounded-2xl bg-muted/60 p-4 text-sm">
            <div className="flex gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>{pickup?.address}</span>
            </div>
            <div className="ml-2 h-3 border-l-2 border-dotted border-border" />
            <div className="flex gap-2">
              <Navigation className="mt-0.5 size-4 shrink-0" />
              <span>{drop?.address}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span>{t(`vehicles.${vehicle}`)}</span>
              <span>·</span>
              <span>
                {tripType === 'ROUND_TRIP'
                  ? t('booking.roundTripDistance', { km: number(quote.distanceKm, locale) })
                  : t('booking.estimatedDistance', { km: number(quote.distanceKm, locale) })}
              </span>
            </div>
          </div>

          {chosen ? (
            <PickedVehicleNote vehicle={chosen} onRemove={() => setPicked(null)} />
          ) : nearby.data ? (
            <div className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-sm text-secondary-foreground">
              <span className="relative flex size-2.5 shrink-0">
                {nearby.data.count ? (
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-primary opacity-60" />
                ) : null}
                <span
                  className={cn(
                    'relative inline-flex size-2.5 rounded-full',
                    nearby.data.count ? 'bg-primary' : 'bg-muted-foreground',
                  )}
                />
              </span>
              {nearby.data.count
                ? t('nearby.found', {
                    count: number(nearby.data.count, locale),
                    minutes: number(nearby.data.etaMinutes ?? 0, locale),
                  })
                : t('nearby.none')}
            </div>
          ) : null}

          {quote.pricingMode === 'FIXED' ? (
            <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
              <div className="text-sm font-medium text-primary">{t('booking.fixedFare')}</div>
              <div className="mt-1 text-3xl font-bold tracking-tight">
                {money(quote.fare, locale)}
              </div>
              <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="mt-px size-3.5 shrink-0 text-primary" />
                {t('nearby.noSurge')}
              </p>
            </div>
          ) : (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                <Gavel className="size-4" />
                {t('booking.biddingTitle')}
              </div>
              <div className="mt-1 text-2xl font-bold tracking-tight">
                {money(quote.range.min, locale)} – {money(quote.range.max, locale)}
              </div>
              <p className="mt-1 text-sm text-amber-900/80">
                {t('booking.biddingBody', {
                  min: money(quote.range.min, locale),
                  max: money(quote.range.max, locale),
                })}
              </p>
            </div>
          )}

          {tripType === 'ROUND_TRIP' ? (
            <div className="flex items-start justify-between gap-3 text-sm">
              <div>
                <div className="font-medium">{t('booking.waitingEstimate')}</div>
                <div className="text-xs text-muted-foreground">
                  {t('booking.waitHint', {
                    free: number(quote.freeWaitMinutes, locale),
                    rate: money(quote.waitingPerHour, locale),
                  })}
                </div>
              </div>
              <div className="font-semibold tabular-nums">
                {money(quote.waitingEstimate, locale)}
              </div>
            </div>
          ) : null}

          {discount > 0 ? (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-emerald-500/10 px-3 py-2 text-sm text-emerald-800">
              <span className="flex items-center gap-2">
                <Gift className="size-4" />
                {t('booking.discount')}
              </span>
              <span className="font-semibold">−{money(Math.min(discount, total), locale)}</span>
            </div>
          ) : null}

          {quote.pricingMode === 'FIXED' ? (
            <div className="flex items-center justify-between border-t border-border pt-3">
              <span className="flex items-center gap-2 text-sm text-muted-foreground">
                <Banknote className="size-4" />
                {payMethod === 'INVOICE' && business
                  ? t('pay.invoiceHint', { name: business.name })
                  : payMethod === 'ONLINE'
                    ? t('booking.payOnline')
                    : t('booking.payCash')}
              </span>
              <span className="text-lg font-bold">
                {t('booking.youPay')} {money(Math.max(0, total - discount), locale)}
              </span>
            </div>
          ) : null}

          <div>
            <div className="mb-1.5 text-sm font-medium">{t('booking.payment')}</div>
            <Segmented
              value={payMethod}
              onChange={setPayMethod}
              options={[
                {
                  value: 'CASH',
                  label: (
                    <span className="flex flex-col leading-tight">
                      <span>{t('booking.payMethodCash')}</span>
                      <span className="text-[11px] font-normal opacity-70">
                        {t('booking.payMethodCashHint')}
                      </span>
                    </span>
                  ),
                },
                {
                  value: 'ONLINE',
                  label: (
                    <span className="flex flex-col leading-tight">
                      <span>{t('booking.payMethodOnline')}</span>
                      <span className="text-[11px] font-normal opacity-70">
                        {t('booking.payMethodOnlineHint')}
                      </span>
                    </span>
                  ),
                },
                ...(business
                  ? [
                      {
                        value: 'INVOICE' as const,
                        label: (
                          <span className="flex flex-col leading-tight">
                            <span className="flex items-center justify-center gap-1">
                              <Building2 className="size-3.5" />
                              {t('pay.invoice')}
                            </span>
                            <span className="truncate text-[11px] font-normal opacity-70">
                              {business.name}
                            </span>
                          </span>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
          </div>

          {bookAction.error ? <Alert variant="danger">{errorText(bookAction.error)}</Alert> : null}

          {me ? (
            <Button
              size="lg"
              className="h-14 w-full text-base max-md:sticky max-md:bottom-20 max-md:z-10 max-md:shadow-lg"
              disabled={bookAction.busy}
              onClick={() => void book()}
            >
              {bookAction.busy
                ? t('booking.booking')
                : quote.pricingMode === 'BIDDING'
                  ? t('booking.requestBids')
                  : t('booking.confirmBooking')}
              <ArrowRight />
            </Button>
          ) : (
            <div className="rounded-2xl border border-border p-4">
              <LoginForm
                askName
                referralCode={savedReferral()}
                onPhoneReady={captureLead}
                onDone={onLoggedIn}
                submitLabel={
                  quote.pricingMode === 'BIDDING'
                    ? t('booking.requestBids')
                    : t('booking.confirmBooking')
                }
                header={<div className="font-semibold">{t('booking.loginToBook')}</div>}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
