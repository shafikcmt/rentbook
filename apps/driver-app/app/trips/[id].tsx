import { Banner, Button, Loading, Screen, useApi, useErrorText, useI18n } from '@rentbook/mobile';
import type { TripDto } from '@rentbook/types';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { TripActions } from '@/trip-actions';

export default function TripScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { m } = useI18n();
  const router = useRouter();
  const errorText = useErrorText();
  const { data, error, loading, setData } = useApi<TripDto>(`/partner/trips/${id}`, {
    interval: 10_000,
  });
  return (
    <Screen>
      <Button
        variant="ghost"
        title={`← ${m.partner.history}`}
        onPress={() => router.back()}
        style={{ alignSelf: 'flex-start' }}
      />
      {loading ? <Loading /> : null}
      {error ? <Banner tone="danger">{errorText(error)}</Banner> : null}
      {data ? (
        <TripActions trip={data} onChange={(t) => (t ? setData(t) : router.replace('/'))} />
      ) : null}
    </Screen>
  );
}
