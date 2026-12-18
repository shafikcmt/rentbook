import {
  api,
  Banner,
  Button,
  Card,
  colors,
  Input,
  Loading,
  Muted,
  RatingText,
  Row,
  Screen,
  Sheet,
  StarInput,
  TripMap,
  useAction,
  useApi,
  useErrorText,
  useI18n,
  vehicleEmoji,
} from '@rentbook/mobile';
import {
  ACTIVE_TRIP_STATUSES,
  canCustomerCancel,
  type BidDto,
  type OnlinePaymentStart,
  type TripDto,
} from '@rentbook/types';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Linking, RefreshControl, Text, View } from 'react-native';

function BidRow({ bid, onPick, busy }: { bid: BidDto; onPick: () => void; busy: boolean }) {
  const { m, f, money, num } = useI18n();
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
            {bid.bidder.name}
          </Text>
          <RatingText rating={bid.bidder.rating} count={bid.bidder.ratingCount} />
          <Muted style={{ fontSize: 12 }}>
            {[bid.vehicle.brand, bid.vehicle.model, bid.vehicle.color].filter(Boolean).join(' ')}
            {' · '}
            {bid.bidder.completedTrips
              ? f(m.trip.completedTrips, { count: num(bid.bidder.completedTrips) })
              : m.trip.newDriver}
          </Muted>
          {bid.message ? <Muted style={{ fontStyle: 'italic' }}>“{bid.message}”</Muted> : null}
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <Text style={{ fontSize: 18, fontWeight: '800' }}>{money(bid.amount)}</Text>
          <Button size="sm" title={m.trip.acceptBid} busy={busy} onPress={onPick} />
        </View>
      </View>
    </Card>
  );
}

