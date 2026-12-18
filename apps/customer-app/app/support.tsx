import { Screen, SupportCenter, useApi } from '@rentbook/mobile';
import { useLocalSearchParams } from 'expo-router';

export default function SupportScreen() {
  const { trip } = useLocalSearchParams<{ trip?: string }>();
  const settings = useApi<{ support_phone?: string }>('/settings/public');
  return (
    <Screen>
      <SupportCenter tripId={trip} supportPhone={settings.data?.support_phone ?? null} />
    </Screen>
  );
}
