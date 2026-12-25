import {
  api,
  Banner,
  Button,
  Card,
  colors,
  Field,
  Input,
  Muted,
  PinMap,
  radius,
  Row,
  Screen,
  Segmented,
  useAction,
  useApi,
  useAuth,
  useErrorText,
  useI18n,
  vehicleEmoji,
} from '@rentbook/mobile';
import {
  describePoint,
  movePin,
  VehicleType,
  type NearbyDto,
  type NearbyVehicleDto,
  type QuoteDto,
  type TripDto,
  type TripType,
} from '@rentbook/types';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { PlaceField, type PickedPlace } from '@/place-field';

/** A few easy pickup times instead of a date picker. */
function laterSlots(): Date[] {
  const now = new Date();
  const inHours = (h: number) => {
    const d = new Date(now.getTime() + h * 3_600_000);
    d.setMinutes(d.getMinutes() < 30 ? 30 : 60, 0, 0);
    return d;
  };
  const tomorrow = (hour: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    d.setHours(hour, 0, 0, 0);
    return d;
  };
  return [inHours(1), inHours(3), inHours(6), tomorrow(8), tomorrow(12), tomorrow(17)];
}

export default function BookScreen() {
  const { m, f, money, num, dateTime, locale } = useI18n();
  const { me } = useAuth();
  const router = useRouter();
  const errorText = useErrorText();
  const [vehicle, setVehicle] = useState<VehicleType>('CAR');
  const [tripType, setTripType] = useState<TripType>('ONE_WAY');
  const [pickup, setPickup] = useState<PickedPlace | null>(null);
  const [drop, setDrop] = useState<PickedPlace | null>(null);
  const [when, setWhen] = useState<'now' | 'later'>('now');
  const [slot, setSlot] = useState<string | null>(null);
  const [waitHours, setWaitHours] = useState(2);
  const [note, setNote] = useState('');
  const [payMethod, setPayMethod] = useState<'CASH' | 'ONLINE' | 'INVOICE'>('CASH');
  const business = me?.business?.canInvoice ? me.business : null;
  const nearby = useApi<NearbyDto>(
    pickup ? `/nearby?vehicleType=${vehicle}&lat=${pickup.lat}&lng=${pickup.lng}` : null,
    { interval: 30_000 },
  );
  // A vehicle the customer tapped: its driver gets the request (and address) first.
  const [picked, setPicked] = useState<NearbyVehicleDto | null>(null);
  const chosen = picked && picked.type === vehicle ? picked : null;
  const [quoted, setQuoted] = useState<{ key: string; quote: QuoteDto } | null>(null);
  const slots = useMemo(() => laterSlots(), []);
  const quoteAction = useAction();
  const bookAction = useAction();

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
  const ready = !!pickup && !!drop && (when === 'now' || !!slot);

  const getQuote = async () => {
    if (!pickup || !drop) return;
    const params = [
      `vehicleType=${vehicle}`,
      `tripType=${tripType}`,
      `pickupLat=${pickup.lat}`,
      `pickupLng=${pickup.lng}`,
      `dropLat=${drop.lat}`,
      `dropLng=${drop.lng}`,
      `waitHours=${tripType === 'ROUND_TRIP' ? waitHours : 0}`,
    ].join('&');
    const q = await quoteAction.run(() => api<QuoteDto>(`/fares/quote?${params}`));
    if (q) setQuoted({ key: routeKey, quote: q });
  };

  const book = async () => {
    if (!pickup || !drop || !quote) return;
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
          scheduledAt: when === 'later' && slot ? slot : undefined,
          waitHours: tripType === 'ROUND_TRIP' ? waitHours : undefined,
          note: note.trim() || undefined,
          paymentMethod: payMethod,
          preferredVehicleId: chosen?.id,
          source: 'app',
        },
      }),
    );
    if (trip) {
      setQuoted(null);
      router.push(`/trips/${trip.id}`);
    }
  };

  // Which place a tap on the map sets: the one the customer chose, else the one still missing.
  // With both set, a stray tap must not move anything.
  const [mapOpen, setMapOpen] = useState(false);
  const [mapEnd, setMapEnd] = useState<'pickup' | 'drop' | null>(null);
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

  const total = quote ? quote.fare + quote.waitingEstimate : 0;
  const discount = quote ? Math.min(quote.discount, total) : 0;

  return (
    <Screen>
      <View style={{ gap: 4 }}>
        <Muted>{me?.name ? `👋 ${me.name}` : m.common.appName}</Muted>
        <Text style={{ fontSize: 24, fontWeight: '800', color: colors.text }}>
          {m.booking.title}
        </Text>
      </View>

      <Card>
        <PlaceField
          label={m.booking.pickup}
          placeholder={m.booking.pickupPlaceholder}
          value={pickup}
          onChange={setPickup}
          allowMyLocation
          autoLocate
        />
        <PlaceField
          label={m.booking.drop}
          placeholder={m.booking.dropPlaceholder}
          value={drop}
          onChange={setDrop}
        />
        {mapOpen || pickup || drop ? (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(['pickup', 'drop'] as const).map((end) => (
                <Button
                  key={end}
                  size="sm"
                  style={{ flex: 1 }}
                  variant={tapEnd === end ? 'secondary' : 'outline'}
                  title={end === 'pickup' ? m.booking.setPickup : m.booking.setDrop}
                  onPress={() => setMapEnd(end)}
                />
              ))}
            </View>
            <PinMap
              pickup={pickup}
              drop={drop}
              labels={{ pickup: m.booking.pickup, drop: m.booking.drop }}
              focus={mapEnd}
              onMove={placeOnMap}
              onTap={(at) => {
                if (tapEnd) placeOnMap(tapEnd, at);
              }}
            />
            {pickup?.approx || drop?.approx ? (
              <Banner tone="warning">{m.booking.pinApprox}</Banner>
            ) : (
              <Muted style={{ fontSize: 12 }}>
                {tapEnd ? m.booking.tapHint : m.booking.pinHint}
              </Muted>
            )}
          </View>
        ) : (
          <Button
            variant="outline"
            title={`🗺️ ${m.booking.pickOnMap}`}
            onPress={() => setMapOpen(true)}
          />
        )}
      </Card>

      <Text style={{ fontSize: 16, fontWeight: '700', color: colors.text }}>
        {m.booking.vehicle}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {Object.values(VehicleType).map((type) => {
          const active = type === vehicle;
          return (
            <Pressable
              key={type}
              onPress={() => setVehicle(type)}
              accessibilityState={{ selected: active }}
              style={{
                width: '31%',
                flexGrow: 1,
                minHeight: 72,
                borderRadius: radius.md,
                borderWidth: 1.5,
                borderColor: active ? colors.primary : colors.border,
                backgroundColor: active ? colors.primarySoft : colors.card,
                alignItems: 'center',
                justifyContent: 'center',
                padding: 8,
              }}
            >
              <Text style={{ fontSize: 24 }}>{vehicleEmoji[type]}</Text>
              <Text style={{ fontWeight: '700', color: active ? colors.primaryDark : colors.text }}>
                {m.vehicles[type]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Field label={m.booking.tripType}>
        <Segmented
          value={tripType}
          onChange={setTripType}
          options={[
            { value: 'ONE_WAY', label: m.booking.oneWay },
            { value: 'ROUND_TRIP', label: m.booking.roundTrip },
          ]}
        />
      </Field>

      {tripType === 'ROUND_TRIP' ? (
        <Field label={m.booking.waitHours}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Button
              variant="outline"
              title="−"
              onPress={() => setWaitHours((h) => Math.max(0, h - 1))}
              style={{ width: 56 }}
            />
            <Text style={{ fontSize: 20, fontWeight: '800', minWidth: 80, textAlign: 'center' }}>
              {num(waitHours)} {m.common.hours}
            </Text>
            <Button
              variant="outline"
              title="+"
              onPress={() => setWaitHours((h) => Math.min(72, h + 1))}
              style={{ width: 56 }}
            />
          </View>
        </Field>
      ) : null}

      <Field label={m.booking.when}>
        <Segmented
          value={when}
          onChange={setWhen}
          options={[
            { value: 'now', label: m.common.now },
            { value: 'later', label: m.common.later },
          ]}
        />
      </Field>
      {when === 'later' ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {slots.map((d) => {
            const iso = d.toISOString();
            const active = slot === iso;
            return (
              <Pressable
                key={iso}
                onPress={() => setSlot(iso)}
                style={{
                  minHeight: 44,
                  paddingHorizontal: 14,
                  justifyContent: 'center',
                  borderRadius: 999,
                  borderWidth: 1.5,
                  borderColor: active ? colors.primary : colors.border,
                  backgroundColor: active ? colors.primarySoft : colors.card,
                }}
              >
                <Text
                  style={{ fontWeight: '600', color: active ? colors.primaryDark : colors.text }}
                >
                  {dateTime(iso)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      <Field label={`${m.booking.note} (${m.common.optional})`}>
        <Input
          value={note}
          onChangeText={setNote}
          placeholder={m.booking.notePlaceholder}
          maxLength={300}
        />
      </Field>

      {nearby.data ? (
        <View style={{ gap: 4 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
            {nearby.data.count ? '🟢 ' : '⚪ '}
            {nearby.data.count
              ? f(m.nearby.found, {
                  count: num(nearby.data.count),
                  minutes: num(nearby.data.etaMinutes ?? 0),
                })
              : m.nearby.none}
          </Text>
          <Muted style={{ fontSize: 12 }}>✅ {m.nearby.noSurge}</Muted>
          {nearby.data.vehicles?.length ? (
            <>
              <Muted style={{ fontSize: 12 }}>{m.nearby.tapToCall}</Muted>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 4 }}>
                  {nearby.data.vehicles.map((v) => {
                    const on = v.id === chosen?.id;
                    const title = [
                      [v.brand, v.model].filter(Boolean).join(' ') || m.vehicles[v.type],
                      v.color,
                    ]
                      .filter(Boolean)
                      .join(' · ');
                    return (
                      <Pressable
                        key={v.id}
                        onPress={() => setPicked(on ? null : v)}
                        accessibilityState={{ selected: on }}
                        style={{
                          width: 150,
                          gap: 4,
                          padding: 10,
                          borderRadius: radius.md,
                          borderWidth: 1.5,
                          borderColor: on ? colors.primary : colors.border,
                          backgroundColor: on ? colors.primarySoft : colors.card,
                        }}
                      >
                        <Text style={{ fontSize: 22 }}>{vehicleEmoji[v.type]}</Text>
                        <Text numberOfLines={1} style={{ fontWeight: '700', color: colors.text }}>
                          {title}
                        </Text>
                        <Muted style={{ fontSize: 12 }}>
                          {v.driverName ? `${v.driverName} · ` : ''}
                          {v.rating ? `⭐ ${num(v.rating)}` : m.nearby.newDriver} ·{' '}
                          {f(m.nearby.minutes, { minutes: num(v.etaMinutes) })}
                        </Muted>
                        <View
                          style={{
                            minHeight: 36,
                            borderRadius: radius.sm,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: on ? colors.primary : colors.primarySoft,
                          }}
                        >
                          <Text
                            style={{ fontWeight: '700', color: on ? '#fff' : colors.primaryDark }}
                          >
                            {on ? `✓ ${m.nearby.picked}` : m.nearby.call}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
              {chosen ? <Muted style={{ fontSize: 12 }}>{m.nearby.pickedBody}</Muted> : null}
            </>
          ) : null}
        </View>
      ) : null}

      {!quote ? (
        <>
          {quoteAction.error ? <Banner tone="danger">{errorText(quoteAction.error)}</Banner> : null}
          <Button
            size="lg"
            title={quoteAction.busy ? m.booking.calculating : m.booking.seeFare}
            disabled={!ready}
            busy={quoteAction.busy}
            onPress={() => void getQuote()}
          />
        </>
      ) : (
        <Card style={{ borderColor: colors.primary, borderWidth: 1.5 }}>
          {quote.pricingMode === 'FIXED' ? (
            <>
              <Muted>{m.booking.fixedFare}</Muted>
              <Text style={{ fontSize: 30, fontWeight: '800', color: colors.text }}>
                {money(quote.fare)}
              </Text>
              <Muted>
                {f(
                  tripType === 'ROUND_TRIP'
                    ? m.booking.roundTripDistance
                    : m.booking.estimatedDistance,
                  {
                    km: quote.distanceKm,
                  },
                )}
              </Muted>
            </>
          ) : (
            <>
              <Text style={{ fontSize: 18, fontWeight: '800', color: colors.text }}>
                {m.booking.biddingTitle}
              </Text>
              <Muted>
                {f(m.booking.biddingBody, {
                  min: money(quote.range.min),
                  max: money(quote.range.max),
                })}
              </Muted>
            </>
          )}
          {quote.waitingEstimate ? (
            <Row label={m.booking.waitingEstimate} value={money(quote.waitingEstimate)} />
          ) : null}
          {discount ? <Row label={m.booking.discount} value={`−${money(discount)}`} /> : null}
          {quote.pricingMode === 'FIXED' ? (
            <Row strong label={m.booking.youPay} value={money(Math.max(0, total - discount))} />
          ) : null}
          <Field label={m.booking.payment}>
            <Segmented
              value={payMethod}
              onChange={setPayMethod}
              options={[
                {
                  value: 'CASH',
                  label: m.booking.payMethodCash,
                  hint: m.booking.payMethodCashHint,
                },
                {
                  value: 'ONLINE',
                  label: m.booking.payMethodOnline,
                  hint: m.pay.onlineHint,
                },
                ...(business
                  ? [{ value: 'INVOICE' as const, label: m.pay.invoice, hint: business.name }]
                  : []),
              ]}
            />
          </Field>
          {payMethod === 'INVOICE' && business ? (
            <Banner tone="info">{f(m.pay.invoiceHint, { name: business.name })}</Banner>
          ) : null}
          {bookAction.error ? <Banner tone="danger">{errorText(bookAction.error)}</Banner> : null}
          <Button
            size="lg"
            title={
              bookAction.busy
                ? m.booking.booking
                : quote.pricingMode === 'BIDDING'
                  ? m.booking.requestBids
                  : m.booking.confirmBooking
            }
            busy={bookAction.busy}
            onPress={() => void book()}
          />
          <Button variant="ghost" title={m.booking.edit} onPress={() => setQuoted(null)} />
        </Card>
      )}
    </Screen>
  );
}
