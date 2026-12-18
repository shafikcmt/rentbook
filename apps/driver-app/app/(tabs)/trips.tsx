import {
  Banner,
  Card,
  Empty,
  Loading,
  Muted,
  Screen,
  Title,
  TripStatusBadge,
  useApi,
  useErrorText,
  useI18n,
  vehicleEmoji,
} from '@rentbook/mobile';
import type { TripDto } from '@rentbook/types';
import { useRouter } from 'expo-router';
import { Pressable, RefreshControl, Text, View } from 'react-native';

export default function TripsScreen() {
  const { m, money, dateTime } = useI18n();
  const router = useRouter();
  const errorText = useErrorText();
  const { data, error, loading, refreshing, reload } = useApi<TripDto[]>('/partner/trips', {
    interval: 30_000,
  });
  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void reload()} />}
    >
      <Title>{m.partner.history}</Title>
      {loading ? <Loading /> : null}
      {error ? <Banner tone="danger">{errorText(error)}</Banner> : null}
      {data && !data.length ? <Empty icon="🧾" title={m.partner.noTrips} /> : null}
      {data?.map((trip) => (
        <Pressable key={trip.id} onPress={() => router.push(`/trips/${trip.id}`)}>
          <Card>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Text style={{ fontSize: 24 }}>{vehicleEmoji[trip.vehicleType]}</Text>
              <View style={{ flex: 1, gap: 2 }}>
                <Text numberOfLines={1} style={{ fontWeight: '700', fontSize: 15 }}>
                  {trip.dropAddress}
                </Text>
                <Muted style={{ fontSize: 12 }}>
                  {trip.code} · {dateTime(trip.createdAt)}
                </Muted>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={{ fontWeight: '800' }}>{money(trip.finalFare)}</Text>
                <TripStatusBadge status={trip.status} />
              </View>
            </View>
          </Card>
        </Pressable>
      ))}
    </Screen>
  );
}
