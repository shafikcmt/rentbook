import {
  api,
  Banner,
  Button,
  Card,
  colors,
  Field,
  Input,
  Muted,
  RatingText,
  TripMap,
  type Point,
  Sheet,
  SosButton,
  StarInput,
  TripChatButton,
  TripStatusBadge,
  useAction,
  useErrorText,
  useI18n,
  vehicleEmoji,
} from '@rentbook/mobile';
import {
  ACTIVE_TRIP_STATUSES,
  CHAT_OPEN_STATUSES,
  driverProgress,
  travelTimeText,
  type TripDto,
  type TripStatus,
} from '@rentbook/types';
import { useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';

function openMaps(lat: number, lng: number) {
  const url =
    Platform.OS === 'ios'
      ? `http://maps.apple.com/?daddr=${lat},${lng}`
      : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
  void Linking.openURL(url);
}

/** The driver's current trip with one big "next step" button. */
export function TripActions({
  trip,
  me,
  onChange,
}: {
  trip: TripDto;
  /** This phone's position right now */
  me?: Point | null;
  onChange: (t: TripDto | null) => void;
}) {
  const { m, f, money, num, dateTime } = useI18n();
  const errorText = useErrorText();
  const action = useAction();
  const [completeOpen, setCompleteOpen] = useState(false);
  const [releaseOpen, setReleaseOpen] = useState(false);
  const [cashOpen, setCashOpen] = useState(false);
  const [waited, setWaited] = useState(String(trip.waitHours ? trip.waitHours * 60 : 0));
  const [stars, setStars] = useState(0);
  const [rated, setRated] = useState(false);
  const started = trip.status === 'IN_PROGRESS' || trip.status === 'WAITING';
  const here = me ?? trip.driverLocation ?? null;
  const away = driverProgress({ ...trip, driverLocation: here });
  const isRound = trip.type === 'ROUND_TRIP';
  const total = (trip.finalFare ?? 0) + trip.waitingCharge;
  const collect = total - Math.min(trip.discount, total);
  const done = trip.status === 'COMPLETED' || trip.status === 'CANCELLED';

  const move = async (status: TripStatus, waitedMinutes?: number) => {
    const updated = await action.run(() =>
      api<TripDto>(`/partner/trips/${trip.id}/status`, { body: { status, waitedMinutes } }),
    );
    if (updated) {
      setCompleteOpen(false);
      onChange(updated);
    }
  };

  let next: { label: string; run: () => void } | null = null;
  if (trip.status === 'ACCEPTED')
    next = { label: m.partner.steps.DRIVER_ARRIVING, run: () => void move('DRIVER_ARRIVING') };
  else if (trip.status === 'DRIVER_ARRIVING')
    next = { label: m.partner.steps.IN_PROGRESS, run: () => void move('IN_PROGRESS') };
  else if (trip.status === 'IN_PROGRESS' || trip.status === 'WAITING')
    next = {
      label: m.partner.steps.COMPLETED,
      run: () => (isRound ? setCompleteOpen(true) : void move('COMPLETED')),
    };
  const nav =
    trip.status === 'IN_PROGRESS' || trip.status === 'WAITING'
      ? { lat: trip.dropLat, lng: trip.dropLng }
      : { lat: trip.pickupLat, lng: trip.pickupLng };

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text style={{ fontSize: 28 }}>{vehicleEmoji[trip.vehicleType]}</Text>
        <View style={{ flex: 1, gap: 4 }}>
          <Muted style={{ fontSize: 12 }}>{trip.code}</Muted>
          <TripStatusBadge status={trip.status} />
        </View>
        <View style={{ alignItems: 'flex-end' }}>
          <Text style={{ fontSize: 20, fontWeight: '800' }}>{money(trip.finalFare)}</Text>
          {isRound ? <Muted style={{ fontSize: 12 }}>{m.trip.roundTrip}</Muted> : null}
        </View>
      </View>
      {ACTIVE_TRIP_STATUSES.includes(trip.status) ? (
        <View style={{ gap: 6 }}>
          <TripMap
            key={`${trip.id}:${started}`}
            pickup={{ lat: trip.pickupLat, lng: trip.pickupLng }}
            drop={{ lat: trip.dropLat, lng: trip.dropLng }}
            driver={here}
            toDrop={started}
            labels={{
              pickup: started ? m.trip.pickupPin : m.trip.customerHere,
              drop: m.trip.dropPin,
              driver: m.trip.youHere,
            }}
          />
          <Text style={{ fontWeight: '700', color: colors.text }}>
            {away
              ? f(away.to === 'pickup' ? m.trip.awayPickup : m.trip.awayDrop, {
                  km: num(away.km),
                  time: travelTimeText(away.minutes, m.common, num),
                })
              : m.trip.turnOnGps}
          </Text>
        </View>
      ) : null}
      <Text style={{ fontSize: 15 }}>📍 {trip.pickupAddress}</Text>
      <Text style={{ fontSize: 15 }}>🏁 {trip.dropAddress}</Text>
      <Muted style={{ fontSize: 12 }}>
        {trip.distanceKm ? `${num(trip.distanceKm)} ${m.common.km}` : ''}
        {trip.scheduledAt
          ? ` · ${f(m.trip.scheduledFor, { time: dateTime(trip.scheduledAt) })}`
          : ''}
        {trip.waitHours ? ` · ${m.booking.waitHours} ${num(trip.waitHours)} ${m.common.hours}` : ''}
      </Muted>
      {trip.note ? <Banner tone="info">{trip.note}</Banner> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Muted>
          {m.trip.customer}:{' '}
          <Text style={{ color: colors.text, fontWeight: '600' }}>{trip.customer?.name}</Text>
        </Muted>
        <RatingText rating={trip.customer?.rating} count={trip.customer?.ratingCount} />
      </View>

      {trip.status === 'COMPLETED' && trip.paymentMethod === 'INVOICE' ? null : trip.status ===
          'COMPLETED' && trip.paymentMethod === 'ONLINE' ? (
        trip.paymentStatus === 'PAID' ? (
          <Banner tone="success">
            {f(m.partner.paidOnlineDone, { amount: money(total - trip.commission) })}
          </Banner>
        ) : (
          <Banner
            tone="warning"
            title={`${m.partner.waitingPayment} · ${money(collect)}`}
            action={
              <Button
                variant="outline"
                title={`💵 ${m.partner.cashInstead}`}
                onPress={() => setCashOpen(true)}
              />
            }
          >
            {m.partner.customerPaysOnline}
          </Banner>
        )
      ) : trip.status === 'COMPLETED' ? (
        <Banner tone="success" title={f(m.partner.collectCash, { amount: money(collect) })} />
      ) : trip.paymentMethod === 'ONLINE' ? (
        <Muted style={{ fontSize: 12 }}>📱 {m.partner.customerPaysOnline}</Muted>
      ) : null}
      {trip.paymentMethod === 'INVOICE' ? (
        <Muted style={{ fontSize: 12 }}>
          🏢 {trip.businessName ? f(m.pay.invoiceTrip, { name: trip.businessName }) : ''}
          {' · '}
          {m.pay.billedMonthly}
        </Muted>
      ) : null}

      {trip.status === 'COMPLETED' && !trip.myRating && !rated ? (
        <View style={{ gap: 4 }}>
          <Text style={{ textAlign: 'center', fontWeight: '600' }}>{m.partner.rateCustomer}</Text>
          <StarInput
            value={stars}
            label={(n) => f(m.trip.stars, { count: n })}
            onChange={async (n) => {
              setStars(n);
              const ok = await action.run(() =>
                api(`/partner/trips/${trip.id}/rate`, { body: { stars: n } }),
              );
              if (ok) setRated(true);
            }}
          />
        </View>
      ) : null}
      {rated ? <Muted style={{ textAlign: 'center' }}>{m.trip.ratingThanks}</Muted> : null}

      {action.error ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}

      {!done ? (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {trip.customer?.phone ? (
              <Button
                variant="secondary"
                title={`📞 ${m.partner.callCustomer}`}
                style={{ flex: 1 }}
                onPress={() =>
                  void Linking.openURL(`tel:${trip.customer!.phone.replace('+88', '')}`)
                }
              />
            ) : null}
            <Button
              variant="outline"
              title={`🧭 ${m.partner.openMap}`}
              style={{ flex: 1 }}
              onPress={() => openMaps(nav.lat, nav.lng)}
            />
          </View>
          {(CHAT_OPEN_STATUSES as readonly string[]).includes(trip.status) ? (
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TripChatButton
                tripId={trip.id}
                role="driver"
                otherName={trip.customer?.name ?? m.chat.customer}
                unread={trip.unreadMessages ?? 0}
              />
              <SosButton tripId={trip.id} />
            </View>
          ) : null}
          {isRound && trip.status === 'IN_PROGRESS' ? (
            <Button
              variant="outline"
              title={m.partner.steps.WAITING}
              busy={action.busy}
              onPress={() => void move('WAITING')}
            />
          ) : null}
          {isRound && trip.status === 'WAITING' ? (
            <Button
              variant="outline"
              title={m.partner.steps.RESUME}
              busy={action.busy}
              onPress={() => void move('IN_PROGRESS')}
            />
          ) : null}
          {next ? (
            <Button size="lg" title={next.label} busy={action.busy} onPress={next.run} />
          ) : null}
          {trip.status === 'ACCEPTED' || trip.status === 'DRIVER_ARRIVING' ? (
            <Button
              variant="ghost"
              title={m.partner.release}
              onPress={() => setReleaseOpen(true)}
            />
          ) : null}
        </View>
      ) : null}

      <Sheet
        open={completeOpen}
        onClose={() => setCompleteOpen(false)}
        title={m.partner.steps.COMPLETED}
      >
        <Field label={m.partner.waitedMinutes}>
          <Input value={waited} onChangeText={setWaited} keyboardType="number-pad" maxLength={4} />
        </Field>
        <Button
          size="lg"
          title={m.partner.steps.COMPLETED}
          busy={action.busy}
          onPress={() => void move('COMPLETED', Math.max(0, Number(waited) || 0))}
        />
      </Sheet>

      <Sheet open={cashOpen} onClose={() => setCashOpen(false)} title={m.partner.cashInstead}>
        <Muted>{f(m.partner.cashInsteadConfirm, { amount: money(collect) })}</Muted>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            variant="outline"
            title={m.common.no}
            style={{ flex: 1 }}
            onPress={() => setCashOpen(false)}
          />
          <Button
            title={m.common.yes}
            style={{ flex: 1 }}
            busy={action.busy}
            onPress={async () => {
              const updated = await action.run(() =>
                api<TripDto>(`/partner/trips/${trip.id}/cash-received`, { body: {} }),
              );
              if (updated) {
                setCashOpen(false);
                onChange(updated);
              }
            }}
          />
        </View>
      </Sheet>

      <Sheet
        open={releaseOpen}
        onClose={() => setReleaseOpen(false)}
        title={m.partner.releaseConfirm}
      >
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            variant="outline"
            title={m.common.no}
            style={{ flex: 1 }}
            onPress={() => setReleaseOpen(false)}
          />
          <Button
            variant="danger"
            title={m.common.yes}
            style={{ flex: 1 }}
            busy={action.busy}
            onPress={async () => {
              const ok = await action.run(() =>
                api(`/partner/trips/${trip.id}/release`, { body: {} }),
              );
              if (ok) {
                setReleaseOpen(false);
                onChange(null);
              }
            }}
          />
        </View>
      </Sheet>
    </Card>
  );
}
