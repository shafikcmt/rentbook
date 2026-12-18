import { Button, Screen, SupportCenter, useApi, useI18n } from '@rentbook/mobile';
import { useRouter } from 'expo-router';

export default function SupportScreen() {
  const { m } = useI18n();
  const router = useRouter();
  const settings = useApi<{ support_phone?: string }>('/settings/public');
  return (
    <Screen>
      <Button
        variant="ghost"
        title={`← ${m.driver.account}`}
        onPress={() => router.back()}
        style={{ alignSelf: 'flex-start' }}
      />
      <SupportCenter supportPhone={settings.data?.support_phone ?? null} />
    </Screen>
  );
}
