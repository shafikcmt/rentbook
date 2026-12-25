import {
  Badge,
  Banner,
  Card,
  Empty,
  Loading,
  Muted,
  Screen,
  Segmented,
  Title,
  TripStatusBadge,
  useApi,
  useErrorText,
  useI18n,
  vehicleEmoji,
} from '@rentbook/mobile';
import { bidOutcome, type TripDto } from '@rentbook/types';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, Text, View } from 'react-native';

export default function TripsScreen() {
  const { m, money, dateTime } = useI18n();
  const router = useRouter();
  const errorText = useErrorText();
  const [tab, setTab] = useState<'trips' | 'bids'>('trips');
  const trips = useApi<TripDto[]>('/partner/trips', { interval: 30_000 });
  const bids = useApi<TripDto[]>(tab === 'bids' ? '/partner/bids' : null, { interval: 15_000 });
  const { data, error, loading, refreshing, reload } = tab === 'bids' ? bids : trips;
  const tone = {
    WAITING: 'warning',
    WON: 'primary',
    LOST: 'muted',
    WITHDRAWN: 'muted',
    TRIP_CANCELLED: 'danger',
  } as const;
  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void reload()} />}
    >
      <Title>{m.partner.history}</Title>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'trips', label: m.partner.tripsTab },
          { value: 'bids', label: m.partner.myBids },
        ]}
      />
      {loading ? <Loading /> : null}
      {error ? <Banner tone="danger">{errorText(error)}</Banner> : null}
      {data && !data.length ? (
        <Empty icon="🧾" title={tab === 'bids' ? m.partner.noBids : m.partner.noTrips} />
      ) : null}
      {data?.map((trip) => {
        const bid = tab === 'bids' ? trip.myBid : null;
        const outcome = bid ? bidOutcome(bid.status, trip.status) : null;
        return (
          <Pressable
            key={bid?.id ?? trip.id}
            disabled={!!outcome && outcome !== 'WON'}
            onPress={() => router.push(`/trips/${trip.id}`)}
          >
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={{ fontSize: 24 }}>{vehicleEmoji[trip.vehicleType]}</Text>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text numberOfLines={1} style={{ fontWeight: '700', fontSize: 15 }}>
                    {trip.dropAddress}
                  </Text>
                  <Muted style={{ fontSize: 12 }}>
                    {trip.code} · {dateTime(bid?.createdAt ?? trip.createdAt)}
                  </Muted>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={{ fontWeight: '800' }}>{money(bid?.amount ?? trip.finalFare)}</Text>
                  {outcome ? (
                    <Badge tone={tone[outcome]} label={m.partner.bidOutcome[outcome]} />
                  ) : (
                    <TripStatusBadge status={trip.status} />
                  )}
                </View>
              </View>
            </Card>
          </Pressable>
        );
      })}
    </Screen>
  );
}