export default function TripScreen() {
  const { id, payment } = useLocalSearchParams<{ id: string; payment?: string }>();
  const { m, f, money, num, dateTime } = useI18n();
  const router = useRouter();
  const errorText = useErrorText();
  const {
    data: trip,
    error,
    loading,
    refreshing,
    reload,
    setData,
  } = useApi<TripDto>(`/trips/${id}`, { interval: 5000 });
  const action = useAction();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [payResult, setPayResult] = useState<string | null>(payment ?? null);

  if (loading)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  if (error || !trip) {
    return (
      <Screen>
        <Banner tone="danger">{errorText(error)}</Banner>
      </Screen>
    );
  }

  const active = ACTIVE_TRIP_STATUSES.includes(trip.status);
  const total = (trip.finalFare ?? 0) + trip.waitingCharge;
  const discount = Math.min(trip.discount, total);
  const pendingBids = (trip.bids ?? []).filter((b) => b.status === 'PENDING');

  const pay = async () => {
    const res = await action.run(() =>
      api<OnlinePaymentStart>(`/trips/${trip.id}/pay`, { body: { returnTo: 'app' } }),
    );
    if (!res) return;
    const result = await WebBrowser.openAuthSessionAsync(res.url, 'rentbook://');
    if (result.type === 'success') {
      setPayResult(new URL(result.url).searchParams.get('payment'));
    }
    await reload();
  };

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void reload()} />}
    >
      <Button
        variant="ghost"
        title={`← ${m.trip.myTrips}`}
        onPress={() => router.back()}
        style={{ alignSelf: 'flex-start' }}
      />

      <View style={{ backgroundColor: colors.primary, borderRadius: 20, padding: 18, gap: 6 }}>
        <Text style={{ color: '#ffffffcc', fontSize: 12 }}>
          {vehicleEmoji[trip.vehicleType]} {f(m.trip.code, { code: trip.code })}
        </Text>
        <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800' }}>
          {m.trip.status[trip.status]}
        </Text>
        <Text style={{ color: '#ffffffe6', fontSize: 14 }}>{m.trip.statusHint[trip.status]}</Text>
      </View>

      {payResult === 'success' || payResult === 'cancelled' || payResult === 'failed' ? (
        <Banner tone={payResult === 'success' ? 'success' : 'warning'}>
          {m.trip.payment[payResult]}
        </Banner>
      ) : null}
      {action.error ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}

      {trip.amountDue ? (
        <Card style={{ borderColor: colors.bkash, borderWidth: 1.5 }}>
          <Text style={{ fontSize: 16, fontWeight: '700' }}>{m.trip.payTitle}</Text>
          <Row label={m.trip.amountDue} value={money(trip.amountDue)} strong />
          <Button
            size="lg"
            variant="bkash"
            title={f(m.trip.payNow, { amount: money(trip.amountDue) })}
            busy={action.busy}
            onPress={() => void pay()}
          />
        </Card>
      ) : null}

      {active ? (
        <View style={{ gap: 6 }}>
          <TripMap
            pickup={{ lat: trip.pickupLat, lng: trip.pickupLng }}
            drop={{ lat: trip.dropLat, lng: trip.dropLng }}
            driver={trip.driverLocation}
            labels={{ pickup: m.trip.pickupPin, drop: m.trip.dropPin, driver: m.trip.driverHere }}
          />
          <Muted style={{ fontSize: 12 }}>
            {trip.driverLocation
              ? f(m.trip.updatedAgo, { time: dateTime(trip.driverLocation.at) })
              : m.trip.noLocation}
          </Muted>
        </View>
      ) : null}

      {trip.status === 'BIDDING' ? (
        <View style={{ gap: 8 }}>
          <Text style={{ fontSize: 16, fontWeight: '700' }}>
            {m.trip.bids} · {money(trip.minBid)} – {money(trip.maxBid)}
          </Text>
          {pendingBids.length ? (
            pendingBids.map((bid) => (
              <BidRow
                key={bid.id}
                bid={bid}
                busy={action.busy}
                onPick={async () => {
                  const ok = await action.run(() =>
                    api(`/trips/${trip.id}/bids/${bid.id}/accept`, { body: {} }),
                  );
                  if (ok) await reload();
                }}
              />
            ))
          ) : (
            <Muted>{m.trip.noBids}</Muted>
          )}
        </View>
      ) : null}

      {trip.driver ? (
        <Card>
          <Muted>{m.trip.driver}</Muted>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 17, fontWeight: '700' }}>{trip.driver.name}</Text>
              <RatingText rating={trip.driver.rating} count={trip.driver.ratingCount} />
              {trip.vehicle ? (
                <Muted style={{ fontSize: 12 }}>
                  {trip.vehicle.registrationNumber} ·{' '}
                  {[trip.vehicle.brand, trip.vehicle.model, trip.vehicle.color]
                    .filter(Boolean)
                    .join(' ')}
                </Muted>
              ) : null}
            </View>
            {active ? (
              <Button
                title={`📞 ${m.trip.callDriver}`}
                size="sm"
                onPress={() => void Linking.openURL(`tel:${trip.driver!.phone.replace('+88', '')}`)}
              />
            ) : null}
          </View>
        </Card>
      ) : null}

      <Card>
        <Row label={m.trip.from} value="" />
        <Text style={{ fontSize: 15 }}>📍 {trip.pickupAddress}</Text>
        <Row label={m.trip.to} value="" />
        <Text style={{ fontSize: 15 }}>🏁 {trip.dropAddress}</Text>
        <Muted style={{ fontSize: 12 }}>
          {m.vehicles[trip.vehicleType]} ·{' '}
          {trip.type === 'ROUND_TRIP' ? m.trip.roundTrip : m.trip.oneWay}
          {trip.distanceKm ? ` · ${num(trip.distanceKm)} ${m.common.km}` : ''}
          {trip.scheduledAt
            ? ` · ${f(m.trip.scheduledFor, { time: dateTime(trip.scheduledAt) })}`
            : ''}
        </Muted>
      </Card>

      <Card>
        <Text style={{ fontSize: 16, fontWeight: '700' }}>
          🧾 {trip.status === 'COMPLETED' ? m.trip.receipt : m.trip.estimated}
        </Text>
        <Row
          label={m.trip.fare}
          value={
            trip.finalFare || trip.pricingMode === 'FIXED'
              ? money(trip.finalFare ?? trip.estimatedFare)
              : `${money(trip.minBid)} – ${money(trip.maxBid)}`
          }
        />
        {trip.waitingCharge ? (
          <Row
            label={`${m.trip.waitingCharge} (${num(trip.waitedMinutes)} ${m.common.minutes})`}
            value={money(trip.waitingCharge)}
          />
        ) : null}
        {trip.discount ? (
          <Row
            label={m.trip.discount}
            value={`−${money(trip.status === 'COMPLETED' ? discount : trip.discount)}`}
          />
        ) : null}
        {trip.status === 'COMPLETED' ? (
          <Row strong label={m.trip.total} value={money(total - discount)} />
        ) : null}
        <Muted style={{ fontSize: 12 }}>
          {trip.paymentMethod === 'ONLINE'
            ? trip.paymentStatus === 'PAID'
              ? m.trip.paidOnline
              : m.trip.payAfterTrip
            : trip.status === 'COMPLETED'
              ? m.trip.paidCash
              : m.booking.payCash}
        </Muted>
      </Card>

      {trip.status === 'COMPLETED' && trip.driver ? (
        trip.myRating ? (
          <Card>
            <Row label={m.trip.yourRating} value={'★'.repeat(trip.myRating.stars)} />
          </Card>
        ) : (
          <Card>
            <Text style={{ fontSize: 16, fontWeight: '700', textAlign: 'center' }}>
              {m.trip.rateTitle}
            </Text>
            <Muted style={{ textAlign: 'center' }}>{m.trip.rateHint}</Muted>
            <StarInput
              value={stars}
              onChange={setStars}
              label={(n) => f(m.trip.stars, { count: n })}
            />
            {stars ? (
              <>
                <Input
                  value={comment}
                  onChangeText={setComment}
                  placeholder={m.trip.ratingComment}
                  maxLength={300}
                />
                <Button
                  title={m.trip.submitRating}
                  busy={action.busy}
                  onPress={async () => {
                    const ok = await action.run(() =>
                      api(`/trips/${trip.id}/rate`, {
                        body: { stars, comment: comment.trim() || undefined },
                      }),
                    );
                    if (ok) await reload();
                  }}
                />
              </>
            ) : null}
          </Card>
        )
      ) : null}

      {canCustomerCancel(trip.status) ? (
        <Button variant="danger" title={m.trip.cancelTrip} onPress={() => setCancelOpen(true)} />
      ) : null}
      <Button
        variant="ghost"
        title={`🛟 ${m.trip.needHelp}`}
        onPress={() => router.push(`/support?trip=${trip.id}`)}
      />

      <Sheet open={cancelOpen} onClose={() => setCancelOpen(false)} title={m.trip.cancelConfirm}>
        <Input
          value={reason}
          onChangeText={setReason}
          placeholder={m.trip.cancelReason}
          maxLength={200}
        />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Button
            variant="outline"
            title={m.common.no}
            onPress={() => setCancelOpen(false)}
            style={{ flex: 1 }}
          />
          <Button
            variant="danger"
            title={m.trip.cancelTrip}
            busy={action.busy}
            style={{ flex: 1 }}
            onPress={async () => {
              const updated = await action.run(() =>
                api<TripDto>(`/trips/${trip.id}/cancel`, { body: { reason: reason || undefined } }),
              );
              if (updated) {
                setData(updated);
                setCancelOpen(false);
              }
            }}
          />
        </View>
      </Sheet>
    </Screen>
  );
}
