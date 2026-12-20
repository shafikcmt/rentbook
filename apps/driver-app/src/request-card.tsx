import {
  api,
  Badge,
  Banner,
  Button,
  Card,
  colors,
  Muted,
  Sheet,
  useAction,
  useErrorText,
  useI18n,
  vehicleEmoji,
} from '@rentbook/mobile';
import type { TripDto } from '@rentbook/types';
import { useState } from 'react';
import { Text, View } from 'react-native';

const STEP = 5000; // ৳50

/** One open request: accept (fixed fare) or bid with +/- buttons inside the admin range. */
export function RequestCard({
  trip,
  onAccepted,
  onChanged,
  highlighted,
}: {
  trip: TripDto;
  onAccepted: (t: TripDto) => void;
  onChanged: () => void;
  /** Picked on the bookings map */
  highlighted?: boolean;
}) {
  const { m, f, money, num, dateTime } = useI18n();
  const errorText = useErrorText();
  const action = useAction();
  const min = trip.minBid ?? 0;
  const max = trip.maxBid ?? 0;
  const [bidOpen, setBidOpen] = useState(false);
  const [amount, setAmount] = useState(
    trip.myBid?.amount ?? Math.round((min + max) / 2 / 1000) * 1000,
  );
  const [sent, setSent] = useState(false);
  const bidding = trip.pricingMode === 'BIDDING';

  return (
    <Card style={highlighted ? { borderWidth: 2, borderColor: colors.primary } : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Text style={{ fontSize: 26 }}>{vehicleEmoji[trip.vehicleType]}</Text>
        <View style={{ flex: 1, gap: 2 }}>
          <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '600' }}>
            📍 {trip.pickupAddress}
          </Text>
          <Text numberOfLines={1} style={{ fontSize: 15, fontWeight: '600' }}>
            🏁 {trip.dropAddress}
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {trip.requestedYou ? <Badge tone="warning" label={`⭐ ${m.nearby.requestedYou}`} /> : null}
        {trip.awayKm != null ? (
          <Badge tone="primary" label={`📍 ${f(m.nearby.away, { km: num(trip.awayKm) })}`} />
        ) : null}
        {trip.distanceKm ? <Badge label={`${num(trip.distanceKm)} ${m.common.km}`} /> : null}
        {trip.type === 'ROUND_TRIP' ? <Badge label={m.trip.roundTrip} /> : null}
        {trip.scheduledAt ? <Badge tone="primary" label={dateTime(trip.scheduledAt)} /> : null}
        {trip.paymentMethod === 'ONLINE' ? (
          <Badge tone="primary" label={m.booking.payMethodOnline} />
        ) : null}
        {trip.paymentMethod === 'INVOICE' ? (
          <Badge tone="primary" label={`🏢 ${m.pay.invoice}`} />
        ) : null}
      </View>
      {trip.note ? <Muted style={{ fontSize: 13 }}>{trip.note}</Muted> : null}
      {sent || trip.myBid ? (
        <Banner tone="success">
          {f(m.partner.yourBid, { amount: money(trip.myBid?.amount ?? amount) })}
        </Banner>
      ) : null}
      {action.error ? <Banner tone="danger">{errorText(action.error)}</Banner> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          {bidding ? (
            <>
              <Muted style={{ fontSize: 12 }}>{m.partner.bidRange}</Muted>
              <Text style={{ fontWeight: '800', fontSize: 15 }}>
                {money(min)} – {money(max)}
              </Text>
              {trip.typicalFare ? (
                <Muted style={{ fontSize: 11 }}>
                  {f(m.fair.typical, { amount: money(trip.typicalFare) })}
                </Muted>
              ) : null}
            </>
          ) : (
            <Text style={{ fontWeight: '800', fontSize: 20 }}>{money(trip.estimatedFare)}</Text>
          )}
        </View>
        {bidding ? (
          <Button
            title={trip.myBid ? m.partner.updateBid : m.partner.placeBid}
            onPress={() => setBidOpen(true)}
          />
        ) : (
          <Button
            title={m.partner.accept}
            busy={action.busy}
            onPress={async () => {
              const accepted = await action.run(() =>
                api<TripDto>(`/partner/requests/${trip.id}/accept`, { body: {} }),
              );
              if (accepted) onAccepted(accepted);
              else onChanged();
            }}
          />
        )}
      </View>

      <Sheet open={bidOpen} onClose={() => setBidOpen(false)} title={m.driver.bidAmount}>
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Button
            variant="outline"
            title="−"
            style={{ width: 64 }}
            onPress={() => setAmount((a) => Math.max(min, a - STEP))}
          />
          <Text style={{ fontSize: 28, fontWeight: '800', color: colors.text }}>
            {money(amount)}
          </Text>
          <Button
            variant="outline"
            title="+"
            style={{ width: 64 }}
            onPress={() => setAmount((a) => Math.min(max, a + STEP))}
          />
        </View>
        <Muted style={{ textAlign: 'center' }}>
          {m.partner.bidRange}: {money(min)} – {money(max)}
        </Muted>
        <Button
          size="lg"
          title={m.driver.sendBid}
          busy={action.busy}
          onPress={async () => {
            const ok = await action.run(() =>
              api(`/partner/requests/${trip.id}/bid`, { body: { amount } }),
            );
            if (ok) {
              setSent(true);
              setBidOpen(false);
              onChanged();
            }
          }}
        />
        {trip.myBid ? (
          <Button
            variant="ghost"
            title={m.partner.withdrawBid}
            onPress={async () => {
              await action.run(() => api(`/partner/requests/${trip.id}/withdraw`, { body: {} }));
              setSent(false);
              setBidOpen(false);
              onChanged();
            }}
          />
        ) : null}
      </Sheet>
    </Card>
  );
}
