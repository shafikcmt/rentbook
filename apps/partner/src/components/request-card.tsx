'use client';

import { isBidWithinRange, type BidDto, type TripDto } from '@rentbook/types';
import { Alert, Badge, Button, Card, Field, Input, Sheet } from '@rentbook/ui';
import { api, dateTime, money, number, useAction, useErrorText } from '@rentbook/ui/client';
import { Gavel, MapPin, Navigation } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { vehicleIcons } from './vehicle-icons';

/** One open request: accept (fixed fare) or bid (long route, inside the admin range). */
export function RequestCard({
  trip,
  onAccepted,
  onChanged,
  highlighted,
  onFocus,
}: {
  trip: TripDto;
  onAccepted: (trip: TripDto) => void;
  onChanged: () => void;
  /** Picked on the bookings map */
  highlighted?: boolean;
  /** Tapped in the list: show it on the map */
  onFocus?: () => void;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const errorText = useErrorText();
  const action = useAction();
  const [bidOpen, setBidOpen] = useState(false);
  const min = trip.minBid ?? 0;
  const max = trip.maxBid ?? 0;
  const [amount, setAmount] = useState(
    String(Math.round((trip.myBid?.amount ?? Math.round((min + max) / 2)) / 100)),
  );
  const [message, setMessage] = useState(trip.myBid?.message ?? '');
  const Icon = vehicleIcons[trip.vehicleType];
  const poisha = Math.round(Number(amount) * 100);
  const inRange = isBidWithinRange(poisha, { min, max });

  const accept = async () => {
    const res = await action.run(() =>
      api<TripDto>(`/partner/requests/${trip.id}/accept`, { body: {} }),
    );
    if (res) onAccepted(res);
  };
  const bid = async () => {
    const res = await action.run(() =>
      api<BidDto>(`/partner/requests/${trip.id}/bid`, {
        body: { amount: poisha, message: message || undefined },
      }),
    );
    if (res) {
      setBidOpen(false);
      onChanged();
    }
  };
  const withdraw = async () => {
    const res = await action.run(() => api(`/partner/requests/${trip.id}/withdraw`, { body: {} }));
    if (res) onChanged();
  };

  return (
    <Card
      id={`request-${trip.id}`}
      className={`scroll-mt-20 p-4 transition ${highlighted ? 'ring-2 ring-primary' : ''}`}
    >
      <div className="flex items-start gap-3" onClick={onFocus}>
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
          <Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-1.5 text-sm">
          <div className="flex gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
            <span className="font-medium">{trip.pickupAddress}</span>
          </div>
          <div className="flex gap-2">
            <Navigation className="mt-0.5 size-4 shrink-0" />
            <span>{trip.dropAddress}</span>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {trip.requestedYou ? (
              <Badge variant="warning">⭐ {t('nearby.requestedYou')}</Badge>
            ) : null}
            {trip.awayKm != null ? (
              <Badge>{t('nearby.away', { km: number(trip.awayKm, locale) })}</Badge>
            ) : null}
            {trip.distanceKm ? (
              <Badge variant="muted">
                {number(trip.distanceKm, locale)} {t('common.km')}
              </Badge>
            ) : null}
            <Badge variant="muted">
              {trip.type === 'ROUND_TRIP' ? t('trip.roundTrip') : t('trip.oneWay')}
            </Badge>
            {trip.scheduledAt ? (
              <Badge>{t('trip.scheduledFor', { time: dateTime(trip.scheduledAt, locale) })}</Badge>
            ) : null}
          </div>
          {trip.note ? <p className="rounded-lg bg-muted p-2 text-xs">{trip.note}</p> : null}
        </div>
      </div>

      {action.error ? (
        <Alert variant="danger" className="mt-3">
          {errorText(action.error)}
        </Alert>
      ) : null}

      <div className="mt-3 flex items-center justify-between gap-3 border-t border-border pt-3">
        {trip.pricingMode === 'FIXED' ? (
          <>
            <div className="text-xl font-bold tabular-nums">
              {money(trip.estimatedFare, locale)}
            </div>
            <Button size="lg" disabled={action.busy} onClick={() => void accept()}>
              {t('partner.accept')}
            </Button>
          </>
        ) : (
          <>
            <div>
              <div className="text-xs text-muted-foreground">{t('partner.bidRange')}</div>
              <div className="font-semibold tabular-nums">
                {money(min, locale)} – {money(max, locale)}
              </div>
              {trip.myBid && trip.myBid.status === 'PENDING' ? (
                <div className="mt-0.5 text-xs font-medium text-primary">
                  {t('partner.yourBid', { amount: money(trip.myBid.amount, locale) })}
                </div>
              ) : null}
            </div>
            <div className="flex gap-2">
              {trip.myBid?.status === 'PENDING' ? (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={action.busy}
                  onClick={() => void withdraw()}
                >
                  {t('partner.withdrawBid')}
                </Button>
              ) : null}
              <Button size="lg" onClick={() => setBidOpen(true)}>
                <Gavel />
                {trip.myBid?.status === 'PENDING' ? t('partner.updateBid') : t('partner.placeBid')}
              </Button>
            </div>
          </>
        )}
      </div>

      <Sheet open={bidOpen} onClose={() => setBidOpen(false)} title={t('partner.placeBid')}>
        <div className="flex flex-col gap-4">
          <Field
            label={t('partner.payAmount')}
            hint={`${t('partner.bidRange')}: ${money(min, locale)} – ${money(max, locale)}`}
            error={
              amount && !inRange
                ? t('partner.bidOutOfRange', { min: money(min, locale), max: money(max, locale) })
                : undefined
            }
          >
            <Input
              type="number"
              inputMode="numeric"
              value={amount}
              min={min / 100}
              max={max / 100}
              step={10}
              onChange={(e) => setAmount(e.target.value)}
              className="text-2xl font-bold"
            />
          </Field>
          <input
            type="range"
            min={min / 100}
            max={max / 100}
            step={10}
            value={Number(amount) || min / 100}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full accent-[var(--color-primary)]"
          />
          <Field label={t('trip.note')} optional={t('common.optional')}>
            <Input value={message} onChange={(e) => setMessage(e.target.value)} maxLength={140} />
          </Field>
          {action.error ? <Alert variant="danger">{errorText(action.error)}</Alert> : null}
          <Button size="lg" disabled={!inRange || action.busy} onClick={() => void bid()}>
            {t('partner.placeBid')}
          </Button>
        </div>
      </Sheet>
    </Card>
  );
}
